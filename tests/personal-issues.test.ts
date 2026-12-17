import test from 'node:test';
import assert from 'node:assert/strict';
import { createPersonalIssues } from '../shared/personal-issues';
test('device pins survive reload, recent keys are unique and bounded, session fallback is explicit', () => {
  const map = new Map<string, string>();
  const local = () => ({
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  });
  const store = createPersonalIssues(local);
  store.change('one', 'pin', 'A-1');
  for (let i = 1; i <= 25; i++) store.change('one', 'visit', 'A-' + i);
  store.change('one', 'visit', 'A-10');
  const reloaded = createPersonalIssues(local);
  const { recent, pins } = reloaded.read('one').values;
  assert.deepEqual(pins, ['A-1']);
  assert.equal(new Set(recent).size, 20);
  assert.equal(recent[0], 'A-10');
  assert.deepEqual(reloaded.read('two').values.pins, []);
  reloaded.change('one', 'remove', 'A-10');
  assert.equal(reloaded.read('one').values.recent.length, 19);
  reloaded.change('one', 'clear', '');
  assert.deepEqual(reloaded.read('one').values, { pins: ['A-1'], recent: [] });
  const temp = createPersonalIssues(() => undefined);
  temp.change('one', 'visit', 'A-3');
  assert.equal(temp.read('one').durable, false);
  assert.deepEqual(temp.read('one').values.recent, ['A-3']);
});
