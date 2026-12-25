import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  connectionSchema,
  dashboardPreferencesSchema,
  mappingSchema,
  mappingsSchema,
} from '../shared/contracts';
import {
  parseTransfer,
  exportSettings,
  previewTransfer,
  type HostSettings,
  transferLimit,
} from '../shared/settings-transfer';

const board = 'https://product.atlassian.net/boards/1';
const other = 'https://other.atlassian.net/boards/2';
const catalog = { projects: [{ projectId: 'app', name: 'Application' }], providers: ['codex'] };
const mapping = mappingSchema.parse({
  name: 'App',
  jiraProjectKey: 'DEMO',
  provider: 'codex',
  isolation: 'worktree',
  paseoProjectId: 'app',
  preferred: true,
});
const view = {
  name: 'Open bugs',
  filters: { type: ['Bug'] },
  search: 'search text',
  id: '8fe5fa5b-65dc-407e-aa26-1599d5a26126',
};
function host(transport: 'rest' | 'twg' | 'mcp'): HostSettings {
  return {
    connection: connectionSchema.parse({
      boardUrl: board,
      transport,
      envPath: '/private/config',
      twgProfile: 'private-twg',
      mcpHostId: 'private-id',
      mcpWrites: true,
      savedBoards: [{ url: board + '?private=query', name: 'Demo' }],
    }),
    dashboard: dashboardPreferencesSchema.parse({
      viewsByBoard: { [board]: [view], [other]: [{ ...view, name: 'private board' }] },
      detailsView: 'panel',
      sprintByBoard: { [board]: 17 },
    }),
    mappings: [mapping],
  };
}
for (const method of ['rest', 'mcp', 'twg'] as const)
  test(method + ' · transfer one section at a time without credentials or personal state', () => {
    const source = host(method);
    for (const section of ['mappings', 'views', 'boards'] as const) {
      const raw = exportSettings(section, source);
      assert.doesNotMatch(
        raw,
        /private|envPath|twgProfile|mcpHostId|mcpWrites|sprintByBoard|detailsView|8fe5fa5b|other.atlassian/,
      );
      const file = parseTransfer(raw, board);
      const merge = previewTransfer(file, source, 'merge', catalog, {});
      assert.equal(merge.added, 0);
      assert.equal(merge.skipped, 1);
      const result = previewTransfer(file, source, 'replace', catalog, {});
      assert.equal(result.removed, 1);
      if (result.section === 'mappings') assert.deepEqual(result.value.items, [mapping]);
      if (result.section === 'boards')
        assert.deepEqual(result.value, {
          ...source.connection,
          savedBoards: [{ url: board, name: 'Demo' }],
        });
      if (result.section === 'views') {
        assert.equal(result.value.viewsByBoard[board][0].id, undefined);
        assert.equal(result.value.viewsByBoard[board][0].search, view.search);
        assert.deepEqual(result.value.viewsByBoard[other], source.dashboard.viewsByBoard[other]);
        assert.equal(result.value.sprintByBoard[board], 17);
        assert.equal(result.value.detailsView, 'panel');
      }
    }
  });
test('refuse incompatible or malformed transfers and nested extra fields before saving', () => {
  const source = host('rest');
  const raw = exportSettings('mappings', source);
  const file = JSON.parse(raw);
  for (const bad of [
    { ...file, version: 2 },
    { ...file, items: [] },
    { ...file, envPath: 'private' },
    { ...file, items: [{ ...mapping, token: 'private' }] },
    { ...file, items: [mapping, mapping] },
    { ...file, items: [{ ...mapping, isolation: 'unknown' }] },
  ])
    assert.throws(() => parseTransfer(JSON.stringify(bad), board));
  assert.throws(() => parseTransfer(raw, other), /site/);
  assert.throws(() => parseTransfer('{', board), /JSON/);
  assert.throws(() => parseTransfer(' '.repeat(transferLimit + 1), board), /smaller/);
  assert.throws(
    () => parseTransfer(exportSettings('boards', source).replace(board, other), board),
    /site/,
  );
});
test('missing projects require explicit local mapping, unsupported providers and collisions are blocked', () => {
  const source = host('mcp');
  const local = { ...source, mappings: [] };
  const data = parseTransfer(exportSettings('mappings', source), board);
  const target = { ...catalog, projects: [{ projectId: 'local', name: 'Application' }] };
  assert.throws(() => previewTransfer(data, local, 'merge', target, {}), /local project/);
  assert.throws(
    () => previewTransfer(data, local, 'merge', { ...catalog, providers: [] }, {}),
    /provider/,
  );
  assert.deepEqual(previewTransfer(data, local, 'merge', target, { app: 'local' }).value, {
    items: [{ ...mapping, paseoProjectId: 'local' }],
  });
  assert.throws(
    () => previewTransfer(data, source, 'merge', target, { app: 'local' }),
    /preferred/,
  );
  assert.equal(
    mappingsSchema.safeParse({ items: [mapping, { ...mapping, paseoProjectId: 'local' }] }).success,
    false,
  );
});
