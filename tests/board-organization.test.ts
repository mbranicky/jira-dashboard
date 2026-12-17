import test from 'node:test';
import assert from 'node:assert/strict';
import { issueSchema } from '../shared/contracts';
import { sortIssues, collapseTargets, organizationSchema } from '../shared/board-organization';
import { createDeviceStore } from '../shared/display-preferences';
import { activityKey } from '../shared/workspace-activity';

function issue(n: number, priority: string | null = 'High') {
  return issueSchema.parse({
    key: 'TEAM-' + n,
    projectKey: 'TEAM',
    summary: 'Fix',
    statusId: '1',
    status: 'Open',
    type: 'Task',
    priority,
    linkedWorkspace: { workspaceId: String(n) },
  });
}
test('local sorts use numeric keys for ties and leave Jira order intact', () => {
  const original = [issue(10), issue(2), issue(3, null), issue(5, 'Blocker')];
  const keys = (items: typeof original) => items.map((i) => i.key);
  assert.deepEqual(keys(sortIssues(original, 'priority')), [
    'TEAM-5',
    'TEAM-2',
    'TEAM-10',
    'TEAM-3',
  ]);
  assert.deepEqual(keys(sortIssues(original, 'key')), ['TEAM-2', 'TEAM-3', 'TEAM-5', 'TEAM-10']);
  const activity = sortIssues(original, 'activity', {
    [activityKey({ workspaceId: '10' })]: {
      source: 'agent',
      state: 'idle',
      activityAt: '2026-01-03',
      updatedAt: '2026-01-05',
    },
    [activityKey({ workspaceId: '5' })]: {
      source: 'workspace',
      state: 'idle',
      updatedAt: '2026-01-04',
    },
  });
  assert.deepEqual(keys(activity), ['TEAM-5', 'TEAM-10', 'TEAM-2', 'TEAM-3']);
  assert.deepEqual(keys(sortIssues(original, 'jira')), ['TEAM-10', 'TEAM-2', 'TEAM-3', 'TEAM-5']);
});
test('finished columns require every issue to be done, including mixed or unknown categories', () => {
  const done = { ...issue(1), statusCategory: 'done' };
  assert.deepEqual(
    collapseTargets(
      [{ statusIds: ['1'] }, { statusIds: ['1', '2'] }, { statusIds: ['3'] }],
      ['done', 'mixed', 'empty'],
      [done, { ...issue(2), statusId: '2' }],
    ),
    { empty: ['empty'], finished: ['done'] },
  );
});
test('personal organization survives remount and stays scoped to a board', () => {
  const values = new Map<string, string>();
  const store = () =>
    createDeviceStore(
      () => ({
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, value) => {
          values.set(key, value);
        },
        removeItem: (key) => {
          values.delete(key);
        },
      }),
      organizationSchema,
      (key) => key,
    );
  const layout = { sort: 'activity' as const, collapsed: ['a'] };
  store().update('one', layout);
  assert.deepEqual(store().read('one').values, layout);
  assert.deepEqual(store().read('two').values, { sort: 'jira', collapsed: [] });
});
