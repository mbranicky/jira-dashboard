import { z } from 'zod';
import { searchInput, searchPage, type SearchPage } from '../shared/issue-search';
import type { Connection } from '../shared/contracts';
import { parseBoardUrl, type issueSearchReader } from './jira';
import type { McpIssueReader } from './mcp-issue';

const limit = 10;
const fields = ['key', 'summary', 'status'];
const status = z.object({ name: z.string() });
const row = z.object({ summary: z.string(), status });
const jiraPage = z.object({
  issues: z.array(z.object({ key: z.string(), fields: row })),
  nextPageToken: z.string().nullish(),
  isLast: z.boolean().optional(),
  total: z.number().optional(),
});
const twgPage = z.object({
  apiVersion: z.literal('v2'),
  command: z.literal('jira.workitem.query'),
  data: z.object({ issues: z.array(row.extend({ key: z.string() })) }),
  pageInfo: z.object({ hasNextPage: z.boolean(), nextCursor: z.string().nullish() }).optional(),
});

export function discoveryQuery(site: string, query: string, project: string, ranked = false) {
  const scope = project.toUpperCase();
  if (scope && !/^[A-Z][A-Z0-9_]*$/.test(scope)) throw Error('Use a project key such as TEAM.');
  let key = query.toUpperCase();
  if (query.includes('://') || query.includes('/browse/')) {
    let url: URL | undefined;
    try {
      url = new URL(query);
    } catch {}
    const match = url?.pathname.match(
      /^\/(?:browse|jira\/software\/projects\/[\w-]+\/issues)\/([A-Z][A-Z0-9_]*-[1-9]\d*)\/?$/i,
    );
    const boardKey = url?.pathname.match(/\/boards\/\d+(?:\/backlog)?\/?$/)
      ? url.searchParams.get('selectedIssue')
      : null;
    const issueKey = match?.[1] ?? boardKey;
    if (
      !url ||
      url.origin !== site ||
      url.username ||
      url.password ||
      !issueKey ||
      !/^[A-Z][A-Z0-9_]*-[1-9]\d*$/i.test(issueKey)
    )
      throw Error('Paste a Jira issue URL from this site or enter its issue key.');
    key = issueKey.toUpperCase();
  }
  if (/^[A-Z][A-Z0-9_]*-[1-9]\d*$/.test(key)) {
    if (scope && scope !== key.split('-')[0])
      throw Error('Clear the project filter or enter an issue from that project.');
    return { jql: 'key = "' + key + '"', key };
  }
  // Build a bounded summary query, never forward user-authored JQL or Lucene operators.
  const terms = query.match(/[\p{L}\p{M}\p{N}_]+/gu);
  if (!terms?.length) throw Error('Enter a word from the summary, an issue key or a Jira URL.');
  const clauses = terms.map((term) => 'summary ~ "' + term + '"');
  if (scope) clauses.unshift('project = "' + scope + '"');
  return { jql: clauses.join(' AND ') + (ranked ? '' : ' ORDER BY updated DESC, key ASC') };
}

async function mcpPage(reader: McpIssueReader, site: string, jql: string, cursor?: string) {
  const before = reader.verifiedBinding();
  if (before.siteUrl !== site) throw Error('MCP site binding does not match.');
  const tools = (await reader.boardTools()).filter((t) => t.name === 'searchJiraIssuesUsingJql');
  const props = tools.length === 1 ? tools[0].inputSchema.properties : undefined;
  if (!props) throw Error('MCP issue search is unavailable. Check your Jira connection.');
  const args: Record<string, unknown> = { cloudId: before.cloudId, jql };
  if ('fields' in props)
    args.fields = (props.fields as { type?: string }).type === 'string' ? fields.join(',') : fields;
  if ('maxResults' in props) args.maxResults = limit;
  if ('view' in props) args.view = 'full';
  if ('searchResultMode' in props) args.searchResultMode = 'issues';
  if (cursor) {
    if ('nextPageToken' in props) args.nextPageToken = cursor;
    else if ('startAt' in props && /^\d{1,8}$/.test(cursor)) args.startAt = Number(cursor);
    else throw Error('This MCP connection cannot load the next page. Narrow your search.');
  }
  const result = await reader.readIssueTool(args);
  const after = reader.verifiedBinding();
  if (
    before.accountId !== after.accountId ||
    before.cloudId !== after.cloudId ||
    after.siteUrl !== site
  )
    throw Error('MCP account or site changed. Reconnect.');
  const page = jiraPage.parse(
    result && typeof result === 'object' && 'data' in result ? result.data : result,
  );
  const end = Number(args.startAt ?? 0) + page.issues.length;
  if (
    !page.nextPageToken &&
    (page.isLast === false || (page.total !== undefined && end < page.total)) &&
    'startAt' in props &&
    !('nextPageToken' in props)
  )
    page.nextPageToken = String(end);
  return page;
}

type Readers = {
  rest: typeof issueSearchReader;
  mcp: () => Promise<McpIssueReader>;
  twg: (config: Connection, jql: string, limit: number, cursor?: string) => Promise<unknown>;
};
export async function discoverIssues(
  config: Connection,
  input: z.infer<typeof searchInput>,
  readers: Readers,
): Promise<SearchPage> {
  const { site } = parseBoardUrl(config.boardUrl);
  const { query, project, cursor } = searchInput.parse(input);
  const { jql, key } = discoveryQuery(site, query, project);
  let issues: SearchPage['issues'], next: string | undefined;
  try {
    if (config.transport === 'twg') {
      const page = twgPage.parse(await readers.twg(config, jql, limit, cursor));
      issues = page.data.issues.map((i) => ({
        key: i.key,
        summary: i.summary,
        status: i.status.name,
      }));
      if (page.pageInfo?.hasNextPage) next = page.pageInfo.nextCursor ?? '';
    } else {
      let page: z.infer<typeof jiraPage>;
      if (config.transport === 'mcp') {
        page = await mcpPage(await readers.mcp(), site, jql, cursor);
      } else {
        const get = await readers.rest(config);
        page = jiraPage.parse(
          await get('/rest/api/3/search/jql', {
            jql,
            fields: fields.join(','),
            maxResults: String(limit),
            ...(cursor ? { nextPageToken: cursor } : {}),
          }),
        );
      }
      issues = page.issues.map((i) => ({
        key: i.key,
        summary: i.fields.summary,
        status: i.fields.status.name,
      }));
      next = page.nextPageToken ?? (page.isLast === false ? '' : undefined);
    }
    if (key && issues.some((i) => i.key !== key)) throw Error('Jira returned a different issue.');
    if (next !== undefined && (!next || next === cursor || !issues.length))
      throw Error('Incomplete Jira search page. Narrow your search.');
    return searchPage.parse({ issues, next });
  } catch (error) {
    if (error instanceof Error && error.message === 'Jira request failed (HTTP 400).')
      throw Error('Jira rejected the search. Check the project key and try fewer words.');
    if (error instanceof z.ZodError)
      throw Error('Incomplete Jira search response. Check your connection.');
    throw error;
  }
}
