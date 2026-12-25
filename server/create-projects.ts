import { z } from 'zod';
import { projectKey } from '../shared/issue-actions';
import type { ActionTransport } from './action-transport';
import { userChoices } from './field-edits';

const project = z.object({ key: projectKey, name: z.string() });
const page = z.object({
  values: z.array(project).optional(),
  projects: z.array(project).optional(),
  total: z.number().optional(),
  isLast: z.boolean().optional(),
  startAt: z.number().optional(),
});

// REST and TWG expose board projects. MCP lists the account's visible projects.
// Project membership alone never grants create permission.
export async function projectsForCreation(io: ActionTransport, boardId: number) {
  const found = new Map<string, z.infer<typeof project>>();
  if (!io.available('createJiraIssue')) throw Error('Enable Jira changes to create issues.');
  for (let n = 0; n < 40; n++) {
    const start = found.size;
    const raw = await io.read({
      rest: 'agile/1.0/board/' + boardId + '/project?startAt=' + start + '&maxResults=50',
      mcp: ['listJiraProjects', { startAt: start, maxResults: 50 }, ...(start ? [] : [{}])],
      twg: [],
      boardProjects: { boardId, start },
    });
    const chunk = page.parse(Array.isArray(raw) ? { values: raw } : raw);
    const items = chunk.values ?? chunk.projects;
    if (!items || (chunk.startAt !== undefined && chunk.startAt !== start)) break;
    for (const entry of items) found.set(entry.key, entry);
    if (chunk.isLast !== false && !(Number(chunk.total) > found.size)) return [...found.values()];
    if (start === found.size) break;
  }
  throw Error('Could not load all projects. Enter a project key.');
}

export async function requireCreateAccess(io: ActionTransport, project: string) {
  if (!io.available('createJiraIssue'))
    throw Error('Enable Jira changes and check create support on this connection.');
  if (io.mode !== 'rest') return;
  const raw = await io.read({
    rest: 'mypermissions?projectKey=' + project + '&permissions=BROWSE_PROJECTS,CREATE_ISSUES',
    mcp: ['getJiraIssue'],
    twg: [],
  });
  const rights = z
    .object({ permissions: z.record(z.string(), z.object({ havePermission: z.boolean() })) })
    .parse(raw).permissions;
  if (!rights.BROWSE_PROJECTS?.havePermission || !rights.CREATE_ISSUES?.havePermission)
    throw Error(
      'You need Browse projects and Create issues in ' +
        project +
        '. Choose another project or contact your Jira administrator.',
    );
}

export async function creationUsers(
  io: ActionTransport,
  project: string,
  query: string,
  byId = false,
) {
  if (io.mode === 'twg' || !io.available('createJiraIssue'))
    throw Error('Assignee search is unavailable on this connection.');
  const filter: Record<string, string> = byId ? { accountId: query } : { query };
  const data = await io.read({
    rest: 'user/assignable/search?' + new URLSearchParams({ project, maxResults: '50', ...filter }),
    mcp: [
      'listJiraIssueAssignableUsers',
      { project, ...filter },
      { projectKey: project, ...filter },
      { projectIdOrKey: project, ...filter },
      ...(byId
        ? [
            { project, query },
            { projectKey: project, query },
            { projectIdOrKey: project, query },
          ]
        : []),
    ],
    twg: [],
  });
  return userChoices(
    Array.isArray(data) ? data : z.object({ users: z.array(z.unknown()) }).parse(data).users,
  );
}
