import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import { createReader } from '../server/jira';
import { checkIssueActions } from '../server/action-check';
import { mcpActionContracts } from '../server/mcp-connection-check';
import { TwgConnection } from '../server/twg-client';
import { connectionCheckResult } from '../shared/connection-check';
import { diagnosticReport, tokenScopeGuide } from '../shared/diagnostic-report';

const cloudId = '12345678-1234-1234-1234-123456789012';
const issue = 'TEST-1';
const mismatch = () =>
  Response.json(
    { message: 'Unauthorized; scope does not match', secret: 'private-value' },
    { status: 401 },
  );
async function run(overrides: Record<string, () => Response> = {}, key = issue) {
  const paths: string[] = [];
  const request: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin, 'https://api.atlassian.com');
    assert.equal(init?.method, 'GET');
    assert.equal(init?.redirect, 'error');
    assert.equal(init?.body, undefined);
    const path = url.pathname.split('/rest/api/3/')[1];
    paths.push(path);
    if (overrides[path]) return overrides[path]();
    if (path === 'mypermissions') {
      assert.equal(url.searchParams.get('issueKey'), issue);
      const names = url.searchParams.get('permissions')!.split(',');
      assert.ok(!names.includes('MANAGE_WATCHERS'));
      return Response.json({
        permissions: Object.fromEntries(
          names.map((k) => [
            k,
            {
              havePermission: !['LINK_ISSUES', 'SCHEDULE_ISSUES', 'EDIT_OWN_COMMENTS'].includes(k),
            },
          ]),
        ),
      });
    }
    if (path === 'issue/createmeta/TEST/issuetypes')
      return Response.json({ issueTypes: [{ subtask: false, name: 'private-value' }], total: 1 });
    if (path === 'issueLinkType')
      return Response.json({ issueLinkTypes: [{ id: '4', name: 'private-value' }] });
    if (path === 'issue/TEST-1/comment') {
      assert.equal(url.searchParams.get('maxResults'), '1');
      return Response.json({ comments: [{ body: 'private-value' }] });
    }
    if (path === 'issue/TEST-1/watchers')
      return Response.json({ isWatching: false, watchers: ['private-value'] });
    if (path === 'issue/TEST-1/remotelink')
      return Response.json([{ object: { title: 'private-value' } }]);
    throw Error('Unexpected request');
  };
  const get = createReader(cloudId, { email: 'test@example.com', token: 'fixture-token' }, request);
  const actions = await checkIssueActions(get, key, true);
  const validated = connectionCheckResult.parse({ ok: true, steps: [], ...actions });
  const report = diagnosticReport(validated, 'rest', true);
  assert.doesNotMatch(JSON.stringify(validated), /private-value/);
  assert.doesNotMatch(JSON.stringify(report), /TEST-1|private-value/);
  return { paths, report, ...validated };
}

