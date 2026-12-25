import { z } from 'zod';
import type { ActionReads, connectionCheckResult } from '../shared/connection-check';
import { JiraScopeError, type createReader } from './jira';

type Read = ReturnType<typeof createReader>;
type Result = Pick<
  z.infer<typeof connectionCheckResult>,
  'issuePermissions' | 'permissionCheckReason' | 'reads'
>;

const permissionKeys = [
  'TRANSITION_ISSUES',
  'ADD_COMMENTS',
  'CREATE_ATTACHMENTS',
  'CREATE_ISSUES',
  'LINK_ISSUES',
  'EDIT_OWN_COMMENTS',
  'EDIT_ALL_COMMENTS',
  'EDIT_ISSUES',
  'SCHEDULE_ISSUES',
  'BROWSE_PROJECTS',
] as const;

async function issuePermissions(get: Read, issueKey: string): Promise<Result> {
  try {
    const { permissions } = z
      .object({ permissions: z.record(z.string(), z.unknown()) })
      .parse(
        await get('/rest/api/3/mypermissions', { issueKey, permissions: permissionKeys.join(',') }),
      );
    const granted = (key: (typeof permissionKeys)[number]) =>
      z.object({ havePermission: z.boolean() }).safeParse(permissions[key]).data?.havePermission ??
      null;
    // Jira can omit individual permissions. A missing grant is not a denial.
    const all = (a: boolean | null, b: boolean | null) =>
      a === false || b === false ? false : a && b;
    const any = (a: boolean | null, b: boolean | null) =>
      a === true || b === true ? true : a === false && b === false ? false : null;
    const create = granted('CREATE_ISSUES'),
      link = granted('LINK_ISSUES');
    return {
      issuePermissions: {
        issueKey,
        move: granted('TRANSITION_ISSUES'),
        comment: granted('ADD_COMMENTS'),
        upload: granted('CREATE_ATTACHMENTS'),
        create: all(create, link),
        subtask: create,
        link,
        editComment: any(granted('EDIT_OWN_COMMENTS'), granted('EDIT_ALL_COMMENTS')),
        planning: all(granted('EDIT_ISSUES'), granted('SCHEDULE_ISSUES')),
        reference: link,
        // Managing other people's subscriptions is a separate permission.
        watch: granted('BROWSE_PROJECTS'),
      },
    };
  } catch (e) {
    return { permissionCheckReason: e instanceof JiraScopeError ? 'missing-scope' : 'unavailable' };
  }
}

// Only return fixed outcomes. Never include a comment, URL, watcher or response body in diagnostics.
async function probe(read: () => Promise<boolean>) {
  try {
    return (await read()) ? ('passed' as const) : ('empty' as const);
  } catch (e) {
    return e instanceof JiraScopeError ? ('missing-scope' as const) : ('unavailable' as const);
  }
}
async function issueTypes(get: Read, project: string): Promise<ActionReads> {
  const type = z
    .object({
      subtask: z.boolean().optional(),
      isSubtask: z.boolean().optional(),
      hierarchyLevel: z.number().optional(),
    })
    .transform(
      (t) =>
        t.subtask ??
        t.isSubtask ??
        (t.hierarchyLevel === undefined ? undefined : t.hierarchyLevel === -1),
    );
  try {
    const page = z
      .object({
        issueTypes: z.array(type).optional(),
        values: z.array(type).optional(),
        total: z.number().optional(),
        isLast: z.boolean().optional(),
      })
      .parse(
        await get('/rest/api/3/issue/createmeta/' + project + '/issuetypes', { maxResults: '100' }),
      );
    const types = page.issueTypes ?? page.values;
    if (!types) throw Error();
    const incomplete =
      page.isLast === false || (page.total ?? 0) > types.length || types.includes(undefined);
    const available = (subtask: boolean) =>
      types.includes(subtask) ? 'passed' : incomplete ? 'unavailable' : 'empty';
    return { issueTypes: available(false), subtaskTypes: available(true) };
  } catch (e) {
    const state = e instanceof JiraScopeError ? 'missing-scope' : 'unavailable';
    return { issueTypes: state, subtaskTypes: state };
  }
}
export async function checkIssueActions(
  get: Read,
  issueKey: string | undefined,
  hasSprint: boolean,
): Promise<Result> {
  const linkTypes = probe(
    async () =>
      z
        .object({ issueLinkTypes: z.array(z.object({ id: z.union([z.number(), z.string()]) })) })
        .parse(await get('/rest/api/3/issueLinkType')).issueLinkTypes.length > 0,
  );
  if (!issueKey || !/^[A-Z][A-Z0-9_]*-[1-9]\d*$/.test(issueKey))
    return {
      permissionCheckReason: issueKey ? 'unavailable' : hasSprint ? 'no-issue' : 'no-sprint',
      reads: { linkTypes: await linkTypes },
    };
  const base = '/rest/api/3/issue/' + issueKey;
  const [permissions, types, comments, webLinks, watching] = await Promise.all([
    issuePermissions(get, issueKey),
    issueTypes(get, issueKey.split('-')[0]),
    probe(async () => {
      z.object({ comments: z.array(z.unknown()) }).parse(
        await get(base + '/comment', { maxResults: '1' }),
      );
      return true;
    }),
    probe(async () => {
      z.array(z.unknown()).parse(await get(base + '/remotelink'));
      return true;
    }),
    probe(async () => {
      z.object({ isWatching: z.boolean() }).parse(await get(base + '/watchers'));
      return true;
    }),
  ]);
  return {
    ...permissions,
    reads: { ...types, linkTypes: await linkTypes, comments, webLinks, watching },
  };
}
