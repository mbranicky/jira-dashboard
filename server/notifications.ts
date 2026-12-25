import type {
  PluginHookAgent,
  PluginNotifications,
  PluginServerContext,
  PluginSettings,
} from '@getpaseo/plugin/server';
import { createHash } from 'node:crypto';
import {
  notificationCategories,
  notificationSettings,
  type Category,
} from '../shared/notifications';
import type { connectionSchema } from '../shared/contracts';

type Link = { agentId?: string; workspaceId: string };
type Identity = Pick<PluginHookAgent, 'id' | 'workspaceId' | 'background' | 'parentAgentId'>;

// One observer per daemon. Only new Paseo events can notify, never a board load,
// activity poll, or replay of an existing inbox after a client reconnects.
export function attentionNotifier(notifications: PluginNotifications, now = Date.now) {
  const sprints = new Map<number, Map<string, Link>>();
  const seen = new Set<string>(),
    last = new Map<string, number>();
  let scope = '';
  function observe(revision: string, sprint: number, links: Record<string, Link>, append = false) {
    if (revision !== scope) {
      sprints.clear();
      scope = revision;
    }
    const entries = append
      ? (sprints.get(sprint) ?? new Map<string, Link>())
      : new Map<string, Link>();
    for (const [key, link] of Object.entries(links)) if (link.agentId) entries.set(key, link);
    sprints.delete(sprint);
    sprints.set(sprint, entries);
    if (sprints.size > 20) sprints.delete(sprints.keys().next().value!);
  }
  function linked(agent: Identity) {
    if (agent.background || agent.parentAgentId || !agent.workspaceId) return false;
    for (const rows of sprints.values())
      for (const link of rows.values())
        if (link.agentId === agent.id && link.workspaceId === agent.workspaceId) return true;
    return false;
  }
  async function notify(
    agent: Identity,
    category: Category,
    eventId: string | null,
    revision: string,
    enabled: boolean,
  ) {
    if (!enabled || revision !== scope || !linked(agent)) return;
    const channel = agent.id + '-' + category;
    const time = now();
    const key = createHash('sha256')
      .update(JSON.stringify([channel, eventId ?? Math.floor(time / 60000)]))
      .digest('hex');
    if (seen.has(key)) return;
    seen.add(key);
    if (seen.size > 1024) seen.delete(seen.values().next().value!);
    if (time - (last.get(channel) ?? -Infinity) < 60000) return;
    for (const [id, at] of last) if (time - at >= 60000) last.delete(id);
    last.set(channel, time);
    // Keep lock-screen text generic. Links and issue details remain in Paseo.
    try {
      return (
        await notifications.send({
          key,
          title: 'Jira Sprint Workspace',
          body: notificationCategories[category],
          open: { type: 'agent', agentId: agent.id },
        })
      ).status;
    } catch {
      // Denied or unsupported. The inbox is independent and remains actionable.
      return 'unavailable';
    }
  }
  return { observe, linked, notify };
}

export function registerNotifications(
  server: PluginServerContext,
  connection: PluginSettings<typeof connectionSchema>,
) {
  const prefs = server.registerSettings(notificationSettings);
  const notifier = attentionNotifier(server.notifications);
  async function dispatch(agent: Identity, category: Category, id: string | null) {
    if (!notifier.linked(agent)) return;
    try {
      const opt = await prefs.read();
      if (opt.status !== 'ready' || !opt.values[category]) return;
      const config = await connection.read();
      if (config.status === 'ready')
        await notifier.notify(agent, category, id, config.revision, true);
    } catch {
      /* A settings error must never interrupt the agent. */
    }
  }
  const permission = server.addHook('agent.permission.before', async ({ agent, request }) => {
    await dispatch(agent, 'input', request.id);
  });
  const turn = server.addHook('agent.turn.after', async ({ agent, outcome, turnId }) => {
    if (outcome.kind === 'canceled') return;
    await dispatch(agent, outcome.kind === 'failed' ? 'failure' : 'review', turnId);
  });
  return {
    observe: notifier.observe,
    close() {
      permission();
      turn();
    },
  };
}
