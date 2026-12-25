import { mcpInput } from './mcp-action-inputs';
import { readBack } from './operation-errors';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { JiraComment } from '../shared/comments';
import type { Change } from '../shared/issue-actions';
import type { ActionTransport } from './action-transport';
import { plainDoc } from './issue-creation';

// Limit editing to losslessly round-trippable paragraphs. Retain the generated
// first link separately so it is never part of the user's editable text.
const paragraph = z.object({
  type: z.literal('paragraph'),
  content: z
    .array(
      z.object({
        type: z.literal('text'),
        text: z.string(),
        marks: z
          .array(z.object({ type: z.literal('link'), attrs: z.object({ href: z.string() }) }))
          .optional(),
      }),
    )
    .optional(),
});
const doc = z.object({ type: z.literal('doc'), content: z.array(paragraph) });
export function editableComment(raw: unknown) {
  const result = z
    .object({
      author: z.object({ accountId: z.string().min(1) }),
      updated: z.string(),
      body: doc,
      visibility: z.unknown().optional(),
      jsdPublic: z.boolean().optional(),
      parentId: z.unknown().optional(),
      editable: z.boolean().optional(),
    })
    .safeParse(raw);
  if (!result.success) return;
  const c = result.data;
  if (c.jsdPublic === false || c.editable === false) return;
  const parts = [...c.body.content];
  const first = parts[0]?.content;
  let prefix;
  if (
    first?.length === 1 &&
    first[0].marks?.length === 1 &&
    /^Linked reply to .+/.test(first[0].text) &&
    /\?focusedCommentId=\d+$/.test(first[0].marks[0].attrs.href)
  ) {
    prefix = { label: first[0].text, href: first[0].marks[0].attrs.href };
    parts.shift();
  }
  if (parts.some((p) => p.content?.some((r) => r.marks?.length))) return;
  const text = parts.map((p) => p.content?.map((r) => r.text).join('') ?? '').join('\n');
  if (!text.trim() || text.length > 16000) return;
  return {
    accountId: c.author.accountId,
    audience: c.visibility
      ? createHash('sha256').update(JSON.stringify(c.visibility)).digest('hex')
      : undefined,
    text,
    prefix,
    version: createHash('sha256').update(JSON.stringify(c)).digest('hex'),
  };
}

export async function commentPermissions(io: ActionTransport, key: string) {
  if (!io.available('addOrEditJiraIssueComment')) return false;
  if (io.mode !== 'rest') return true;
  const result = await io.read({
    rest: 'mypermissions?issueKey=' + key + '&permissions=EDIT_OWN_COMMENTS,EDIT_ALL_COMMENTS',
    mcp: ['getJiraIssue'],
    twg: [],
  });
  return z
    .object({ permissions: z.record(z.string(), z.object({ havePermission: z.boolean() })) })
    .parse(result).permissions;
}
export function canEdit(
  permission: Awaited<ReturnType<typeof commentPermissions>>,
  comment: JiraComment,
  account: string,
  mode: string,
) {
  return (
    !!permission &&
    !!comment.edit &&
    comment.edit.accountId === account &&
    (permission === true ||
      permission.EDIT_OWN_COMMENTS?.havePermission ||
      permission.EDIT_ALL_COMMENTS?.havePermission) &&
    (!comment.restricted || mode === 'rest') &&
    (!comment.edit.prefix || mode === 'rest')
  );
}
export async function prepareComment(
  io: ActionTransport,
  key: string,
  change: Extract<Change, { kind: 'editComment' }>,
  account: string,
  read: () => Promise<JiraComment | undefined>,
  site: string,
) {
  const current = await read();
  const edit = current?.edit;
  if (
    !edit ||
    edit.version !== change.version ||
    current?.id !== change.commentId ||
    !canEdit(await commentPermissions(io, key), current, account, io.mode)
  )
    throw Error(
      'Comment changed, was removed or cannot be edited. Copy your draft and refresh comments.',
    );
  const rest = 'issue/' + key + '/comment/' + change.commentId;
  const body = plainDoc(change.body);
  let visibility: unknown;
  if (io.mode === 'rest') {
    const raw = z
      .object({
        id: z.literal(change.commentId),
        body: z.object({ content: z.array(z.unknown()) }).passthrough(),
        visibility: z.unknown().optional(),
      })
      .passthrough()
      .parse(await io.read({ rest, mcp: ['listJiraIssueComments'], twg: [] }));
    if (editableComment(raw)?.version !== change.version)
      throw Error('Comment changed. Refresh comments.');
    if (edit.prefix) {
      const link = new URL(edit.prefix.href);
      if (link.origin !== site || link.pathname !== '/browse/' + key)
        throw Error('Edit this linked reply in Jira.');
      (body.content as unknown[]).unshift(raw.body.content[0]);
    }
    if (raw.visibility)
      visibility = z
        .object({
          type: z.enum(['group', 'role']),
          value: z.string().optional(),
          identifier: z.string().optional(),
        })
        .refine((v) => !!(v.value || v.identifier))
        .parse(raw.visibility);
  }
  const args = {
    issueIdOrKey: key,
    commentId: change.commentId,
    commentBody: change.body.replace(/([\\`*_{}\[\]<>#+.!|~-])/g, '\\$1'),
    contentFormat: 'markdown',
  };
  const write = io.prepare({
    rest,
    method: 'PUT',
    body: { body, ...(visibility ? { visibility } : {}) },
    mcp: mcpInput.edit(args),
    twg: [
      'comment',
      'update',
      '--id',
      change.commentId,
      '--issue-id',
      key,
      '--body=' + change.body,
      '--body-format',
      'plain',
    ],
  });
  return async () => {
    await write();
    const updated = await readBack(read);
    if (
      !updated?.edit ||
      updated.edit.text !== change.body ||
      updated.edit.accountId !== account ||
      updated.created !== current.created ||
      updated.restricted !== current.restricted ||
      updated.parentId !== current.parentId ||
      updated.edit.audience !== edit.audience ||
      updated.edit.prefix?.label !== edit.prefix?.label ||
      updated.edit.prefix?.href !== edit.prefix?.href
    )
      throw Error('Comment edit could not be verified.');
    return { resultId: change.commentId };
  };
}
