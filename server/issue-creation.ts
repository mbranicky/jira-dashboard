import { createFields, encodeCreateFields } from './create-fields';
import { requireCreateAccess } from './create-projects';
import type { Services } from './issue-actions';
import { markdownToAdf } from '../shared/comments';
import { mcpInput } from './mcp-action-inputs';
import { readBack } from './operation-errors';
import { z } from 'zod';
import type { ActionTransport } from './action-transport';
import type { ActionMeta, Creation, Relation } from '../shared/issue-actions';
import { relationshipSchema } from '../shared/relationships';

const id = z.union([z.number().int().positive(), z.string().regex(/^\d+$/)]).transform(String);
const record = z.record(z.string(), z.unknown());
export async function issueFields(io: ActionTransport, key: string, fields: string[]) {
  const data = await io.read({
    rest: 'issue/' + key + '?fields=' + fields.join(','),
    mcp: mcpInput.issue(key, fields),
    twg: ['get', '--issue-id', key, '--fields', fields.join(',')],
  });
  const issue = z
    .object({ key: z.literal(key) })
    .passthrough()
    .parse(io.mode === 'twg' ? z.array(record).length(1).parse(data)[0] : data);
  return record.parse(issue.fields ?? issue);
}
// Jira may cap maxResults below the requested page size. Never build a
// creation form from just the first page of required fields.
async function metadataRows(
  io: ActionTransport,
  call: Parameters<ActionTransport['read']>[0],
  keys: string[],
) {
  const all: unknown[] = [];
  for (let n = 0; n < 100; n++) {
    const value = await io.read(n ? { ...call, rest: call.rest + '&startAt=' + all.length } : call);
    if (!n && Array.isArray(value)) return value;
    const page = record.parse(value);
    if ((n || page.startAt !== undefined) && page.startAt !== all.length) break;
    const items = keys.map((k) => page[k]).find((x) => x != null);
    const rows = Array.isArray(items)
      ? items
      : Object.entries(record.parse(items)).map(([id, f]) => ({ id, ...record.parse(f) }));
    all.push(...rows);
    if (page.isLast !== false && !(Number(page.total) > all.length)) return all;
    if (!rows.length || io.mode !== 'rest' || !call.rest.includes('?maxResults=')) break;
  }
  throw Error('Incomplete Jira metadata. Open Jira for all choices.');
}
const linkType = z.object({ id, name: z.string(), inward: z.string(), outward: z.string() });
async function types(io: ActionTransport) {
  const raw = await metadataRows(
    io,
    {
      rest: 'issueLinkType',
      mcp: ['listJiraIssueLinkTypes', {}],
      twg: ['link-types', 'query'],
    },
    ['issueLinkTypes', 'linkTypes', 'values'],
  );
  return raw.map((x) => linkType.parse(x));
}
export async function relations(io: ActionTransport): Promise<Relation[]> {
  if (!io.available('createJiraIssueLink')) return [];
  return (await types(io)).flatMap((t) =>
    (t.outward === t.inward ? (['outward'] as const) : (['outward', 'inward'] as const)).map(
      (direction) => ({ id: t.id, direction, label: t[direction] }),
    ),
  );
}
async function resolveType(io: ActionTransport, relation: Relation) {
  const match = (await types(io)).find(
    (t) => t.id === relation.id && t[relation.direction] === relation.label,
  );
  if (!match) throw Error('The Jira relationship changed. Choose it again.');
  return match;
}
const existing = z.object({
  type: z.object({ id }),
  inwardIssue: z.object({ key: relationshipSchema.shape.key }).optional(),
  outwardIssue: z.object({ key: relationshipSchema.shape.key }).optional(),
});
async function linked(
  io: ActionTransport,
  source: string,
  target: string,
  relation: Relation,
  symmetric: boolean,
) {
  const fields = await issueFields(io, source, ['issuelinks']);
  return z
    .array(existing)
    .parse(fields.issuelinks)
    .some(
      (l) =>
        l.type.id === relation.id &&
        (((symmetric || relation.direction === 'outward') && l.outwardIssue?.key === target) ||
          ((symmetric || relation.direction === 'inward') && l.inwardIssue?.key === target)),
    );
}
export async function prepareLink(
  io: ActionTransport,
  source: string,
  target: string,
  relation: Relation,
) {
  if (source === target) throw Error('Choose a different issue.');
  const [t] = await Promise.all([resolveType(io, relation), issueFields(io, target, ['summary'])]);
  if (await linked(io, source, target, relation, t.inward === t.outward))
    throw Error('These issues already have this relationship.');
  // Jira returns the opposite endpoint as outwardIssue on the source issue.
  const [a, b] = relation.direction === 'outward' ? [source, target] : [target, source];
  const body = { type: { name: t.name }, inwardIssue: { key: a }, outwardIssue: { key: b } };
  const write = io.prepare({
    rest: 'issueLink',
    body,
    mcp: mcpInput.link(t.name, a, b),
    twg: ['link', 'workitem', '--id', a, '--target-id', b, '--link-type-id', t.id],
  });
  return async () => {
    await write();
    if (!(await readBack(() => linked(io, source, target, relation, t.inward === t.outward))))
      throw Error('Relationship not verified.');
    return { resultId: target };
  };
}
export async function creationMeta(
  io: ActionTransport,
  project: string,
  typeId?: string,
  standalone = false,
): Promise<ActionMeta> {
  const base = 'issue/createmeta/' + project + '/issuetypes';
  const data = await metadataRows(
    io,
    {
      rest: base + '?maxResults=100',
      mcp: mcpInput.types(project),
      twg: ['types', 'query', '--project-id', project],
    },
    ['issueTypes', 'issuetypes', 'values', 'types'],
  );
  const types = data.map((x) => {
    const t = z
      .object({
        id,
        name: z.string(),
        subtask: z.boolean().optional(),
        hierarchyLevel: z.number().optional(),
        isSubtask: z.boolean().optional(),
      })
      .parse(x);
    return { id: t.id, name: t.name, subtask: t.subtask ?? t.isSubtask ?? t.hierarchyLevel === -1 };
  });
  if (!typeId) return { types };
  const selected = types.find((t) => t.id === typeId);
  if (!selected) throw Error('Issue type unavailable in this project.');
  const raw = await metadataRows(
    io,
    {
      rest: base + '/' + typeId + '?maxResults=100',
      mcp: mcpInput.fields(project, typeId),
      twg: ['field', 'create-metadata', '--space', project, '--type', typeId],
    },
    ['fields', 'values', 'requiredFields'],
  );
  return { types, ...createFields(raw, io.mode, selected.subtask, standalone) };
}
export function plainDoc(text: string) {
  return {
    version: 1,
    type: 'doc',
    content: text
      .split('\n')
      .map((line) => ({ type: 'paragraph', content: line ? [{ type: 'text', text: line }] : [] })),
  };
}
export async function prepareCreation(
  io: ActionTransport,
  key: string,
  change: Creation,
  services: Services,
) {
  const { project, typeId, typeName, summary, description, parent, relation, values } = change;
  if (change.standalone) {
    if (key !== project || relation || parent) throw Error('Choose a project for this issue.');
    await requireCreateAccess(io, project);
  }
  const meta = await creationMeta(io, project, typeId, change.standalone);
  const kind = meta.types?.find((t) => t.id === typeId && t.name === typeName);
  if (!kind || kind.subtask !== !!parent || (!change.standalone && !!parent === !!relation))
    throw Error('Choose a valid parent or relationship.');
  if (parent && parent.split('-')[0] !== project)
    throw Error('The parent must be in the selected project.');
  if (!change.standalone) await issueFields(io, key, ['summary']);
  if (parent) {
    const p = await issueFields(io, parent, ['issuetype']);
    if (z.object({ subtask: z.boolean() }).parse(p.issuetype).subtask)
      throw Error('A subtask cannot be a parent.');
  }
  if (relation) {
    if (!io.available('createJiraIssueLink'))
      throw Error('Linking is unavailable on this connection.');
    await resolveType(io, relation);
  }
  if (change.standalone && description && !meta.descriptionAllowed)
    throw Error('Description is unavailable for this issue type.');
  const extra = await encodeCreateFields(io, change, meta.fields ?? [], services);
  const parentKey = parent || String(values.parent ?? '');
  if (values.parent) {
    const p = await issueFields(io, parentKey, ['issuetype']);
    if (z.object({ subtask: z.boolean() }).parse(p.issuetype).subtask)
      throw Error('A subtask cannot be a parent.');
  }
  const { parent: _, ...additionalFields } = extra;
  const fields = {
    project: { key: project },
    issuetype: { id: typeId },
    summary,
    ...(description ? { description: markdownToAdf(description) } : {}),
    ...(parent ? { parent: { key: parent } } : {}),
    ...extra,
  };
  const input = {
    projectKey: project,
    issueTypeName: typeName,
    summary,
    ...(description ? { description } : {}),
    ...(parentKey ? { parent: parentKey } : {}),
    ...(Object.keys(additionalFields).length ? { additionalFields } : {}),
  };
  const { priority, labels, assignee, ...custom } = additionalFields;
  const write = io.prepare({
    rest: 'issue',
    body: { fields },
    mcp: mcpInput.create(input),
    twg: [
      'create',
      '--space',
      project,
      '--type=' + typeName,
      '--summary=' + summary,
      ...(description ? ['--description=' + description, '--description-format', 'markdown'] : []),
      ...(parentKey ? ['--parent', parentKey] : []),
      ...(assignee ? ['--assignee=me'] : []),
      ...(priority ? ['--priority=' + values.priority] : []),
      ...(Array.isArray(labels) ? ['--labels=' + labels.join(',')] : []),
      ...(Object.keys(custom).length ? ['--fields-json', JSON.stringify(custom)] : []),
      '--yes',
    ],
  });
  return async () => {
    const result = record.parse(await write());
    const data = record.parse(result.data ?? result);
    const created = z
      .object({ key: relationshipSchema.shape.key })
      .parse(data.issue ?? data.workItem ?? data).key;
    if (!created.startsWith(project + '-') || created === key || created === parentKey)
      throw Error('Unexpected created issue.');
    if (relation) {
      try {
        await services.verify();
        const link = await prepareLink(io, key, created, relation);
        await link();
      } catch {
        return { resultId: created, linkUnverified: true };
      }
    }
    return { resultId: created };
  };
}
