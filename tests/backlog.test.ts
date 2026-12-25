import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  backlogJql,
  normalizePage,
  toBacklogPage,
  checkBacklog,
  mcpPage,
  restPage,
  twgPage,
} from '../server/backlog';
import { createReader } from '../server/jira';
import { TwgConnection } from '../server/twg-client';
import { emptyFilters } from '../shared/board-filters';
import { diagnosticReport } from '../shared/diagnostic-report';
import type { McpBoardReader } from '../server/mcp-dashboard';
import { readBacklog } from '../shared/backlog';

const site = 'https://example.atlassian.net',
  id = 7;
const args = { limit: 50, fields: ['summary', 'customfield_10'] };
const cloudId = '12345678-1234-1234-1234-123456789012';
function raw(key: string, assignee: string | null, points?: number) {
  return {
    key,
    fields: {
      summary: 'Improve navigation',
      issuetype: { name: 'Task' },
      project: { key: 'DEMO' },
      status: { id: '2', name: 'Ready' },
      assignee: assignee
        ? { displayName: assignee, accountId: 'private-id', emailAddress: 'private-email' }
        : null,
      customfield_10: points,
      description: 'private-body',
    },
  };
}
const issues = [raw('DEMO-23', 'Someone else', 0), raw('DEMO-4', null, 5), raw('DEMO-8', 'Me')];
test('backlog retains rank and unassigned work, maps zero points and strips private fields', () => {
  const page = readBacklog.output.parse(
    toBacklogPage(normalizePage({ issues, nextPageToken: 'next' }, args), ['customfield_10']),
  );
  assert.equal(page.next, 'next');
  assert.deepEqual(
    page.issues.map((i) => [i.key, i.assignee, i.points]),
    [
      ['DEMO-23', 'Someone else', 0],
      ['DEMO-4', null, 5],
      ['DEMO-8', 'Me', null],
    ],
  );
  assert.doesNotMatch(JSON.stringify(page), /private-/);
});
const base = { search: '', mine: false, filters: emptyFilters(), sort: 'jira' as const };
test('backlog search builds bounded clauses without injecting a sort or an implicit personal filter', () => {
  assert.equal(backlogJql(site, base), undefined);
  assert.equal(
    backlogJql(site, { ...base, mine: true, search: 'demo-1' }),
    'assignee = currentUser() AND key = "DEMO-1"',
  );
  assert.equal(
    backlogJql(site, { ...base, search: 'Restore focus' }),
    'summary ~ "Restore" AND summary ~ "focus"',
  );
  assert.equal(
    backlogJql(site, { ...base, filters: { ...base.filters, type: ['Story', 'Bug'] } }),
    'issuetype in ("Story", "Bug")',
  );
  assert.throws(() =>
    backlogJql(site, { ...base, search: 'https://other.atlassian.net/browse/DEMO-1' }),
  );
});
test('an absent sort keeps Jira rank and unsupported orders never reach Jira', () => {
  const input = { revision: '1', query: { search: '', mine: false, filters: {} } };
  assert.equal(readBacklog.input.parse(input).query.sort, 'jira');
  for (const sort of ['activity', 'priority DESC', 'key ASC, summary DESC', '']) {
    assert.equal(
      readBacklog.input.safeParse({ ...input, query: { ...input.query, sort } }).success,
      false,
    );
  }
});
test('backlog ordering applies to the complete filtered result with stable page boundaries', () => {
  for (const [sort, clause] of [
    ['key', 'key ASC'],
    ['priority', 'priority DESC, key ASC'],
    ['assignee', 'assignee ASC, key ASC'],
    ['updated', 'updated DESC, key ASC'],
  ] as const) {
    assert.equal(backlogJql(site, { ...base, sort }), 'ORDER BY ' + clause);
    assert.equal(
      backlogJql(site, {
        ...base,
        sort,
        search: 'settings',
        mine: true,
        filters: { ...base.filters, type: ['Story'] },
      }),
      'assignee = currentUser() AND summary ~ "settings" AND issuetype in ("Story") ORDER BY ' +
        clause,
    );
  }
});
test('REST requests only the selected board with a cursor and reads an empty backlog successfully', async () => {
  const get = createReader(
    cloudId,
    { email: 'demo@example.org', token: 'example' },
    async (url, init) => {
      const u = new URL(String(url));
      assert.equal(init?.method, 'GET');
      assert.equal(init?.body, undefined);
      assert.equal(u.pathname, '/ex/jira/' + cloudId + '/rest/software/1.0/board/7/backlog');
      if (u.searchParams.get('maxResults') === '1') {
        assert.equal(u.searchParams.has('jql'), false);
        return Response.json({ issues: [], isLast: true });
      }
      assert.equal(u.searchParams.get('jql'), 'ORDER BY priority DESC, key ASC');
      assert.equal(u.searchParams.get('nextPageToken'), 'c1');
      return Response.json({ issues, isLast: false, nextPageToken: 'c2' });
    },
  );
  assert.equal(
    (
      await restPage(get, 7, {
        ...args,
        cursor: 'c1',
        jql: backlogJql(site, { ...base, sort: 'priority' }),
      })
    ).next,
    'c2',
  );
  assert.equal(await checkBacklog(() => restPage(get, id)), 'passed');
});
test('optional read failure does not infer a permission denial, and scope mismatch identifies both reads', async () => {
  const get = createReader(cloudId, { email: 'demo@example.org', token: 'example' }, async () =>
    Response.json({ message: 'Unauthorized; scope does not match' }, { status: 401 }),
  );
  const backlog = await checkBacklog(() => restPage(get, id));
  assert.equal(backlog, 'missing-scope');
  assert.deepEqual(diagnosticReport({ ok: true, steps: [], backlog }, 'rest', true).scopeHints, [
    'read:board-scope:jira-software',
    'read:issue-details:jira',
  ]);
  assert.equal(
    await checkBacklog(async () => {
      throw Error('private');
    }),
    'unavailable',
  );
});
test('MCP requires the backlog dataset and verifies the same binding before and after the read', async () => {
  const props: Record<string, unknown> = {
    boardId: { type: 'string' },
    cloudId: {},
    dataset: { enum: ['backlog', 'board'] },
    jql: { type: 'string' },
    fields: { type: 'array' },
    maxResults: {},
    nextPageToken: {},
    view: {},
    searchResultMode: {},
  };
  let user = 'person',
    change = false,
    count = 0;
  const reader = {
    verifiedBinding: () => ({ accountId: user, siteUrl: site, cloudId }),
    boardTools: async () => [
      { name: 'getJiraBoardIssueData', inputSchema: { type: 'object', properties: props } },
    ],
    readBoardTool: async (name: string, input: Record<string, unknown>) => {
      count++;
      assert.equal(name, 'getJiraBoardIssueData');
      assert.equal(input.dataset, 'backlog');
      assert.equal(input.boardId, '7');
      assert.equal(input.nextPageToken, 'page2');
      assert.equal(input.jql, 'ORDER BY key ASC');
      if (change) user = 'else';
      return { data: { issues, nextPageToken: 'page3' } };
    },
  } as unknown as McpBoardReader;
  const options = { ...args, cursor: 'page2', jql: backlogJql(site, { ...base, sort: 'key' }) };
  assert.equal((await mcpPage(reader, site, id, options)).next, 'page3');
  change = true;
  await assert.rejects(mcpPage(reader, site, id, options), /connection changed/);
  delete props.dataset;
  await assert.rejects(mcpPage(reader, site, id, options), /does not advertise/);
  assert.equal(count, 2);
});
test('TWG sends an explicit profile and the next offset with variables-json and no workitem writes', async () => {
  const cli = new TwgConnection('twg', async ({ args }) => {
    assert.deepEqual(args.slice(0, 6), ['jira', 'board', 'backlog', 'query', '--id', '7']);
    assert.equal(args[args.indexOf('--site') + 1], 'example.atlassian.net');
    assert.equal(args[args.indexOf('--profile') + 1], 'team');
    assert.deepEqual(JSON.parse(args[args.indexOf('--variables-json') + 1]), {
      startAt: 60,
      maxResults: 20,
      fields: 'summary,customfield_10',
      jql: 'assignee = currentUser() ORDER BY updated DESC, key ASC',
    });
    return JSON.stringify({
      apiVersion: 'v2',
      command: 'jira.board.backlog.query',
      data: { startAt: 60, total: 202, issues },
    });
  });
  try {
    const response = await twgPage(cli, { site, profile: 'team' }, id, {
      ...args,
      limit: 20,
      cursor: 60,
      jql: backlogJql(site, { ...base, sort: 'updated', mine: true }),
    });
    assert.equal(response.next, 63);
    assert.equal(response.total, 202);
  } finally {
    cli.close();
  }
});
test('paging refuses wrong offsets, incomplete data, duplicate keys and repeated cursors', () => {
  assert.throws(() => normalizePage({ issues, isLast: false }, args));
  assert.throws(() => normalizePage({ issues, total: 99 }, args));
  assert.throws(() =>
    normalizePage({ issues, startAt: 0, total: 100 }, { ...args, cursor: 10 }, true),
  );
  assert.throws(() =>
    normalizePage({ issues, nextPageToken: 'again' }, { ...args, cursor: 'again' }),
  );
  assert.throws(() => normalizePage({ issues: [...issues, issues[0]] }, args));
  assert.throws(() => normalizePage({ issues: [], total: 2, startAt: 0 }, args, true));
});
