import { useState, useEffect } from 'react';
import { Text, View } from 'react-native';
import { useRpc } from '@getpaseo/plugin/client';
import { useQuery } from '@tanstack/react-query';
import { searchIssues } from '../shared/issue-search';
import { projectKey, type Relation, type Change } from '../shared/issue-actions';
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
  mode: 'link' | 'create' | 'subtask';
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
export function RelatedAction({ ctx, mode, close, inspect }: Props) {
  const { theme, issueKey } = ctx,
    subtask = mode === 'subtask',
    create = mode !== 'link';
  const [project, setProject] = useState(issueKey.split('-')[0]),
    debounced = useDelayed(project);
  const [typeId, setType] = useState(''),
    [relationId, setRelation] = useState('');
  const [targetSummary, setTargetSummary] = useState('');
  const [summary, setSummary] = useState(''),
    [description, setDescription] = useState('');
  const [values, setValues] = useState<Record<string, string>>({}),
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
  const links = useInspect(ctx, { kind: 'link' }, !subtask);
  const choices = links.data?.meta.relations ?? [],
    relation =
      choices.find((r) => relationKey(r) === relationId) ??
      (choices.length === 1 ? choices[0] : undefined);
  const required = fields.data?.meta.fields ?? [];
  const submit = useSubmit(ctx, create ? 'create' : 'link');
  const queryError = [...(create ? [initial, fields] : []), ...(subtask ? [] : [links])].find(
    (q) => q.error || q.data?.meta.unavailable,
  );
  const ready =
    !queryError &&
    (subtask || !!relation) &&
    (!create
      ? !!target
      : !!selected &&
        valid &&
        !!fields.data?.meta.fields &&
        !!summary.trim() &&
        (!subtask ||
          (target.split('-')[0] === project && /^[A-Z][A-Z0-9_]*-[1-9]\d*$/.test(target))) &&
        required.every(
          (f) =>
            f.kind !== 'unsupported' &&
            (f.id === 'description' ? description : values[f.id])?.trim() &&
            (f.kind !== 'number' || Number.isFinite(Number(values[f.id]))),
        ));
  const action = !create ? 'Link issue' : subtask ? 'Create subtask' : 'Create related issue';
  function preview() {
    const scope = create ? fields.data?.scope : links.data?.scope;
    if (!scope || !ready) return;
    const items: [string, string][] = [];
    if (create) {
      items.push(['Project', project], ['Issue type', selected!.name], ['Summary', summary.trim()]);
      if (description) items.push(['Description', description]);
      for (const f of required)
        if (f.id !== 'description')
          items.push([f.name, f.options.find((o) => o.id === values[f.id])?.name ?? values[f.id]]);
    }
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
          summary,
          description,
          values,
          ...(subtask ? { parent: target } : { relation }),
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
            ? 'Review ' + (create ? (subtask ? 'subtask' : 'related issue') : 'relationship')
            : action
      }
      busy={submit.busy}
      close={close}
      footer={
        created ? (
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
              <Input
                theme={theme}
                label="Project key"
                value={project}
                max={64}
                update={(v) => {
                  setProject(v.toUpperCase().trim());
                  setType('');
                  setValues({});
                }}
              />
              {valid && types.length ? (
                <ResponsiveSelect
                  compact
                  theme={theme}
                  label="Issue type"
                  value={selected?.id ?? ''}
                  selectedLabel={selected?.name ?? 'Choose a type'}
                  options={types.map((t) => ({ label: t.name, value: t.id }))}
                  onValueChange={(v) => {
                    setType(v);
                    setValues({});
                  }}
                />
              ) : valid && initial.isSuccess && !queryError ? (
                <Note theme={theme}>
                  No available {subtask ? 'subtask' : 'issue'} types in {project}
                </Note>
              ) : null}
              <Input
                theme={theme}
                label="Summary"
                value={summary}
                update={setSummary}
                placeholder="What needs to be done?"
              />
              <Input
                theme={theme}
                label={
                  required.some((f) => f.id === 'description')
                    ? 'Description'
                    : 'Description (optional)'
                }
                multi
                value={description}
                update={setDescription}
              />
              {required
                .filter((f) => f.id !== 'description')
                .map((f) => {
                  const value = values[f.id] ?? '',
                    update = (v: string) => setValues((old) => ({ ...old, [f.id]: v }));
                  return f.kind === 'unsupported' ? (
                    <Note theme={theme} key={f.id}>
                      Create this in Jira to fill in {f.name}.
                    </Note>
                  ) : f.kind === 'option' ? (
                    <ResponsiveSelect
                      key={f.id}
                      theme={theme}
                      compact
                      label={f.name}
                      value={value}
                      selectedLabel={value ? undefined : 'Choose a value'}
                      options={f.options.map((o) => ({ value: o.id, label: o.name }))}
                      onValueChange={update}
                    />
                  ) : (
                    <Input
                      key={f.id}
                      theme={theme}
                      label={f.name}
                      value={value}
                      update={update}
                      placeholder={f.kind === 'number' ? 'Enter a number' : ''}
                      max={2048}
                    />
                  );
                })}
            </>
          ) : null}
          {subtask ? (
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