test('REST checks all six issue features with GET only and distinguishes compound grants', async () => {
  const { issuePermissions, reads, paths, report } = await run();
  assert.equal(paths.length, 6);
  assert.deepEqual(issuePermissions, {
    issueKey: issue,
    move: true,
    comment: true,
    upload: true,
    create: false,
    subtask: true,
    link: false,
    editComment: true,
    planning: false,
    reference: false,
    watch: true,
  });
  assert.deepEqual(reads, {
    issueTypes: 'passed',
    subtaskTypes: 'empty',
    linkTypes: 'passed',
    watching: 'passed',
    comments: 'passed',
    webLinks: 'passed',
  });
  assert.equal(report.actions.length, 10);
  assert.deepEqual(report.scopeHints, []);
});
test('read scope mismatches keep partial evidence without claiming write scope results', async () => {
  const { reads, permissionCheckReason, report } = await run({
    mypermissions: mismatch,
    issueLinkType: mismatch,
    'issue/TEST-1/remotelink': mismatch,
    'issue/TEST-1/watchers': mismatch,
    'issue/TEST-1/comment': () => Response.json({ message: 'private-value' }, { status: 403 }),
  });
  assert.equal(permissionCheckReason, 'missing-scope');
  assert.equal(reads?.comments, 'unavailable');
  assert.equal(reads?.issueTypes, 'passed');
  assert.deepEqual(report.scopeHints, [
    'read:permission:jira',
    'read:issue-link-type:jira',
    'read:issue.remote-link:jira',
    'read:status:jira',
    'read:issue.watcher:jira',
    'read:user:jira',
    'read:avatar:jira',
  ]);
  assert.ok(report.actions.every((a) => a.permission === 'Issue permission not checked'));
});
test('partial permission and type pages preserve unknown outcomes', async () => {
  const { reads, issuePermissions, report } = await run({
    'issue/createmeta/TEST/issuetypes': () =>
      Response.json({ values: [{ hierarchyLevel: -1 }], total: 2 }),
    'issue/TEST-1/watchers': () => Response.json({ isWatching: 'false' }),
    mypermissions: () =>
      Response.json({
        permissions: {
          EDIT_OWN_COMMENTS: { havePermission: false },
          EDIT_ISSUES: { havePermission: true },
          CREATE_ISSUES: { havePermission: true },
        },
      }),
  });
  assert.equal(reads?.subtaskTypes, 'passed');
  assert.equal(reads?.issueTypes, 'unavailable');
  assert.equal(reads?.watching, 'unavailable');
  assert.equal(issuePermissions?.planning, null);
  assert.equal(issuePermissions?.editComment, null);
  assert.equal(issuePermissions?.create, null);
  assert.deepEqual(report.scopeHints, []);
});
test('diagnostic paths never interpolate unvalidated issue keys', async () => {
  const { paths, permissionCheckReason } = await run({}, 'TEST-1/../private');
  assert.deepEqual(paths, ['issueLinkType']);
  assert.equal(permissionCheckReason, 'unavailable');
});
test('the eleven additions in Settings and the combined scope guide stay aligned', () => {
  const guide = readFileSync('docs/JIRA_SETUP.md', 'utf8');
  const block = guide.split('### Combined checklist')[1].split('### How to read')[0];
  const scopes = block.match(/^(?:read|write):[a-z.:-]+/gm)!;
  const extra = tokenScopeGuide.flatMap(([, ...list]) => list);
  assert.equal(scopes.length, 38);
  assert.equal(new Set(scopes).size, 38);
  assert.equal(new Set(extra).size, 11);
  for (const scope of extra) assert.ok(scopes.includes(scope), scope);
});
test('the full token checklist covers every documented endpoint once in alphabetical order', () => {
  const guide = readFileSync('docs/JIRA_SETUP.md', 'utf8');
  const list = guide.split('### All 44 scopes')[1].split('### Upgrading')[0];
  const table = guide.split('### Endpoint coverage')[1].split('### Attachment transfer')[0];
  const all = list.match(/^(?:read|write):[a-z.:-]+/gm)!;
  const required = new Set(table.match(/(?:read|write):[a-z.:-]+/g));
  assert.equal(all.length, 44);
  assert.deepEqual(all, [...required].sort());
});
test('MCP checks complete action schemas without invoking a tool', () => {
  const tool = (name: string, keys: string): Tool => ({
    name,
    inputSchema: {
      type: 'object',
      properties: Object.fromEntries(('cloudId ' + keys).split(' ').map((k) => [k, {}])),
    },
  });
  const tools = [
    tool('listJiraProjectIssueTypesMetadata', 'projectKey'),
    tool('getJiraIssueTypeMetaWithFields', 'projectKey issueTypeId'),
    tool('getJiraIssue', 'issueIdOrKey fields'),
    tool('listJiraIssueLinkTypes', ''),
    tool('createJiraIssue', 'projectKey issueTypeName summary parent'),
    tool('createJiraIssueLink', 'type inwardIssue outwardIssue'),
    tool(
      'listJiraIssueComments',
      'issueIdOrKey startAt maxResults orderBy view responseContentFormat',
    ),
    tool(
      'addOrEditJiraIssueComment',
      'issueIdOrKey commentBody contentFormat commentId responseContentFormat',
    ),
    tool('transitionJiraIssue', 'issueIdOrKey sprintId moveToBacklog'),
    tool('listJiraIssueRemoteIssueLinks', 'issueIdOrKey'),
    tool('createJiraIssueRemoteIssueLink', 'issueIdOrKey url title'),
    tool('watchJiraIssue', 'issueIdOrKey action'),
  ];
  const check = mcpActionContracts(tools, cloudId);
  assert.deepEqual(check, {
    move: false,
    comment: true,
    upload: false,
    create: true,
    subtask: true,
    link: true,
    editComment: true,
    planning: true,
    reference: true,
    watch: true,
  });
  const partial = mcpActionContracts(
    tools.filter((t) => t.name !== 'createJiraIssueLink' && t.name !== 'watchJiraIssue'),
    cloudId,
  );
  assert.equal(partial.create, false);
  assert.equal(partial.subtask, true);
  assert.equal(partial.watch, false);
});
test('TWG uses local help only and distinguishes missing flags from an unavailable catalogue', async () => {
  const calls: string[][] = [];
  const cli = new TwgConnection('twg', async ({ args }) => {
    calls.push(args);
    if (args.at(-1) === '--help')
      return '--id --transition-id --fields-json --issue-id --body --body-format --file';
    const targets = args.slice(2, args.indexOf('--detail'));
    return JSON.stringify({
      type: 'describe_batch',
      results: targets.map((target) => ({
        target,
        ok: true,
        record: {
          cmd: 'twg ' + target,
          opts: 'id issue-id fields space type summary description description-format fields-json yes project-id target-id link-type-id first order-by after body body-format sprint remote-links url title'
            .split(' ')
            .map((k) => ({ long: '--' + k })),
        },
      })),
    });
  });
  try {
    const contracts = await cli.writeContracts();
    assert.ok(
      calls.every((a) => a.at(-1) === '--help' || a.slice(0, 2).join(' ') === 'help describe'),
    );
    assert.equal(contracts.create, true);
    assert.equal(contracts.subtask, false);
    assert.equal(contracts.editComment, true);
    assert.equal(contracts.link, true);
    assert.equal(contracts.planning, true);
    assert.equal(contracts.reference, true);
    assert.equal(contracts.watch, true);
  } finally {
    cli.close();
  }
  const old = new TwgConnection('twg', async () => {
    throw Error('offline');
  });
  try {
    assert.equal((await old.writeContracts()).watch, null);
  } finally {
    old.close();
  }
});
