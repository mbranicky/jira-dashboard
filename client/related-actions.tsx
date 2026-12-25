import {
  CreationFields,
  CreateFieldEditor,
  FieldPair,
  ProjectPicker,
  sprintOptions,
} from './create-fields';
import type { Board } from '../shared/contracts';
import { useState, useEffect, type ReactNode } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { useRpc } from '@getpaseo/plugin/client';
import { useQuery } from '@tanstack/react-query';
import { searchIssues } from '../shared/issue-search';
import {
  validCreateValue,
  type CreateField,
  type CreateValues,
  projectKey,
  type Relation,
  type Change,
} from '../shared/issue-actions';
import { type OperationScope, operationMessage } from '../shared/operations';
import {
  type Context,
  Dialog,
  Input,
  Note,
  Summary,
  useInspect,
  useSubmit,
  errorText,
} from './action-controls';
import { Action } from './settings-ui';
import { ResponsiveSelect } from './responsive-select';
import { type } from './design';

type Props = {
  ctx: Context;
  mode: 'link' | 'create' | 'subtask' | 'standalone';
  suggestions?: string[];
  sprints?: Board['sprints'];
  afterCreate?: (key: string) => ReactNode;
  close: () => void;
  inspect: (key: string) => void;
};
function useDelayed(value: string) {
  const [delayed, set] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => set(value), 320);
    return () => clearTimeout(timer);
  }, [value]);
  return delayed;
}
function Target({
  ctx,
  selected,
  summary,
  select,
}: {
  ctx: Context;
  selected: string;
  summary: string;
  select: (key: string, summary: string) => void;
}) {
  const { theme, issueKey, revision } = ctx;
  const search = useRpc(searchIssues),
    [value, set] = useState(''),
    query = useDelayed(value.trim());
  const found = useQuery({
    queryKey: ['link-search', ctx.hostId, revision, query],
    enabled: query.length >= 2 && !selected,
    queryFn: () => search({ revision, query, project: '' }),
    retry: false,
    gcTime: 0,
  });
  const matches = found.data?.issues.filter((i) => i.key !== issueKey);
  if (selected)
    return (
      <View style={{ gap: 4 }}>
        <Summary theme={theme} items={[[selected, summary]]} />
        <Action theme={theme} dense flushLeft label="Change issue" onPress={() => select('', '')} />
      </View>
    );
  return (
    <View style={{ gap: 4 }}>
      <Input
        theme={theme}
        label="Find issue"
        value={value}
        update={set}
        placeholder="Issue key or summary"
        max={160}
      />
      {query.length >= 2 && query === value.trim() ? (
        found.error ? (
          <Note theme={theme} error>
            {errorText(found.error)}
          </Note>
        ) : found.isPending ? (
          <Note theme={theme}>Searching…</Note>
        ) : matches?.length ? (
          matches.map((i) => (
            <Action
              key={i.key}
              theme={theme}
              fullWidth
              label={i.key + ' · ' + i.summary}
              onPress={() => select(i.key, i.summary)}
            />
          ))
        ) : (
          <Note theme={theme}>No other issues found</Note>
        )
      ) : null}
    </View>
  );
}
const relationKey = (r: Relation) => r.id + '-' + r.direction;
export function RelatedAction({
  ctx: source,
  mode,
  close,
  inspect,
  suggestions = [],
  sprints = [],
  afterCreate,
}: Props) {
  const standalone = mode === 'standalone';
  const [project, setProject] = useState(standalone ? '' : source.issueKey.split('-')[0]),
    debounced = useDelayed(project);
  const ctx = standalone ? { ...source, issueKey: project } : source;
  const wide = useWindowDimensions().width >= 620;
  const [optional, setOptional] = useState(false),
    [assignee, setAssignee] = useState('');

  const { theme, issueKey } = ctx,
    subtask = mode === 'subtask',
    create = mode !== 'link';

  const [typeId, setType] = useState(''),
    [relationId, setRelation] = useState('');
  const [targetSummary, setTargetSummary] = useState('');
  const [summary, setSummary] = useState(''),
    [description, setDescription] = useState('');
  const [values, setValues] = useState<CreateValues>({}),
    [target, setTarget] = useState(subtask ? issueKey : '');
  const [review, setReview] = useState<{
    change: Change;
    scope: OperationScope;
    items: [string, string][];
  }>();
  const [created, setCreated] = useState<{ key: string; warning?: string }>();
  const valid = project === debounced && projectKey.safeParse(project).success;
  const initial = useInspect(ctx, { kind: 'create', project: debounced }, create && valid);
  const types = initial.data?.meta.types?.filter((t) => t.subtask === subtask) ?? [];
  const selected =
    types.find((t) => t.id === typeId) ?? (types.length === 1 ? types[0] : undefined);
  const fields = useInspect(
    ctx,
    { kind: 'create', project: debounced, typeId: selected?.id },
    create && valid && !!selected,
  );
  const links = useInspect(ctx, { kind: 'link' }, !subtask && !standalone);
  const choices = links.data?.meta.relations ?? [],
    relation =
      choices.find((r) => relationKey(r) === relationId) ??
      (choices.length === 1 ? choices[0] : undefined);
  const meta = valid && selected ? fields.data?.meta : undefined;
  const all = sprintOptions(meta?.fields ?? [], sprints);
  const required = all.filter((f) => f.required !== false);
  const extra = all
    .filter((f) => f.required === false && (f.kind !== 'sprint' || f.options.length))
    .sort(
      (a, b) =>
        Number(a.id.startsWith('custom') && a.kind !== 'sprint') -
        Number(b.id.startsWith('custom') && b.kind !== 'sprint'),
    );
  const showDescription = !standalone || meta?.descriptionAllowed !== false;
  const body = showDescription ? description.trim() : '';
  const [additional, setAdditional] = useState<string[]>([]);
  const custom = extra.filter((f) => f.id.startsWith('customfield_') && f.kind !== 'sprint');
  const more = extra.filter((f) => !custom.includes(f) || additional.includes(f.id));
  const hidden = custom.filter((f) => !additional.includes(f.id));
  const filled = extra.filter((f) => values[f.id]?.length);
  function resetFields() {
    setAdditional([]);
    setValues({});
    setAssignee('');
    setOptional(false);
  }
  function chooseProject(value: string) {
    const key = value.toUpperCase().trim();
    if (key === project) return;
    setProject(key);
    setType('');
    resetFields();
  }
  function editor(f: CreateField) {
    return (
      <CreateFieldEditor
        key={f.id}
        ctx={ctx}
        project={project}
        account={fields.data?.scope.accountId ?? ''}
        searchable={!!meta?.searchAssignees}
        assignee={assignee}
        setAssignee={setAssignee}
        field={f}
        value={values[f.id]}
        update={(v) =>
          setValues((old) => {
            const next = { ...old };
            if (v.length) next[f.id] = v;
            else delete next[f.id];
            return next;
          })
        }
      />
    );
  }
  const submit = useSubmit(ctx, create ? 'create' : 'link');
  const queryError = [
    ...(create ? [initial, fields] : []),
    ...(subtask || standalone ? [] : [links]),
  ].find((q) => q.error || q.data?.meta.unavailable);
  const ready =
    !queryError &&
    (subtask || standalone || !!relation) &&
    (!create
      ? !!target
      : !!selected &&
        valid &&
        !!fields.data?.meta.fields &&
        !!summary.trim() &&
        (!subtask ||
          (target.split('-')[0] === project && /^[A-Z][A-Z0-9_]*-[1-9]\d*$/.test(target))) &&
        all.every(
          (f) =>
            validCreateValue(f, f.id === 'description' ? body : values[f.id]) &&
            (f.kind !== 'sprint' ||
              (!values[f.id] && f.required === false) ||
              f.options.some((o) => o.id === values[f.id])),
        ) &&
        Object.keys(values).every((id) => all.some((f) => f.id === id)));
  const action = standalone
    ? 'Create issue'
    : !create
      ? 'Link issue'
      : subtask
        ? 'Create subtask'
        : 'Create related issue';
  function preview() {
    const scope = create ? fields.data?.scope : links.data?.scope;
    if (!scope || !ready) return;
    const items: [string, string][] = [];
    if (create) {
      items.push(['Project', project], ['Issue type', selected!.name], ['Summary', summary.trim()]);
      if (body) items.push(['Description', body]);
      for (const f of all) {
        const value = values[f.id];
        if (!value) continue;
        const name = (v: string) => f.options.find((o) => o.id === v)?.name ?? v;
        items.push([
          f.name,
          f.kind === 'assignee'
            ? assignee
            : Array.isArray(value)
              ? value.map(name).join(', ')
              : name(value),
        ]);
      }
    }
    if (!standalone)
      items.push(
        subtask
          ? ['Parent', target]
          : [
              'Relationship',
              issueKey + ' ' + relation!.label + ' ' + (create ? 'the new issue' : target),
            ],
      );
    if (!create) items.push([target, targetSummary]);
    const change: Change = create
      ? {
          kind: 'create',
          typeId: selected!.id,
          typeName: selected!.name,
          project,
          summary: summary.trim(),
          description: body,
          values,
          ...(standalone
            ? { standalone: true as const }
            : subtask
              ? { parent: target }
              : { relation }),
        }
      : { kind: 'link', target, relation: relation! };
    setReview({ change, scope, items });
  }
  function confirm() {
    if (!review) return;
    void submit.save(review.change, review.scope, (r) => {
      if (create && r.resultId)
        setCreated({
          key: r.resultId,
          warning: r.code === 'link-unverified' ? operationMessage(r) : undefined,
        });
      else close();
    });
  }
  return (
    <Dialog
      ctx={ctx}
      title={
        created
          ? 'Issue created'
          : review
            ? standalone
              ? 'Review issue'
              : 'Review ' + (create ? (subtask ? 'subtask' : 'related issue') : 'relationship')
            : action
      }
      busy={submit.busy}
      close={close}
      footer={
        created ? (
          <>
            {afterCreate?.(created.key)}
            <Action
              theme={theme}
              primary
              label={'Open ' + created.key}
              icon="ArrowUpRight"
              onPress={() => {
                close();
                inspect(created.key);
              }}
            />
          </>
        ) : (
          <>
            <Action
              theme={theme}
              label={review ? 'Back' : 'Cancel'}
              disabled={submit.busy}
              onPress={() => {
                if (review) {
                  setReview(undefined);
                  submit.reset();
                } else close();
              }}
            />
            <Action
              theme={theme}
              label={review ? action : 'Review'}
              primary
              busy={submit.busy}
              disabled={submit.blocked || (!review && !ready)}
              onPress={review ? confirm : preview}
            />
          </>
        )
      }
    >
      {created ? (
        <>
          <Text style={{ ...type.section, color: theme.colors.foreground }}>
            {created.key} · {summary.trim()}
          </Text>
          {created.warning ? <Note theme={theme}>{created.warning}</Note> : null}
        </>
      ) : review ? (
        <Summary theme={theme} items={review.items} />
      ) : (
        <>
          {create ? (
            <>
              <FieldPair>
                {standalone ? (
                  <ProjectPicker
                    ctx={ctx}
                    suggested={suggestions}
                    value={project}
                    update={chooseProject}
                  />
                ) : (
                  <View style={{ flexGrow: 1, flexBasis: wide ? 0 : 'auto' }}>
                    <Input
                      theme={theme}
                      label="Project key"
                      value={project}
                      max={64}
                      update={chooseProject}
                    />
                  </View>
                )}
                <View style={{ flexGrow: 1, flexBasis: wide ? 0 : 'auto', minWidth: 0 }}>
                  <ResponsiveSelect
                    form
                    theme={theme}
                    label="Issue type"
                    disabled={!valid || !types.length}
                    value={selected?.id ?? ''}
                    selectedLabel={
                      selected?.name ?? (valid && initial.isFetching ? 'Loading…' : 'Choose a type')
                    }
                    options={types.map((t) => ({ label: t.name, value: t.id }))}
                    onValueChange={(v) => {
                      if (v === selected?.id) return;
                      setType(v);
                      resetFields();
                    }}
                  />
                </View>
              </FieldPair>
              {valid && !types.length && initial.isSuccess && !queryError ? (
                <Note theme={theme}>
                  No available {subtask ? 'subtask' : 'issue'} types in {project}
                </Note>
              ) : null}
              <Input
                theme={theme}
                label="Summary"
                wrap={!wide}
                value={summary}
                update={(v) => setSummary(v.replace(/[\n\r]+/g, ' '))}
                placeholder="What needs to be done?"
              />
              {required.some((f) => f.id !== 'description') ? (
                <CreationFields
                  fields={required.filter((f) => f.id !== 'description')}
                  render={editor}
                />
              ) : null}
              {showDescription ? (
                <Input
                  theme={theme}
                  label={
                    required.some((f) => f.id === 'description')
                      ? 'Description'
                      : 'Description (optional)'
                  }
                  placeholder="Markdown supported"
                  multi
                  value={description}
                  update={setDescription}
                />
              ) : null}
              {standalone && meta?.searchAssignees === false ? (
                <Note theme={theme}>
                  TWG only reports custom requirements. If Jira requires a parent, choose More
                  fields and enter its key.
                </Note>
              ) : null}
              {extra.length ? (
                <View
                  style={{
                    borderTopWidth: 1,
                    borderColor: theme.colors.border,
                    paddingTop: 8,
                    gap: 8,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Action
                      theme={theme}
                      dense
                      flushLeft
                      icon={optional ? 'ChevronDown' : 'ChevronRight'}
                      label="More fields"
                      onPress={() => setOptional((v) => !v)}
                    />
                    {!optional ? (
                      <Text
                        numberOfLines={1}
                        style={{
                          ...type.meta,
                          color: theme.colors.foregroundMuted,
                          flex: 1,
                          textAlign: 'right',
                        }}
                      >
                        {filled.length
                          ? filled.length + ' set'
                          : more
                              .slice(0, wide ? 3 : 2)
                              .map((f) => f.name)
                              .join(' · ')}
                      </Text>
                    ) : null}
                  </View>
                  {optional ? (
                    <>
                      {more.length ? <CreationFields fields={more} render={editor} /> : null}
                      {hidden.length ? (
                        <ResponsiveSelect
                          theme={theme}
                          form
                          label="Custom fields"
                          value=""
                          selectedLabel="Add a field"
                          options={hidden.map((f) => ({ value: f.id, label: f.name }))}
                          onValueChange={(v) => setAdditional((prev) => [...prev, v])}
                        />
                      ) : null}
                    </>
                  ) : null}
                </View>
              ) : null}
            </>
          ) : null}
          {standalone ? null : subtask ? (
            <>
              <Input
                theme={theme}
                label="Parent issue key"
                value={target}
                update={(v) => setTarget(v.trim().toUpperCase())}
              />
              {target.split('-')[0] !== project ? (
                <Note theme={theme}>Choose a parent in {project}</Note>
              ) : null}
            </>
          ) : (
            <>
              {choices.length ? (
                <ResponsiveSelect
                  compact
                  theme={theme}
                  label={issueKey + ' relationship'}
                  value={relation ? relationKey(relation) : ''}
                  selectedLabel={relation?.label ?? 'Choose a relationship'}
                  options={choices.map((r) => ({ value: relationKey(r), label: r.label }))}
                  onValueChange={setRelation}
                />
              ) : links.isSuccess && !queryError ? (
                <Note theme={theme}>No relationship types available</Note>
              ) : null}
              {!create ? (
                <Target
                  ctx={ctx}
                  selected={target}
                  summary={targetSummary}
                  select={(key, title) => {
                    setTarget(key);
                    setTargetSummary(title);
                  }}
                />
              ) : null}
            </>
          )}
          {queryError ? (
            <Note theme={theme} error>
              {queryError.data?.meta.unavailable ?? errorText(queryError.error)}
            </Note>
          ) : [fields, initial, links].some((q) => q.isFetching) ? (
            <Note theme={theme}>Loading Jira options…</Note>
          ) : null}
        </>
      )}
      {submit.error ? (
        <Note theme={theme} error>
          {submit.error}
        </Note>
      ) : null}
    </Dialog>
  );
}
