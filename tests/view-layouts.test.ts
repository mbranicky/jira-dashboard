import { test } from 'node:test';
import assert from 'node:assert/strict';
import { captureLayout, restoreLayout, createViewLayoutStore } from '../shared/view-layouts';
import { defaultDisplayPreferences } from '../shared/display-preferences';
import { savedViewSchema } from '../shared/board-filters';
import { dashboardPreferencesSchema } from '../shared/contracts';

const id = 'c0dd0c2e-818e-4cdc-b062-ffa6c04ad0cc';
const layout = captureLayout(
  { sort: 'key', collapsed: ['a', 'b', 'retired'] },
  { ...defaultDisplayPreferences, columnWidth: 360, showParent: false },
  ['a', 'b'],
);

test('old views still load and shared settings only carry view identity, search and filters', () => {
  const old = { name: 'Before', search: 'ticket', filters: {} };
  const prefs = dashboardPreferencesSchema.parse({
    viewsByBoard: { one: [old, { ...old, id, ...layout }] },
  });
  const [legacy, shared] = prefs.viewsByBoard.one;
  assert.equal(legacy.id, undefined);
  assert.equal(legacy.search, old.search);
  assert.deepEqual(shared, { ...legacy, id });
  assert.equal(savedViewSchema.parse(shared).id, id);
});
test('only sizing is captured and missing columns are ignored without changing the saved copy', () => {
  assert.deepEqual(layout, {
    sort: 'key',
    collapsed: ['a', 'b'],
    sizing: { density: 'compact', columnWidth: 360 },
  });
  assert.deepEqual(restoreLayout(layout, ['b', 'new']).collapsed, ['b']);
  assert.deepEqual(restoreLayout(layout, ['b', 'a']).collapsed, ['a', 'b']);
});
test('device layouts survive reloads but cannot cross boards, users or hosts', () => {
  const db = new Map<string, string>();
  const store = () =>
    createViewLayoutStore(() => ({
      getItem: (key) => db.get(key) ?? null,
      setItem: (key, value) => {
        db.set(key, value);
      },
      removeItem: (key) => {
        db.delete(key);
      },
    }));
  const scope = JSON.stringify(['host', 'board', 'me']);
  store().update(scope, { layouts: { [id]: layout } });
  assert.deepEqual(store().read(scope).values.layouts[id], layout);
  for (const other of [
    ['host', 'other', 'me'],
    ['other', 'board', 'me'],
    ['host', 'board', 'other'],
  ]) {
    assert.deepEqual(store().read(JSON.stringify(other)).values.layouts, {});
  }
});
test('unreadable storage and failed saves fall back to session layouts', () => {
  const store = createViewLayoutStore(() => ({
    getItem: () => '{invalid',
    setItem: () => {
      throw Error('quota');
    },
    removeItem: () => {},
  }));
  assert.deepEqual(store.read('one').values.layouts, {});
  store.update('one', { layouts: { [id]: layout } });
  assert.equal(store.read('one').durable, false);
  assert.deepEqual(store.read('one').values.layouts[id], layout);
});
