import { defineRpc } from '@getpaseo/plugin';
import { z } from 'zod';

export const actionLabels = {
  move: 'Move issue',
  comment: 'Post comment',
  upload: 'Upload attachment',
  create: 'Create related issue',
  subtask: 'Create subtask',
  link: 'Link issues',
  editComment: 'Edit own comment',
  planning: 'Move to sprint or backlog',
  reference: 'Add web link',
  watch: 'Watch or unwatch',
} as const;
export type CheckedAction = keyof typeof actionLabels;
const grants = z.object({
  move: z.boolean().nullable(),
  comment: z.boolean().nullable(),
  upload: z.boolean().nullable(),
  create: z.boolean().nullable().optional(),
  subtask: z.boolean().nullable().optional(),
  link: z.boolean().nullable().optional(),
  editComment: z.boolean().nullable().optional(),
  planning: z.boolean().nullable().optional(),
  reference: z.boolean().nullable().optional(),
  watch: z.boolean().nullable().optional(),
});
const readState = z.enum(['passed', 'missing-scope', 'unavailable', 'empty']);
export const actionReads = z.object({
  issueTypes: readState.optional(),
  subtaskTypes: readState.optional(),
  linkTypes: readState.optional(),
  comments: readState.optional(),
  webLinks: readState.optional(),
  watching: readState.optional(),
});
export type ActionReads = z.infer<typeof actionReads>;
export const connectionCheckResult = z.object({
  ok: z.boolean(),
  permissionCheckReason: z
    .enum(['missing-scope', 'no-issue', 'no-sprint', 'unavailable'])
    .optional(),
  issuePermissions: grants.extend({ issueKey: z.string() }).optional(),
  reads: actionReads.optional(),
  backlog: z.enum(['passed', 'missing-scope', 'unavailable']).optional(),
  version: z
    .string()
    .regex(/^\d+\.\d+\.\d+$/)
    .optional(),
  contracts: grants.optional(),
  steps: z.array(
    z.object({
      label: z.string(),
      state: z.enum(['passed', 'failed', 'skipped']),
      message: z.string(),
    }),
  ),
});
export const testConnection = defineRpc({
  name: 'connection.test',
  input: z.object({ boardUrl: z.string().trim().min(1), envPath: z.string().trim().min(1) }),
  output: connectionCheckResult,
});
