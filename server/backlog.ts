import { z } from 'zod';
import type { Connection } from '../shared/contracts';
import type { BacklogPage, BacklogQuery, BacklogSort } from '../shared/backlog';
import { parseBoardUrl, issueSearchReader, pointFields, rawIssue, JiraScopeError } from './jira';
import { boardPointsField } from './detail-fields';
import { discoveryQuery } from './issue-search';
import { boardTool } from './mcp-tools';
import type { McpBoardReader } from './mcp-dashboard';
import { TwgConnection } from './twg-client';

type Request = {
  cursor?: string | number;
  jql?: string;
  limit: number;
  fields: string[];
  sprint?: number;
};
const keySchema = z.string().regex(/^[A-Z][A-Z0-9_]*-[1-9]\d*$/);
const envelope = z.object({
  issues: z.array(z.object({ key: keySchema }).passthrough()),
  nextPageToken: z.string().min(1).nullish(),
  isLast: z.boolean().optional(),
  startAt: z.number().int().nonnegative().optional(),
  total: z.number().int().nonnegative().optional(),
});
const entry = rawIssue.extend({
  fields: rawIssue.shape.fields
    .extend({
      assignee: z.object({ displayName: z.string().optional() }).nullish(),
      updated: z.string().nullish(),
      customFields: z.record(z.string(), z.unknown()).optional(),
    })
    .passthrough(),
});
const fields = [
  'summary',
  'status',
  'assignee',
  'issuetype',
  'priority',
  'project',
  'parent',
  'fixVersions',
  'labels',
];
const probeRequest: Request = { limit: 1, fields: ['key'] };

// Jira orders the whole result before paging. A unique tie-breaker keeps page boundaries stable.
const orderBy: Record<BacklogSort, string> = {
  jira: '',
  priority: 'priority DESC, key ASC',
  key: 'key ASC',
  assignee: 'assignee ASC, key ASC',
  updated: 'updated DESC, key ASC',
};
export function backlogJql(site: string, { search, mine, filters, sort }: BacklogQuery) {
  const parts: string[] = [];
  if (mine) parts.push('assignee = currentUser()');
  if (search.trim()) parts.push(discoveryQuery(site, search.trim(), '', true).jql);
  const names = {
    labels: 'labels',
    priority: 'priority',
    type: 'issuetype',
    parent: 'parent',
    fixVersions: 'fixVersion',
  };
  for (const field of Object.keys(names) as (keyof typeof names)[]) {
    const values = filters[field];
    if (!values.length) continue;
    if (values.some((v) => /[\u0000-\u001f]/.test(v))) throw Error('Choose a valid Jira filter.');
    parts.push(names[field] + ' in (' + values.map((v) => JSON.stringify(v)).join(', ') + ')');
  }
  const order = orderBy[sort];
  const query = [parts.join(' AND '), order && 'ORDER BY ' + order].filter(Boolean).join(' ');
  if (query.length > 2400) throw Error('Select fewer filters to search this backlog.');
  return query || undefined;
}
export function normalizePage(value: unknown, request: Request, offset = false) {
  const page = envelope.parse(value);
  const start = typeof request.cursor === 'number' ? request.cursor : 0;
  const end = start + page.issues.length;
  const next =
    page.nextPageToken ??
    (offset && (page.isLast === false || (page.total !== undefined && end < page.total))
      ? end
      : null);
  if (
    new Set(page.issues.map((i) => i.key)).size !== page.issues.length ||
    (page.startAt !== undefined && page.startAt !== start && typeof request.cursor !== 'string') ||
    (next !== null && (!page.issues.length || request.cursor === next || page.isLast === true)) ||
    (next === null &&
      (page.isLast === false ||
        (request.cursor === undefined && page.total !== undefined && end < page.total) ||
        (offset && page.total === undefined && page.isLast !== true)))
  )
    throw Error('Incomplete backlog page. Refresh and retry.');
  return { issues: page.issues, next, total: page.total };
}
type Get = Awaited<ReturnType<typeof issueSearchReader>>;
export async function restPage(get: Get, id: number, req: Request = probeRequest) {
  const path =
    '/rest/software/1.0/board/' +
    id +
    '/' +
    (req.sprint ? 'sprint/' + req.sprint + '/issue' : 'backlog');
  if (typeof req.cursor === 'number') throw Error('Refresh the backlog.');
  return normalizePage(
    await get(path, {
      fields: req.fields.join(','),
      maxResults: String(req.limit),
      ...(req.jql ? { jql: req.jql } : {}),
      ...(req.cursor ? { nextPageToken: req.cursor } : {}),
    }),
    req,
  );
}
function payload(response: unknown) {
  return response && typeof response === 'object' && 'data' in response ? response.data : response;
}
export async function mcpPage(
  reader: McpBoardReader,
  site: string,
  id: number,
  req: Request = probeRequest,
) {
  const binding = reader.verifiedBinding();
  if (binding.siteUrl !== site) throw Error('Reconnect MCP to the configured site.');
  const tools = await reader.boardTools();
  const props = tools.find((t) => t.name === 'getJiraBoardIssueData')?.inputSchema.properties ?? {};
  if (!('dataset' in props))
    throw Error('The MCP connection does not advertise board backlog access.');
  const offset = !('nextPageToken' in props) && 'startAt' in props;
  if (req.cursor !== undefined && offset !== (typeof req.cursor === 'number'))
    throw Error('Refresh the backlog.');
  const args = {
    cloudId: binding.cloudId,
    boardId: (props.boardId as { type?: string })?.type === 'string' ? String(id) : id,
    dataset: req.sprint ? 'board' : 'backlog',
    maxResults: req.limit,
    ...('view' in props ? { view: 'full' } : {}),
    ...('searchResultMode' in props ? { searchResultMode: 'issues' } : {}),
    fields:
      (props.fields as { type?: string })?.type === 'string' ? req.fields.join(',') : req.fields,
    ...(req.jql ? { jql: req.jql } : {}),
    ...(offset ? { startAt: req.cursor ?? 0 } : req.cursor ? { nextPageToken: req.cursor } : {}),
  };
  boardTool(tools, 'getJiraBoardIssueData', args);
  const value = payload(await reader.readBoardTool('getJiraBoardIssueData', args));
  const after = reader.verifiedBinding();
  if (
    after.siteUrl !== site ||
    after.cloudId !== binding.cloudId ||
    after.accountId !== binding.accountId
  )
    throw Error('MCP connection changed. Refresh.');
  return normalizePage(value, req, offset);
}
export async function twgPage(
  cli: TwgConnection,
  target: { site: string; profile: string },
  id: number,
  req: Request = probeRequest,
) {
  if (typeof req.cursor === 'string') throw Error('Refresh the backlog.');
  const result = await cli.readPlanningPage(
    target,
    id,
    req.cursor ?? 0,
    req.limit,
    req.fields,
    req.jql,
    req.sprint,
  );
  const { data } = z
    .object({
      apiVersion: z.literal('v2'),
      command: z.literal(req.sprint ? 'jira.sprint.workitems.query' : 'jira.board.backlog.query'),
      data: z.unknown(),
    })
    .parse(result);
  return normalizePage(data, req, true);
}
export async function checkBacklog(read: () => Promise<unknown>) {
  try {
    await read();
    return 'passed' as const;
  } catch (error) {
    return error instanceof JiraScopeError ? ('missing-scope' as const) : ('unavailable' as const);
  }
}

