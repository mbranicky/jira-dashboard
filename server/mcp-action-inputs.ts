import type { McpContentTool, McpWriteTool } from './mcp-tools';

// Share the exact argument alternatives with offline contract checks. The
// catalogue can validate them without invoking a tool or sending sample data.
type Params = Record<string, unknown>;
export type McpCall<Name extends McpContentTool | McpWriteTool> = [Name, ...Params[]];
function call<Name extends McpContentTool | McpWriteTool>(
  name: Name,
  ...inputs: Params[]
): McpCall<Name> {
  return [name, ...inputs];
}
export const mcpInput = {
  issue: (issueIdOrKey: string, fields: string[]) =>
    call('getJiraIssue', { issueIdOrKey, fields, view: 'full' }, { issueIdOrKey, fields }),
  types: (project: string) =>
    call('listJiraProjectIssueTypesMetadata', { projectIdOrKey: project }, { projectKey: project }),
  fields: (project: string, issueTypeId: string) =>
    call(
      'getJiraIssueTypeMetaWithFields',
      { projectIdOrKey: project, issueTypeId },
      { projectKey: project, issueTypeId },
    ),
  create: (input: Params) =>
    call('createJiraIssue', input, { ...input, contentFormat: 'markdown' }),
  link: (name: string, a: string, b: string) =>
    call(
      'createJiraIssueLink',
      { type: name, inwardIssue: a, outwardIssue: b },
      { linkType: name, inwardIssue: a, outwardIssue: b },
      { type: { name }, inwardIssue: { key: a }, outwardIssue: { key: b } },
      { issueLinkTypeName: name, inwardIssueKey: a, outwardIssueKey: b },
    ),
  edit: (args: Params) =>
    call('addOrEditJiraIssueComment', { ...args, responseContentFormat: 'html' }, args),
  planning: (issueIdOrKey: string, target: number | null) =>
    call(
      'transitionJiraIssue',
      target ? { issueIdOrKey, sprintId: target } : { issueIdOrKey, moveToBacklog: true },
      { issueIdOrKey, sprintId: target ? String(target) : 'backlog' },
      { issueIdOrKey, sprint: target ?? 'backlog' },
    ),
  reference: (issueIdOrKey: string, object: { url: string; title: string }) =>
    call('createJiraIssueRemoteIssueLink', { issueIdOrKey, ...object }, { issueIdOrKey, object }),
  watch: (issueIdOrKey: string, desired: boolean) =>
    call(
      'watchJiraIssue',
      { issueIdOrKey, watch: desired },
      { issueIdOrKey, action: desired ? 'watch' : 'unwatch' },
      { issueIdOrKey, watching: desired },
    ),
};
