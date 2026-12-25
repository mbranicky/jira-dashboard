import { z } from 'zod';
import type { Connection } from '../shared/contracts';
import { authorization, loadCredentials } from './credentials';
import { parseBoardUrl, timeoutSignal } from './jira';
import { metadataFetch } from './metadata-cache';
import { rejectedResponse } from './operation-errors';
import type { JiraMcpConnection } from './mcp-client';
import { boardTool, writeTool, type McpContentTool, type McpWriteTool } from './mcp-tools';
import { TwgConnection } from './twg-client';
import { assertTwgWrites } from './twg-writes';
import { assertRestConnection } from '../shared/connection-mode';

type Reader = Pick<
  JiraMcpConnection,
  'verifiedBinding' | 'boardTools' | 'hasWriteAccess' | 'readContentTool' | 'writeJiraTool'
>;
type Params = Record<string, unknown>;
type Call<T> = {
  rest: string;
  mcp: [T, ...Params[]];
  twg: string[];
  boardProjects?: { boardId: number; start: number };
};
type Mutation = Call<McpWriteTool> & { body?: unknown; method?: 'POST' | 'PUT' | 'DELETE' };
export interface ActionTransport {
  mode: 'rest' | 'twg' | 'mcp';
  available: (name: McpWriteTool) => boolean;
  read: (call: Call<McpContentTool>) => Promise<unknown>;
  prepare: (call: Mutation) => () => Promise<unknown>;
}

export function mcpTransport(
  reader: Reader,
  tools: Awaited<ReturnType<Reader['boardTools']>>,
): ActionTransport {
  const { cloudId, accountId, siteUrl } = reader.verifiedBinding();
  function args(name: McpContentTool | McpWriteTool, variants: Params[], write: boolean) {
    for (const input of variants) {
      const params = { cloudId, ...input };
      try {
        if (write) writeTool(tools, name as McpWriteTool, params);
        else boardTool(tools, name as McpContentTool, params);
        return params;
      } catch {
        /* Try another supported input shape before any network call. */
      }
    }
    throw Error('Unsupported Atlassian MCP contract for ' + name + '. Open this issue in Jira.');
  }
  return {
    mode: 'mcp',
    available: (name) => reader.hasWriteAccess() && tools.some((t) => t.name === name),
    async read({ mcp: [name, ...variants] }) {
      const result = await reader.readContentTool(name, args(name, variants, false));
      const after = reader.verifiedBinding();
      if (after.accountId !== accountId || after.cloudId !== cloudId || after.siteUrl !== siteUrl)
        throw Error('MCP account or site changed. Refresh the board.');
      return result && typeof result === 'object' && 'data' in result ? result.data : result;
    },
    prepare({ mcp: [name, ...variants] }) {
      if (!reader.hasWriteAccess()) throw Error('Authorize Jira changes through MCP in Settings.');
      const input = args(name, variants, true);
      return () => reader.writeJiraTool(name, input);
    },
  };
}
export function twgTransport(
  config: Connection,
  make = () => new TwgConnection(config.twgExecutable),
): ActionTransport {
  const target = { site: parseBoardUrl(config.boardUrl).site, profile: config.twgProfile };
  async function run(args: string[], projects?: { boardId: number; start: number }) {
    const cli = make();
    try {
      await cli.requireProfileSupport();
      const result = projects
        ? await cli.boardProjects(target, projects.boardId, projects.start)
        : await cli.issueAction(target, args);
      const firstOption = args.findIndex((a) => a.startsWith('--'));
      const command = projects
        ? 'jira.board.projects.query'
        : ['jira', 'workitem', ...args.slice(0, firstOption < 0 ? args.length : firstOption)].join(
            '.',
          );
      const parsed = z
        .object({
          apiVersion: z.literal('v2'),
          command: z.literal(command),
          data: z.unknown(),
          pageInfo: z.object({ hasNextPage: z.boolean() }).nullish(),
          meta: z
            .object({
              acquisition: z
                .object({
                  failed: z.number().optional(),
                  omitted: z.number().optional(),
                  truncated: z.number().optional(),
                })
                .optional(),
            })
            .optional(),
        })
        .parse(result);
      if (
        (!projects && parsed.pageInfo?.hasNextPage) ||
        Object.values(parsed.meta?.acquisition ?? {}).some(Boolean)
      )
        throw Error('TWG returned incomplete results. Open Jira for the complete list.');
      if (projects && parsed.pageInfo?.hasNextPage) {
        const page = Array.isArray(parsed.data)
          ? { values: parsed.data }
          : z.record(z.string(), z.unknown()).parse(parsed.data);
        return { ...page, isLast: false };
      }
      return parsed.data;
    } finally {
      cli.close();
    }
  }
  return {
    mode: 'twg',
    available: () => !!config.twgWrites,
    read: ({ twg, boardProjects }) => run(twg, boardProjects),
    prepare: ({ twg }) => {
      assertTwgWrites(config);
      return () => run(twg);
    },
  };
}
export function restTransport(cloudId: string, auth: string, send = fetch): ActionTransport {
  const base = 'https://api.atlassian.com/ex/jira/' + z.string().uuid().parse(cloudId) + '/rest/';
  async function request(path: string, method: string, body?: unknown) {
    const res = await send(base + (path.startsWith('agile/') ? '' : 'api/3/') + path, {
      method,
      headers: {
        Authorization: auth,
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'error',
      signal: timeoutSignal(30000),
    });
    if (!res.ok)
      throw rejectedResponse(
        res.status,
        'Jira rejected this action (HTTP ' +
          res.status +
          '). Check field values, permissions and token scopes.',
        res.headers.get('retry-after'),
      );
    const raw = await res.text();
    return raw ? JSON.parse(raw) : null;
  }
  return {
    mode: 'rest',
    available: () => true,
    read: ({ rest }) => request(rest, 'GET'),
    prepare:
      ({ rest, method = 'POST', body }) =>
      () =>
        request(rest, method, body),
  };
}
export async function actionTransport(
  config: Connection,
  connect: () => Promise<Reader>,
  account: string,
) {
  if (config.transport === 'twg') return twgTransport(config);
  const { site } = parseBoardUrl(config.boardUrl);
  if (config.transport === 'mcp') {
    const reader = await connect(),
      tools = await reader.boardTools();
    const binding = reader.verifiedBinding();
    if (binding.accountId !== account || binding.siteUrl !== site)
      throw Error('MCP account changed. Refresh the board.');
    const result = mcpTransport(reader, tools);
    if (!config.mcpWrites) result.available = () => false;
    return result;
  }
  assertRestConnection(config);
  const res = await metadataFetch(site + '/_edge/tenant_info', {
    signal: timeoutSignal(15000),
    redirect: 'error',
  });
  if (!res.ok) throw Error('Cannot resolve Jira site.');
  const { cloudId } = z.object({ cloudId: z.string().uuid() }).parse(await res.json());
  return restTransport(cloudId, authorization(await loadCredentials(config.envPath)));
}
