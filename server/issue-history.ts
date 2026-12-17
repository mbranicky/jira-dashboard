import { z } from 'zod';
import { orderedHistory, historyCursor } from '../shared/issue-history';
import type { Connection } from '../shared/contracts';
import { issueSearchReader, parseBoardUrl } from './jira';
import { TwgConnection } from './twg-client';
import type { JiraMcpConnection } from './mcp-client';
const entry = z.object({
  id: z.union([z.string().min(1), z.number()]),
  created: z.string().refine((v) => Number.isFinite(Date.parse(v))),
  author: z.object({ displayName: z.string() }).nullish(),
  items: z.array(
    z.object({
      field: z.string(),
      fromString: z.string().nullish(),
      toString: z.string().nullish(),
      from: z.unknown().optional(),
      to: z.unknown().optional(),
    }),
  ),
});
const page = z.object({
  values: z.array(entry),
  startAt: z.number().optional(),
  total: z.number().optional(),
  isLast: z.boolean().optional(),
  nextPageToken: z.string().nullish(),
});
const twgPage = z.object({
  command: z.literal('jira.workitem.changelog.query'),
  apiVersion: z.literal('v2'),
  data: z.array(entry),
  pageInfo: z.object({ hasNextPage: z.boolean(), nextCursor: z.string().nullish() }).nullish(),
});
const size = 20;
type Mcp = Pick<JiraMcpConnection, 'verifiedBinding' | 'boardTools' | 'readContentTool'>;
function display(text: string | null | undefined, raw: unknown) {
  return text?.trim() || (raw == null ? 'None' : 'Unavailable');
}
export async function historyPage(
  config: Connection,
  key: string,
  cursor: string | undefined,
  mcp: () => Promise<Mcp>,
  rest = issueSearchReader,
  make = (path: string) => new TwgConnection(path),
) {
  const { site } = parseBoardUrl(config.boardUrl);
  let rows: z.infer<typeof entry>[],
    next: string | undefined,
    partial = false;
  if (config.transport === 'twg') {
    const cli = make(config.twgExecutable);
    try {
      await cli.requireProfileSupport();
      const result = twgPage.parse(
        await cli.historyPage({ site, profile: config.twgProfile }, key, size, cursor),
      );
      rows = result.data;
      if (result.pageInfo?.hasNextPage) {
        next = result.pageInfo.nextCursor ?? undefined;
        partial = !next;
      } else if (!result.pageInfo && rows.length >= size) partial = true;
    } finally {
      cli.close();
    }
  } else {
    let raw: unknown,
      tokenMode = false;
    const startAt = cursor ? Number(cursor) : 0;
    if (config.transport === 'mcp') {
      const reader = await mcp(),
        binding = reader.verifiedBinding();
      if (binding.siteUrl !== site) throw Error('MCP site changed.');
      const name = 'listJiraIssueChangelogs';
      const props = (await reader.boardTools()).find((t) => t.name === name)?.inputSchema
        .properties;
      if (!props) throw Error('This MCP connection does not offer Jira history.');
      tokenMode = 'nextPageToken' in props && !('startAt' in props);
      const args: Record<string, unknown> = { cloudId: binding.cloudId, issueIdOrKey: key };
      if ('maxResults' in props) args.maxResults = size;
      if ('startAt' in props) args.startAt = startAt;
      else if (cursor && tokenMode) args.nextPageToken = cursor;
      else if (cursor) throw Error('MCP cannot load another page.');
      raw = await reader.readContentTool(name, args);
      const after = reader.verifiedBinding();
      if (
        after.accountId !== binding.accountId ||
        after.cloudId !== binding.cloudId ||
        after.siteUrl !== site
      )
        throw Error('MCP account or site changed.');
      if (raw && typeof raw === 'object' && 'data' in raw) raw = raw.data;
    } else {
      if (!Number.isSafeInteger(startAt) || startAt < 0) throw Error('Invalid history offset.');
      const get = await rest(config);
      raw = await get('/rest/api/3/issue/' + key + '/changelog', {
        startAt: String(startAt),
        maxResults: String(size),
      });
    }
    const data = page.parse(raw);
    rows = data.values;
    if (!tokenMode && data.startAt !== undefined && data.startAt !== startAt)
      throw Error('Unexpected Jira history offset.');
    const end = (data.startAt ?? startAt) + rows.length;
    if (tokenMode) next = data.nextPageToken ?? undefined;
    else if (data.isLast === false || (data.total !== undefined && end < data.total))
      next = String(end);
    partial = !next && data.isLast !== true && (data.total === undefined || end !== data.total);
  }
  if (next && (!rows.length || next === cursor || !historyCursor.safeParse(next).success)) {
    next = undefined;
    partial = true;
  }
  const entries = orderedHistory(
    rows.map((item) => ({
      id: String(item.id),
      actor: item.author?.displayName ?? 'Unknown user',
      created: item.created,
      changes: item.items.map((change) => ({
        field: change.field,
        before: display(change.fromString, change.from),
        after: display(change.toString, change.to),
      })),
    })),
  );
  return { entries, next, partial };
}
