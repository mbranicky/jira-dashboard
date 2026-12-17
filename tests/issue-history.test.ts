import test from 'node:test';
import assert from 'node:assert/strict';
import { historyPage } from '../server/issue-history';
import { TwgConnection } from '../server/twg-client';
import { connectionSchema } from '../shared/contracts';
const site = 'https://example.atlassian.net';
const config = connectionSchema.parse({ boardUrl: site + '/boards/1' });
const row = (id: number) => ({
  id,
  created: '2026-12-0' + id + 'T09:30:00Z',
  author: { displayName: 'Alex', emailAddress: 'private' },
  items: [{ field: 'Assignee', fromString: null, toString: 'Sam', to: 'secret-id' }],
});
const values = [row(2), row(1)];
const unused = async () => {
  throw Error('wrong transport');
};
for (const transport of ['rest', 'mcp', 'twg'] as const)
  test(
    transport + ' history keeps order, strips personal metadata and follows pagination',
    async () => {
      const result = await historyPage(
        { ...config, transport },
        'APP-1',
        transport === 'twg' ? 'after' : '2',
        async () => ({
          verifiedBinding: () => ({
            accountId: 'a',
            cloudId: 'b',
            siteUrl: site,
            displayName: 'A',
            siteName: 'B',
          }),
          boardTools: async () => [
            {
              name: 'listJiraIssueChangelogs',
              inputSchema: { type: 'object', properties: { startAt: {}, maxResults: {} } },
            },
          ],
          readContentTool: async (name, args) => {
            assert.equal(name, 'listJiraIssueChangelogs');
            assert.equal(args.startAt, 2);
            assert.equal(args.issueIdOrKey, 'APP-1');
            return { data: { values, startAt: 2, total: 5 } };
          },
        }),
        async () => async (path, q) => {
          assert.equal(path, '/rest/api/3/issue/APP-1/changelog');
          assert.equal(q?.startAt, '2');
          return { values, startAt: 2, isLast: false };
        },
        () =>
          new TwgConnection('twg', async ({ args }) => {
            if (args[0] === '--help') return '  --profile NAME';
            assert.deepEqual(args.slice(0, 6), [
              'jira',
              'workitem',
              'changelog',
              'query',
              '--issue-id',
              'APP-1',
            ]);
            assert.equal(args[args.indexOf('--after') + 1], 'after');
            return JSON.stringify({
              apiVersion: 'v2',
              command: 'jira.workitem.changelog.query',
              data: values,
              pageInfo: { hasNextPage: true, nextCursor: 'new' },
            });
          }),
      );
      assert.equal(result.next, transport === 'twg' ? 'new' : '4');
      assert.deepEqual(
        result.entries.map((e) => e.id),
        ['1', '2'],
      );
      assert.deepEqual(result.entries[0].changes, [
        { field: 'Assignee', before: 'None', after: 'Sam' },
      ]);
      assert.doesNotMatch(JSON.stringify(result), /secret-id|private/);
    },
  );
test('history distinguishes empty, incomplete and inconsistent pages', async () => {
  const load = (data: unknown) =>
    historyPage(config, 'APP-1', undefined, unused, async () => async () => data);
  assert.equal((await load({ values: [], total: 0 })).partial, false);
  assert.equal((await load({ values: [], isLast: false })).partial, true);
  assert.equal((await load({ values })).partial, true);
  await assert.rejects(load({ values, startAt: 3 }));
});
