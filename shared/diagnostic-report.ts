import type { z } from 'zod';
import {
  actionLabels,
  type CheckedAction,
  type ActionReads,
  type connectionCheckResult,
} from './connection-check';

// These are the additions to the documented 27 scopes. A GET cannot
// establish which write scopes were granted to the API token.
export const tokenScopeGuide = [
  ['Backlog', 'read:board-scope:jira-software'],
  ['Issue creation', 'write:comment.property:jira'],
  ['Issue links', 'read:issue-link-type:jira', 'write:issue-link:jira'],
  ['Permission lookup', 'read:permission:jira'],
  ['Sprint and backlog', 'write:sprint:jira-software', 'write:board-scope:jira-software'],
  ['Web links', 'read:issue.remote-link:jira', 'write:issue.remote-link:jira'],
  ['Watching', 'read:issue.watcher:jira', 'write:issue.watcher:jira'],
] as const;

const readScopes: Record<keyof ActionReads, string[]> = {
  issueTypes: ['read:issue-meta:jira', 'read:avatar:jira', 'read:field-configuration:jira'],
  subtaskTypes: ['read:issue-meta:jira', 'read:avatar:jira', 'read:field-configuration:jira'],
  linkTypes: ['read:issue-link-type:jira'],
  comments: [
    'read:comment:jira',
    'read:comment.property:jira',
    'read:group:jira',
    'read:project:jira',
    'read:project-role:jira',
    'read:user:jira',
    'read:avatar:jira',
  ],
  webLinks: ['read:issue.remote-link:jira', 'read:status:jira'],
  watching: ['read:issue.watcher:jira', 'read:user:jira', 'read:avatar:jira'],
};
function readLabel(state: ActionReads[keyof ActionReads], passed: string, empty = 'No results') {
  switch (state) {
    case 'passed':
      return passed;
    case 'missing-scope':
      return 'Scope mismatch';
    case 'empty':
      return empty;
    case 'unavailable':
      return 'Read failed';
    default:
      return 'Read not checked';
  }
}
function restChecks(reads: ActionReads, sprints: boolean): Record<CheckedAction, string> {
  const comment = readLabel(reads.comments, 'Comments readable');
  const link = readLabel(reads.linkTypes, 'Link types available', 'No link types');
  return {
    move: 'Workflow rules apply',
    comment,
    upload: 'File limits apply',
    create:
      reads.issueTypes === 'passed' && reads.linkTypes !== 'passed'
        ? link
        : readLabel(reads.issueTypes, 'Issue and link types available', 'No issue types'),
    subtask: readLabel(reads.subtaskTypes, 'Subtask type available', 'No subtask type'),
    link,
    editComment: comment,
    planning: sprints ? 'Sprints readable' : 'No sprint checked',
    reference: readLabel(reads.webLinks, 'Web links readable'),
    watch: readLabel(reads.watching, 'Watch status readable'),
  };
}

// Only fixed labels, validated versions and enumerated outcomes belong in a shareable report.
export function diagnosticReport(
  result: z.infer<typeof connectionCheckResult>,
  transport: 'rest' | 'twg' | 'mcp',
  consent: boolean,
) {
  const stages = [
    'Authentication',
    'Board access',
    'Sprint access',
    'Sprint issues',
    'Workspace issue search',
    'MCP compatibility',
    'CLI compatibility',
    'Secret file',
    'Board URL',
    'Jira site',
  ];
  const connection =
    transport === 'rest'
      ? 'REST · Jira API v3'
      : transport === 'twg'
        ? 'TWG · ' + (result.version ?? 'Version unverified')
        : 'Atlassian MCP';
  const checks = result.steps
    .filter((step) => stages.includes(step.label))
    .map(({ label, state }) => ({ label, state }));
  const reads = result.reads ?? {};
  const scopeHints = new Set<string>();
  if (transport === 'rest') {
    if (result.backlog === 'missing-scope') {
      scopeHints.add('read:board-scope:jira-software');
      scopeHints.add('read:issue-details:jira');
    }
    if (result.permissionCheckReason === 'missing-scope') scopeHints.add('read:permission:jira');
    for (const check of Object.keys(readScopes) as (keyof ActionReads)[])
      if (reads[check] === 'missing-scope')
        for (const scope of readScopes[check]) scopeHints.add(scope);
  }
  const rest = restChecks(
    reads,
    checks.some((c) => c.label === 'Sprint issues' && c.state === 'passed'),
  );
  const actions = (Object.keys(actionLabels) as CheckedAction[]).map((operation) => {
    const supported = result.contracts?.[operation];
    const label = actionLabels[operation];
    let capability = 'Contract unverified';
    if (supported === false) capability = 'Tool unavailable or incompatible';
    else if (supported === true) capability = 'Contract verified';
    else if (transport === 'rest') capability = rest[operation];
    const grant = transport === 'rest' ? result.issuePermissions?.[operation] : undefined;
    let permission = 'Issue permission not checked';
    if (!consent) permission = 'Write consent disabled';
    else if (grant === true) permission = 'Permission granted';
    else if (grant === false) permission = 'Permission denied';
    return { label, capability, permission };
  });
  return {
    connection,
    checks,
    actions,
    backlog: result.backlog,
    scopeHints: Array.from(scopeHints),
  };
}
