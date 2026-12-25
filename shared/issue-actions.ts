import { defineRpc } from '@getpaseo/plugin';
import { z } from 'zod';
import { operationReceipt, operationScope } from './operations';
import { relationshipSchema } from './relationships';

const key = relationshipSchema.shape.key;
export const projectKey = z.string().regex(/^[A-Z][A-Z0-9_]{0,63}$/);
const id = z.string().regex(/^\d+$/);
const label = z.string().trim().min(1).max(255);
const text = z
  .string()
  .max(16000)
  .refine((v) => !v.includes('\0'));
const relation = z.object({ id, direction: z.enum(['inward', 'outward']), label });
const option = z.object({ id: z.string(), name: z.string() });
const field = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(['string', 'number', 'option', 'unsupported']),
  options: z.array(option),
});
export const safeWebUrl = z
  .string()
  .trim()
  .max(2048)
  .transform((v, ctx) => {
    try {
      const u = new URL(v);
      if (/^https:\/\//i.test(v) && !u.username && !u.password && !/[\s\\]/.test(v)) return u.href;
    } catch {}
    ctx.addIssue({ code: 'custom', message: 'Enter an HTTPS URL without credentials.' });
    return z.NEVER;
  });
const sprint = z.number().int().positive();
const metadata = z.object({
  types: z.array(option.extend({ subtask: z.boolean() })).optional(),
  fields: z.array(field).optional(),
  relations: z.array(relation).optional(),
  sprints: z.array(option.extend({ state: z.string() })).optional(),
  links: z.array(z.object({ title: z.string(), url: safeWebUrl })).optional(),
  incomplete: z.boolean().optional(),
  watching: z.boolean().optional(),
  unavailable: z.string().optional(),
});
const inspect = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('create'), project: projectKey, typeId: id.optional() }),
  z.object({ kind: z.literal('link') }),
  z.object({ kind: z.literal('planning'), current: sprint.nullable() }),
  z.object({ kind: z.literal('reference') }),
  z.object({ kind: z.literal('watch') }),
]);
export const changeSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('create'),
    project: projectKey,
    typeId: id,
    typeName: label,
    summary: label,
    description: text,
    parent: key.optional(),
    relation: relation.optional(),
    values: z.record(z.string().regex(/^[a-zA-Z][\w]*$/), z.string().max(2048)),
  }),
  z.object({ kind: z.literal('link'), target: key, relation }),
  z.object({
    kind: z.literal('planning'),
    current: sprint.nullable(),
    target: sprint.nullable(),
    targetName: label,
  }),
  z.object({ kind: z.literal('reference'), title: label, url: safeWebUrl }),
  z.object({ kind: z.literal('watch'), watching: z.boolean() }),
  z.object({
    kind: z.literal('editComment'),
    commentId: id,
    version: z.string().regex(/^[a-f0-9]{64}$/),
    body: text.refine((v) => !!v.trim()),
  }),
]);
export const inspectAction = defineRpc({
  name: 'issue.actions.inspect',
  input: z.object({ key, revision: z.string(), request: inspect }),
  output: z.object({ scope: operationScope, meta: metadata }),
});
export const submitAction = defineRpc({
  name: 'issue.actions.submit',
  input: z.object({ key, scope: operationScope, id: z.string().uuid(), change: changeSchema }),
  output: z.object({ receipt: operationReceipt, error: z.string().optional() }),
});
export type Inspection = z.infer<typeof inspect>;
export type ActionMeta = z.infer<typeof metadata>;
export type Change = z.infer<typeof changeSchema>;
export type Relation = z.infer<typeof relation>;
export type Creation = Extract<Change, { kind: 'create' }>;
