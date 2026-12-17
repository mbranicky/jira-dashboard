import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connectionSchema } from '../shared/contracts';
import { discoveryQuery, discoverIssues } from '../server/issue-search';
import { TwgConnection } from '../server/twg-client';
const site = 'https://example.atlassian.net';
const input = { revision: '1', query: 'log in', project: 'app' };
const binding = {
  accountId: 'user',
  siteUrl: site,
  siteName: 'Example',
  cloudId: 'cloud',
  displayName: 'User',
};
const issue = { key: 'APP-1', summary: 'Log in', status: { name: 'Unmapped' } };
const expected = { key: 'APP-1', summary: 'Log in', status: 'Unmapped' };
const jql = 'project = "APP" AND summary ~ "log" AND summary ~ "in" ORDER BY updated DESC, key ASC';
test('key and URL lookup are exact and same-site, project and text cannot inject clauses', () => {
  for (const value of [
    'app-1',
    site + '/jira/software/projects/APP/boards/1?selectedIssue=APP-1',
    site + '/browse/APP-1?foo=1',
    site + '/jira/software/projects/APP/issues/APP-1',
  ])
    assert.deepEqual(discoveryQuery(site, value, ''), { key: 'APP-1', jql: 'key = "APP-1"' });
  assert.throws(
    () => discoveryQuery(site, 'https://other.atlassian.net/browse/APP-1', ''),
    /this site/,
  );
  assert.throws(() => discoveryQuery(site, 'APP-1', 'ABC'), /project filter/);
  assert.throws(() => discoveryQuery(site, 'login', 'APP OR'), /project key/);
  assert.throws(() => discoveryQuery(site, '***', ''), /word/);
  assert.equal(
    discoveryQuery(site, 'login" OR "', '').jql,
    'summary ~ "login" AND summary ~ "OR" ORDER BY updated DESC, key ASC',
  );
});
for (const transport of ['rest', 'mcp', 'twg'] as const) {
  const config = connectionSchema.parse({ transport, boardUrl: site + '/boards/1' });
  test(
    transport + ': paged discovery accepts unmapped statuses, empty and inaccessible results',
    async () => {
      const calls: unknown[] = [];
      let mode = 'first';
      const response = () => ({
        issues: mode === 'empty' ? [] : [{ key: issue.key, fields: issue }],
        nextPageToken: mode === 'first' ? 'next' : undefined,
      });
      const readers: Parameters<typeof discoverIssues>[2] = {
        rest: async () => async (path, params) => {
          assert.equal(path, '/rest/api/3/search/jql');
          calls.push([params?.jql, params?.nextPageToken]);
          return response();
        },
        mcp: async () => ({
          verifiedBinding: () => binding,
          boardTools: async () => [
            {
              name: 'searchJiraIssuesUsingJql',
              inputSchema: {
                type: 'object',
                properties: { jql: {}, fields: {}, nextPageToken: {}, maxResults: {} },
              },
            },
          ],
          readIssueTool: async (args) => {
            assert.equal(args.cloudId, 'cloud');
            calls.push([args.jql, args.nextPageToken]);
            return { data: response() };
          },
        }),
        twg: async (_, q, size, cursor) => {
          assert.equal(size, 10);
          calls.push([q, cursor]);
          return {
            apiVersion: 'v2',
            command: 'jira.workitem.query',
            data: { issues: mode === 'empty' ? [] : [issue] },
            pageInfo: mode === 'first' ? { hasNextPage: true, nextCursor: 'next' } : undefined,
          };
        },
      };
      assert.deepEqual(await discoverIssues(config, input, readers), {
        issues: [expected],
        next: 'next',
      });
      await assert.rejects(
        discoverIssues(config, { ...input, cursor: 'next' }, readers),
        /Incomplete/,
      );
      mode = 'last';
      const last = await discoverIssues(config, { ...input, cursor: 'next' }, readers);
      assert.equal(last.next, undefined);
      assert.deepEqual(calls, [
        [jql, undefined],
        [jql, 'next'],
        [jql, 'next'],
      ]);
      await assert.rejects(
        discoverIssues(config, { ...input, query: 'APP-2' }, readers),
        /different issue/,
      );
      mode = 'empty';
      assert.deepEqual(
        (await discoverIssues(config, { ...input, query: 'APP-2' }, readers)).issues,
        [],
      );
      readers.rest =
        readers.mcp =
        readers.twg =
          async () => {
            throw Error('Access denied');
          };
      await assert.rejects(discoverIssues(config, input, readers), /Access denied/);
    },
  );
}
test('TWG uses profile-scoped, argument-separated workitem query with cursor', async () => {
  const cli = new TwgConnection('twg', async ({ args }) => {
    assert.deepEqual(args.slice(0, 15), [
      'jira',
      'workitem',
      'query',
      '--jql',
      jql,
      '--fields',
      'key,summary,status',
      '--first',
      '10',
      '--after',
      'next',
      '--site',
      'example.atlassian.net',
      '--profile',
      'work',
    ]);
    return '{}';
  });
  await cli.queryIssues({ site, profile: 'work' }, jql, 10, 'next');
});
