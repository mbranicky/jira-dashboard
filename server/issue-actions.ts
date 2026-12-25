import { requireCreateAccess } from './create-projects';
import { mcpInput } from './mcp-action-inputs';
import { readBack } from './operation-errors';
import { z } from 'zod';
import type { Board } from '../shared/contracts';
import { safeWebUrl, type Inspection, type ActionMeta, type Change } from '../shared/issue-actions';
import type { ActionTransport } from './action-transport';
import {
  creationMeta,
  issueFields,
  prepareCreation,
  prepareLink,
  relations,
} from './issue-creation';
import type { JiraComment } from '../shared/comments';
import { prepareComment } from './comment-edit';

export interface Services {
  board: (sprint?: number) => Promise<Board>;
  contains: (key: string, sprint?: number) => Promise<boolean>;
  comment: (id: string) => Promise<JiraComment | undefined>;
  verify: () => Promise<unknown>;
  account: string;
  site: string;
}
async function planning(s: Services, key: string, current: number | null) {
  const board = await s.board(current ?? undefined);
  if (current === null) {
    if (!(await s.contains(key))) throw Error('Issue left the backlog. Refresh and try again.');
  } else if (board.selectedSprintId !== current || !board.issues.some((i) => i.key === key))
    throw Error('Issue left this sprint. Refresh the board.');
  return board.sprints
    .filter((x) => ['active', 'future'].includes(x.state))
    .map((x) => ({ id: String(x.id), name: x.name, state: x.state }));
}
async function references(io: ActionTransport, key: string) {
  const result = await io.read({
    rest: 'issue/' + key + '/remotelink',
    mcp: ['listJiraIssueRemoteIssueLinks', { issueIdOrKey: key }],
    twg: ['get', '--issue-id', key, '--remote-links', '--fields', 'summary'],
  });
  const raw =
    io.mode === 'twg'
      ? z
          .array(z.object({ key: z.literal(key), remoteLinks: z.array(z.unknown()) }))
          .length(1)
          .parse(result)[0].remoteLinks
      : result;
  const page = Array.isArray(raw)
    ? { links: raw }
    : z
        .object({
          remoteLinks: z.array(z.unknown()).optional(),
          values: z.array(z.unknown()).optional(),
          isLast: z.boolean().optional(),
          total: z.number().optional(),
        })
        .parse(raw);
  const rows = 'links' in page ? page.links : (page.remoteLinks ?? page.values);
  if (!rows) throw Error('Web links unavailable on this connection.');
  const links: NonNullable<ActionMeta['links']> = [];
  const reference = z.object({ url: safeWebUrl, title: z.string().min(1) });
  for (const value of rows) {
    const link = reference.safeParse(
      value && typeof value === 'object' && 'object' in value ? value.object : value,
    );
    if (link.success) links.push(link.data);
  }
  return {
    links,
    incomplete:
      links.length !== rows.length ||
      (!('links' in page) && (page.isLast === false || Number(page.total) > rows.length)),
  };
}
async function watching(io: ActionTransport, key: string) {
  const raw =
    io.mode === 'rest'
      ? await io.read({ rest: 'issue/' + key + '/watchers', mcp: ['getJiraIssue'], twg: [] })
      : (await issueFields(io, key, ['watches'])).watches;
  const watch = z.object({ isWatching: z.boolean() }).safeParse(raw);
  if (!watch.success)
    throw Error('Watch status unavailable. Check Jira watcher settings and permissions.');
  return watch.data.isWatching;
}
export async function inspect(
  io: ActionTransport,
  key: string,
  request: Inspection,
  s: Services,
): Promise<ActionMeta> {
  const disabled = 'Enable Jira changes in Settings and check the connection supports this action.';
  switch (request.kind) {
    case 'create':
      if (key === request.project && !request.typeId)
        await requireCreateAccess(io, request.project);
      return io.available('createJiraIssue')
        ? creationMeta(io, request.project, request.typeId, key === request.project)
        : { unavailable: disabled };
    case 'link':
      return io.available('createJiraIssueLink')
        ? { relations: await relations(io) }
        : { unavailable: disabled };
    case 'planning':
      return io.available('transitionJiraIssue')
        ? { sprints: await planning(s, key, request.current) }
        : { unavailable: disabled };
    case 'reference':
      return {
        ...(await references(io, key)),
        unavailable: io.available('createJiraIssueRemoteIssueLink') ? undefined : disabled,
      };
    case 'watch':
      return {
        watching: await watching(io, key),
        unavailable: io.available('watchJiraIssue') ? undefined : disabled,
      };
  }
}
export async function prepareAction(io: ActionTransport, key: string, change: Change, s: Services) {
  switch (change.kind) {
    case 'create':
      return prepareCreation(io, key, change, s);
    case 'link':
      return prepareLink(io, key, change.target, change.relation);
    case 'editComment':
      return prepareComment(io, key, change, s.account, () => s.comment(change.commentId), s.site);
    case 'planning': {
      const { current, target, targetName } = change;
      const options = await planning(s, key, current);
      if (
        target === current ||
        (target !== null && !options.some((o) => o.id === String(target) && o.name === targetName))
      )
        throw Error('The target sprint changed. Review the sprint again.');
      const send = io.prepare({
        rest: 'agile/1.0/' + (target ? 'sprint/' + target : 'backlog') + '/issue',
        body: { issues: [key] },
        mcp: mcpInput.planning(key, target),
        twg: ['update', '--id', key, '--sprint', target ? String(target) : 'none'],
      });
      return async () => {
        await send();
        if (current === null) {
          if (!target || !(await readBack(() => s.contains(key, target))))
            throw Error('Sprint move not verified.');
          return {};
        }
        const after = await readBack(() => s.board(target ?? current));
        if (
          after.selectedSprintId !== (target ?? current) ||
          after.issues.some((i) => i.key === key) !== (target !== null)
        )
          throw Error('Sprint move not verified.');
        return {};
      };
    }
    case 'reference': {
      const { url, title } = change;
      const before = await references(io, key);
      if (before.links.some((l) => l.url === url)) throw Error('This URL is already linked.');
      if (before.incomplete)
        throw Error('Some links could not be checked. Add this reference in Jira.');
      const object = { url, title };
      const send = io.prepare({
        rest: 'issue/' + key + '/remotelink',
        body: { object },
        mcp: mcpInput.reference(key, object),
        twg: ['link', 'weblink', '--id', key, '--url', url, '--title=' + title],
      });
      return async () => {
        await send();
        if (
          !(await readBack(() => references(io, key))).links.some(
            (l) => l.url === url && l.title === title,
          )
        )
          throw Error('Web link not verified.');
        return {};
      };
    }
    case 'watch': {
      const desired = change.watching;
      if ((await watching(io, key)) === desired)
        throw Error('Watch status changed. Refresh and review it again.');
      const send = io.prepare({
        rest:
          'issue/' +
          key +
          '/watchers' +
          (desired ? '' : '?accountId=' + encodeURIComponent(s.account)),
        method: desired ? 'POST' : 'DELETE',
        body: desired ? s.account : undefined,
        mcp: mcpInput.watch(key, desired),
        twg: ['watcher', desired ? 'add' : 'remove', '--id', key],
      });
      return async () => {
        await send();
        if ((await readBack(() => watching(io, key))) !== desired)
          throw Error('Watch status not verified.');
        return {};
      };
    }
  }
}