export function toBacklogPage(
  page: ReturnType<typeof normalizePage>,
  points: string[],
): BacklogPage {
  return {
    ...page,
    checkedAt: new Date().toISOString(),
    issues: page.issues.map((value) => {
      const { key, fields: f } = entry.parse(value);
      const score = [
        ...points.map((id) => f[id]),
        f.customFields?.['Story Points'],
        f.customFields?.['Story point estimate'],
      ].find((v) => typeof v === 'number');
      return {
        key,
        summary: f.summary,
        statusId: f.status.id,
        status: f.status.name,
        statusCategory: f.status.statusCategory?.key,
        type: f.issuetype.name,
        projectKey: f.project.key,
        priority: f.priority?.name ?? null,
        parent: f.parent ? { key: f.parent.key, summary: f.parent.fields.summary } : null,
        labels: f.labels ?? [],
        fixVersions: f.fixVersions?.map((v) => v.name) ?? [],
        points: typeof score === 'number' ? score : null,
        assignee: f.assignee ? f.assignee.displayName || 'Assigned' : null,
        updated: f.updated,
      };
    }),
  };
}

export function planningReader(config: Connection, connect: () => Promise<McpBoardReader>) {
  const { site, id } = parseBoardUrl(config.boardUrl);
  async function load(req: Request, includePoints = false) {
    const read = async (request: (r: Request) => ReturnType<typeof restPage>, points: string[]) => {
      const page = await request({ ...req, fields: [...req.fields, ...points] });
      return { page, points };
    };
    if (config.transport === 'twg') {
      const cli = new TwgConnection(config.twgExecutable);
      const target = { site, profile: config.twgProfile };
      try {
        await cli.requireProfileSupport();
        const points = includePoints ? (await cli.boardColumns(target, id)).pointsField : undefined;
        return await read((r) => twgPage(cli, target, id, r), points ? [points] : []);
      } finally {
        cli.close();
      }
    }
    if (config.transport === 'mcp') {
      const reader = await connect(),
        binding = reader.verifiedBinding();
      if (binding.siteUrl !== site) throw Error('Reconnect MCP to the configured site.');
      let points: string | undefined;
      if (includePoints) {
        const props = (await reader.boardTools()).find((t) => t.name === 'getJiraBoardConfig')
          ?.inputSchema.properties;
        points = boardPointsField(
          payload(
            await reader.readBoardTool('getJiraBoardConfig', {
              cloudId: binding.cloudId,
              boardId: (props?.boardId as { type?: string })?.type === 'string' ? String(id) : id,
            }),
          ),
        );
      }
      return read((r) => mcpPage(reader, site, id, r), points ? [points] : []);
    }
    const get = await issueSearchReader(config);
    return read((r) => restPage(get, id, r), includePoints ? await pointFields(get, id) : []);
  }
  return {
    async page(query: BacklogQuery, cursor?: Request['cursor']) {
      try {
        const { page, points } = await load(
          {
            jql: backlogJql(site, query),
            cursor,
            fields: query.sort === 'updated' ? [...fields, 'updated'] : fields,
            limit: config.transport === 'twg' ? 20 : 50,
          },
          true,
        );
        return toBacklogPage(page, points);
      } catch (e) {
        if (e instanceof JiraScopeError)
          throw Error(
            'Check read:board-scope:jira-software and read:issue-details:jira, then refresh the backlog.',
          );
        if (e instanceof z.ZodError)
          throw Error('Incomplete backlog response. Refresh the board and try again.');
        throw e;
      }
    },
    async contains(key: string, sprint?: number) {
      keySchema.parse(key);
      if (sprint !== undefined) z.number().int().positive().parse(sprint);
      const jql = 'key = "' + key + '"' + (sprint ? ' AND sprint = ' + sprint : '');
      const { page } = await load({ fields: ['key'], limit: 2, sprint, jql });
      if (page.next !== null || page.issues.some((i) => i.key !== key))
        throw Error('Could not confirm Jira membership.');
      return page.issues.length === 1;
    },
  };
}
