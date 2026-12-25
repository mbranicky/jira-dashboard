import test from 'node:test';
import assert from 'node:assert/strict';
import { registerNotifications, attentionNotifier } from '../server/notifications';
import { notificationSettings } from '../shared/notifications';

const agent = { id: 'a', workspaceId: 'w', parentAgentId: null, background: false };
const links = { 'DEMO-17': { agentId: 'a', workspaceId: 'w' } };
test('notifications are opt-in and match only linked agents on the current connection', async () => {
  assert.deepEqual(notificationSettings.schema.parse({}), {
    input: false,
    failure: false,
    review: false,
  });
  const sent: unknown[] = [];
  const notifier = attentionNotifier({
    async send(input) {
      sent.push(input);
      return { status: 'sent', notificationId: 'n' };
    },
  });
  notifier.observe('r', 1, links);
  for (const other of [
    { ...agent, id: 'other' },
    { ...agent, workspaceId: 'wrong' },
    { ...agent, background: true },
    { ...agent, parentAgentId: 'parent' },
  ]) {
    await notifier.notify(other, 'input', 'request', 'r', true);
  }
  await notifier.notify(agent, 'review', 'turn', 'r', false);
  await notifier.notify(agent, 'review', 'turn', 'stale', true);
  assert.equal(sent.length, 0);
  await notifier.notify(agent, 'review', 'turn', 'r', true);
  assert.equal(sent.length, 1);
  notifier.observe('r', 1, {});
  assert.equal(notifier.linked(agent), false);
  notifier.observe('r', 1, links, true);
  assert.equal(notifier.linked(agent), true);
  notifier.observe('other', 2, {});
  assert.equal(notifier.linked(agent), false);
});
test('client refreshes and repeated events stay quiet, new categories remain independent', async () => {
  let time = 0;
  const sent: unknown[] = [];
  const notifier = attentionNotifier(
    {
      async send(input) {
        sent.push(input);
        return { status: 'sent', notificationId: 'n' };
      },
    },
    () => time,
  );
  notifier.observe('r', 1, links);
  notifier.observe('r', 2, links);
  assert.equal(sent.length, 0);
  await Promise.all([1, 2].map(() => notifier.notify(agent, 'input', 'same', 'r', true)));
  await notifier.notify(agent, 'input', 'nearby', 'r', true);
  assert.equal(sent.length, 1);
  await notifier.notify(agent, 'failure', 'turn', 'r', true);
  assert.equal(sent.length, 2);
  time += 61000;
  notifier.observe('r', 1, links);
  await notifier.notify(agent, 'input', 'same', 'r', true);
  assert.equal(sent.length, 2);
  await notifier.notify(agent, 'input', 'fresh', 'r', true);
  assert.equal(sent.length, 3);
});
test('denied, focused and rate-limited notifications never interrupt work or replay on a poll', async () => {
  for (const status of ['suppressed', 'rate_limited', 'deduplicated', 'denied'] as const) {
    let count = 0;
    const notifier = attentionNotifier({
      async send() {
        count++;
        if (status === 'denied') throw Error('denied');
        return status === 'suppressed' ? { status, reason: 'focused' } : { status };
      },
    });
    notifier.observe('r', 1, links);
    const notify = () => notifier.notify(agent, 'input', 'request', 'r', true);
    assert.equal(await notify(), status === 'denied' ? 'unavailable' : status);
    await notify();
    assert.equal(count, 1);
  }
});
test('Paseo hooks send generic text, no prompt or issue data, and open the exact agent', async () => {
  const handlers = new Map(),
    sent: any[] = [];
  const ready = (values: unknown) => ({
    read: async () => ({ status: 'ready', values, revision: 'r' }),
  });
  const preferences = { input: true, failure: true, review: false };
  const service = registerNotifications(
    {
      registerSettings: () => ready(preferences),
      notifications: {
        send: async (data: unknown) => {
          sent.push(data);
          return { status: 'sent' };
        },
      },
      addHook: (name: string, handler: unknown) => {
        handlers.set(name, handler);
        return () => handlers.delete(name);
      },
    } as any,
    ready({}) as any,
  );
  service.observe('r', 1, links);
  const turn = (kind: string) =>
    handlers.get('agent.turn.after')({
      agent,
      outcome: { kind, error: { message: 'private' } },
      turnId: 'secret',
    });
  await turn('completed');
  await turn('canceled');
  assert.equal(sent.length, 0);
  await turn('failed');
  await handlers.get('agent.permission.before')({
    agent,
    request: { id: 'private', name: 'secret', input: 'private' },
  });
  preferences.review = true;
  await turn('completed');
  assert.deepEqual(
    sent.map((e) => e.body),
    ['Failed', 'Needs input', 'Awaiting inspection'],
  );
  for (const event of sent) assert.deepEqual(event.open, { type: 'agent', agentId: 'a' });
  assert.doesNotMatch(JSON.stringify(sent), /secret|private|DEMO-17/);
  service.close();
  assert.equal(handlers.size, 0);
});
