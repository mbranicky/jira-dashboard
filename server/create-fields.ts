import { z } from 'zod';
import { type CreateField, type Creation, validCreateValue } from '../shared/issue-actions';
import { markdownToAdf } from '../shared/comments';
import { creationUsers } from './create-projects';
import type { Services } from './issue-actions';
import type { ActionTransport } from './action-transport';

const rawField = z.object({
  fieldId: z.string().optional(),
  key: z.string().optional(),
  id: z.string().optional(),
  name: z.string().optional(),
  fieldName: z.string().optional(),
  required: z.boolean().optional(),
  hasDefaultValue: z.boolean().optional(),
  schema: z
    .object({
      type: z.string().optional(),
      items: z.string().optional(),
      custom: z.string().optional(),
    })
    .nullish(),
  allowedValues: z.unknown().optional(),
});
const choices = z.array(
  z.object({
    id: z.union([z.number().int().positive(), z.string().regex(/^\d+$/)]).transform(String),
    name: z.string().optional(),
    value: z.string().optional(),
    disabled: z.boolean().optional(),
  }),
);
function fieldKind(
  id: string,
  schema: z.infer<typeof rawField>['schema'],
  options: number,
  hasValues: boolean,
): CreateField['kind'] {
  if (id === 'description') return 'textarea';
  if (id === 'parent' || id === 'assignee' || id === 'labels') return id;
  if (id === 'duedate') return 'date';
  if (id === 'priority') return options ? 'option' : 'unsupported';
  if (!/^customfield_\d+$/.test(id)) return 'unsupported';
  if (schema?.custom?.endsWith(':gh-sprint')) return 'sprint';
  if (schema?.type === 'array')
    return options && schema.items === 'option' ? 'multi' : 'unsupported';
  if (options && schema?.type !== 'option-with-child') return 'option';
  if (hasValues) return 'unsupported';
  if (schema?.type === 'number' || schema?.type === 'date') return schema.type;
  if (schema?.type === 'string')
    return schema.custom?.endsWith(':textarea') ? 'textarea' : 'string';
  return 'unsupported';
}
export function createFields(
  raw: unknown[],
  mode: ActionTransport['mode'],
  subtask: boolean,
  standalone: boolean,
) {
  const fields: CreateField[] = [];
  let descriptionAllowed = mode !== 'rest';
  for (const entry of raw) {
    const f = rawField.parse(entry);
    const id = z.string().parse(f.fieldId ?? f.key ?? f.id);
    if (['summary', 'project', 'issuetype'].includes(id) || (subtask && id === 'parent')) continue;
    if (id === 'description') descriptionAllowed = true;
    const required = f.required !== false && !f.hasDefaultValue;
    const parsed = choices.safeParse(f.allowedValues);
    const options = parsed.success
      ? parsed.data
          .filter((o) => !o.disabled)
          .map((o) => ({ id: o.id, name: o.name ?? o.value ?? o.id }))
      : [];
    const kind = fieldKind(id, f.schema, options.length, f.allowedValues != null);
    if (!required && (!standalone || kind === 'unsupported' || id === 'description')) continue;
    fields.push({ id, name: f.name ?? f.fieldName ?? id, kind, required, options });
  }
  // TWG 1.4 reports only custom fields. Expose its native creation flags separately.
  if (mode === 'twg' && standalone) {
    for (const [id, name, kind] of [
      ['parent', 'Parent', 'parent'],
      ['assignee', 'Assignee', 'assignee'],
      ['labels', 'Labels', 'labels'],
      ['priority', 'Priority', 'string'],
    ] as const) {
      if (!fields.some((f) => f.id === id))
        fields.push({ id, name, kind, options: [], required: false });
    }
  }
  return { fields, descriptionAllowed, searchAssignees: mode !== 'twg' };
}

export async function encodeCreateFields(
  io: ActionTransport,
  change: Creation,
  fields: CreateField[],
  services: Services,
) {
  const { values, description, project } = change;
  const extra: Record<string, unknown> = {};
  if (Object.keys(values).some((k) => k === 'description' || !fields.some((f) => f.id === k)))
    throw Error('Fields have changed. Reload the form.');
  for (const f of fields) {
    const v = f.id === 'description' ? description : values[f.id];
    if (!validCreateValue(f, v)) throw Error('Check ' + f.name + ' in Jira.');
    if (!v?.length || f.id === 'description') continue;
    if (Array.isArray(v)) {
      extra[f.id] = v.map((id) => ({ id }));
      continue;
    }
    switch (f.kind) {
      case 'option':
        extra[f.id] = { id: v };
        break;
      case 'number':
        extra[f.id] = Number(v);
        break;
      case 'textarea':
        extra[f.id] = markdownToAdf(v);
        break;
      case 'labels':
        extra[f.id] = [...new Set(v.trim().split(/[\s,]+/))];
        break;
      case 'parent':
        extra[f.id] = { key: v };
        break;
      case 'sprint': {
        const board = await services.board();
        if (
          !board.sprints.some((s) => String(s.id) === v && ['active', 'future'].includes(s.state))
        )
          throw Error('Choose an active or future sprint on this board.');
        extra[f.id] = Number(v);
        break;
      }
      case 'assignee': {
        if (
          v !== services.account &&
          !(await creationUsers(io, project, v, true)).some((u) => u.value === v)
        )
          throw Error('Choose an assignable user in this project.');
        extra[f.id] = { accountId: v };
        break;
      }
      default:
        extra[f.id] = v;
    }
  }
  return extra;
}
