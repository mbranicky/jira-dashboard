import { defineRpc } from '@getpaseo/plugin';
import { z } from 'zod';
import { operationReceipt, operationScope } from './operations';
import { relationshipSchema } from './relationships';

const key = relationshipSchema.shape.key;
export const projectKey = z.string().regex(/^[A-Z][A-Z0-9_]{0,63}$/);
const id = z.string().regex(/^\d+$/);
const label = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .refine((v) => !v.includes('\0'));
const text = z
  .string()
  .max(16000)
  .refine((v) => !v.includes('\0'));
const relation = z.object({ id, direction: z.enum(['inward', 'outward']), label });
const option = z.object({ id: z.string(), name: z.string() });
const field = z.object({
  required: z.boolean().optional(),
  id: z.string(),
  name: z.string(),
  kind: z.enum([
    'string',
    'number',
    'option',
    'multi',
    'textarea',
    'date',
    'parent',
    'sprint',
    'labels',
    'assignee',
    'unsupported',
  ]),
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
export type CreateField = z.infer<typeof field>;
const value = z.union([text, z.array(id).max(100)]);
export type CreateValues = Record<string, z.infer<typeof value>>;
export const createProjects = defineRpc({
  name: 'issue.create.projects',
  input: z.object({ revision: z.string() }),
  output: z.array(z.object({ key: projectKey, name: z.string() })),
});
export const createAssignees = defineRpc({
  name: 'issue.create.assignees',
  input: z.object({
    revision: z.string(),
    project: projectKey,
    query: z.string().trim().min(2).max(100),
  }),
  output: z.array(z.object({ value: z.string(), label: z.string() })),
});
const metadata = z.object({
  descriptionAllowed: z.boolean().optional(),
  searchAssignees: z.boolean().optional(),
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
    standalone: z.literal(true).optional(),
    typeId: id,
    typeName: label,
    summary: label,
    description: text,
    parent: key.optional(),
    relation: relation.optional(),
    values: z.record(z.string().regex(/^[a-zA-Z][\w]*$/), value),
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
  input: z
    .object({ key: key.or(projectKey), revision: z.string(), request: inspect })
    .refine(
      ({ key, request }) =>
        key.includes('-') || (request.kind === 'create' && request.project === key),
    ),
  output: z.object({ scope: operationScope, meta: metadata }),
});
export const submitAction = defineRpc({
  name: 'issue.actions.submit',
  input: z
    .object({
      key: key.or(projectKey),
      scope: operationScope,
      id: z.string().uuid(),
      change: changeSchema,
    })
    .refine(({ key, change }) =>
      change.kind === 'create' && change.standalone
        ? key === change.project && !change.relation && !change.parent
        : key.includes('-'),
    ),
  output: z.object({ receipt: operationReceipt, error: z.string().optional() }),
});
export type Inspection = z.infer<typeof inspect>;
export type ActionMeta = z.infer<typeof metadata>;
export type Change = z.infer<typeof changeSchema>;
export type Relation = z.infer<typeof relation>;
export type Creation = Extract<Change, { kind: 'create' }>;

// Used in the editor and again against fresh metadata before delivery.
export function validCreateValue(f: CreateField, v: CreateValues[string] | undefined) {
  if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) return f.required === false;
  if (f.kind === 'multi')
    return (
      Array.isArray(v) &&
      v.length <= 100 &&
      new Set(v).size === v.length &&
      v.every((id) => f.options.some((o) => o.id === id))
    );
  if (typeof v !== 'string' || !v.trim()) return false;
  switch (f.kind) {
    case 'unsupported':
      return false;
    case 'parent':
      return key.safeParse(v).success;
    case 'option':
      return f.options.some((o) => o.id === v);
    case 'date':
      return z.iso.date().safeParse(v).success;
    case 'number':
      return Number.isFinite(Number(v));
    case 'sprint':
      return /^[1-9]\d*$/.test(v) && Number.isSafeInteger(Number(v));
    case 'assignee':
      return v.length <= 255 && !/\s/.test(v);
    case 'labels':
      return v
        .trim()
        .split(/[\s,]+/)
        .every((l) => l.length > 0 && l.length <= 255);
    default:
      return true;
  }
}
