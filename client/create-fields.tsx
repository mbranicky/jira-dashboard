import { useEffect, useState, type ReactNode } from 'react';
import { View, TextInput, Text, useWindowDimensions } from 'react-native';
import { useRpc } from '@getpaseo/plugin/client';
import { useQuery } from '@tanstack/react-query';
import {
  createProjects,
  createAssignees,
  projectKey,
  validCreateValue,
  type CreateField,
  type CreateValues,
} from '../shared/issue-actions';
import type { Board } from '../shared/contracts';
import { type Context, Input, Note } from './action-controls';
import type { SettingsTheme } from './settings-ui';
import { ResponsiveSelect } from './responsive-select';
import { DueDateInput } from './due-date-input';
import { fieldStyle, type } from './design';

export function FieldPair({ children }: { children: ReactNode }) {
  const wide = useWindowDimensions().width >= 620;
  return <View style={{ flexDirection: wide ? 'row' : 'column', gap: 12 }}>{children}</View>;
}

function Filter({
  theme,
  value,
  update,
  label,
}: {
  theme: SettingsTheme;
  value: string;
  update: (v: string) => void;
  label: string;
}) {
  return (
    <View style={{ padding: 8 }}>
      <TextInput
        autoFocus
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={theme.colors.foregroundMuted}
        style={fieldStyle(theme)}
        autoCapitalize="none"
        value={value}
        onChangeText={update}
      />
    </View>
  );
}

export function ProjectPicker({
  ctx,
  suggested,
  value,
  update,
}: {
  ctx: Context;
  suggested: string[];
  value: string;
  update: (key: string) => void;
}) {
  const { theme, hostId, revision } = ctx;
  const get = useRpc(createProjects);
  const projects = useQuery({
    queryKey: ['create-projects', hostId, revision],
    queryFn: () => get({ revision }),
    retry: false,
    refetchOnWindowFocus: false,
    gcTime: 0,
  });
  const [query, setQuery] = useState('');
  const wide = useWindowDimensions().width >= 620;
  const keys = new Map((projects.data ?? []).map((p) => [p.key, p.name]));
  const typed = query.trim().toUpperCase();
  const matches = [...new Set([...suggested, ...keys.keys()])]
    .filter((k) => projectKey.safeParse(k).success)
    .map((k) => ({ value: k, label: keys.get(k) ? k + ' · ' + keys.get(k) : k }))
    .filter((o) => o.label.toUpperCase().includes(typed));
  if (projectKey.safeParse(typed).success && !matches.some((o) => o.value === typed))
    matches.push({ value: typed, label: 'Use project key ' + typed });
  return (
    <View
      style={{
        flexGrow: 1,
        flexBasis: wide ? 0 : 'auto',
        minWidth: 0,
        gap: 4,
      }}
    >
      <ResponsiveSelect
        form
        theme={theme}
        label="Project"
        value={value}
        selectedLabel={
          value ? (keys.get(value) ? value + ' · ' + keys.get(value) : value) : 'Choose project'
        }
        options={matches}
        onValueChange={update}
        onClose={() => setQuery('')}
        menuHeader={
          <View>
            <Filter
              label="Find project or enter key"
              theme={theme}
              value={query}
              update={setQuery}
            />
            {projects.isFetching || !matches.length ? (
              <Text
                style={{
                  ...type.meta,
                  paddingHorizontal: 8,
                  paddingBottom: 8,
                  color: theme.colors.foregroundMuted,
                }}
              >
                {projects.isFetching ? 'Loading projects…' : 'No matching projects'}
              </Text>
            ) : null}
          </View>
        }
      />
      {projects.isError ? (
        <Note theme={theme}>Project list unavailable. Enter a key in the picker.</Note>
      ) : null}
    </View>
  );
}

type Choice = { value: string; label: string };
function UserPicker({
  ctx,
  project,
  account,
  searchable,
  value,
  select,
  required,
}: {
  ctx: Context;
  project: string;
  account: string;
  searchable: boolean;
  value: Choice;
  select: (choice: Choice) => void;
  required: boolean;
}) {
  const { theme, hostId, revision } = ctx;
  const find = useRpc(createAssignees);
  const [search, setSearch] = useState(''),
    [query, setQuery] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const matches = useQuery({
    queryKey: ['create-assignee', hostId, revision, project, query],
    queryFn: () => find({ revision, project, query }),
    enabled: searchable && query.length >= 2 && query === search.trim(),
    retry: false,
    gcTime: 0,
  });
  const options = [
    ...(!required ? [{ value: '', label: 'Jira default' }] : []),
    { value: account, label: 'Assign to me' },
    ...(query === search.trim() ? (matches.data ?? []) : []).filter((o) => o.value !== account),
  ];
  return (
    <ResponsiveSelect
      form
      theme={theme}
      label="Assignee"
      value={value.value}
      selectedLabel={value.label || (required ? 'Choose a user' : 'Jira default')}
      options={options}
      onValueChange={(v) => select(options.find((o) => o.value === v)!)}
      onClose={() => setSearch('')}
      menuHeader={
        searchable ? (
          <View>
            <Filter label="Find assignable users" theme={theme} value={search} update={setSearch} />
            {matches.isFetching || matches.isError || matches.data?.length === 0 ? (
              <Text
                style={{ ...type.meta, paddingHorizontal: 8, color: theme.colors.foregroundMuted }}
              >
                {matches.isFetching
                  ? 'Searching…'
                  : matches.isError
                    ? 'Search unavailable'
                    : 'No matching users'}
              </Text>
            ) : null}
          </View>
        ) : undefined
      }
    />
  );
}

type EditorProps = {
  ctx: Context;
  field: CreateField;
  value: CreateValues[string] | undefined;
  update: (v: CreateValues[string]) => void;
  project: string;
  account: string;
  searchable: boolean;
  assignee: string;
  setAssignee: (label: string) => void;
};
export function CreateFieldEditor({
  ctx,
  field: f,
  value,
  update,
  project,
  account,
  searchable,
  assignee,
  setAssignee,
}: EditorProps) {
  const { theme } = ctx,
    label = f.name;
  const [query, setQuery] = useState('');
  const single = typeof value === 'string' ? value : '',
    selected = Array.isArray(value) ? value : [];
  const multi = f.kind === 'multi',
    required = f.required !== false;
  if (f.kind === 'unsupported' || (f.kind === 'sprint' && !f.options.length && required))
    return (
      <Note theme={theme} error>
        Create this in Jira to fill in {label}.
      </Note>
    );
  if (f.kind === 'assignee')
    return (
      <UserPicker
        ctx={ctx}
        project={project}
        account={account}
        required={required}
        searchable={searchable}
        value={{ value: single, label: assignee }}
        select={(c) => {
          setAssignee(c.label);
          update(c.value);
        }}
      />
    );
  if (multi || f.kind === 'option' || f.kind === 'sprint') {
    const placeholder =
      f.kind === 'sprint'
        ? 'No sprint'
        : required
          ? multi
            ? 'Choose one or more'
            : 'Choose a value'
          : 'Jira default';
    const options = f.options
      .filter((o) => o.name.toLowerCase().includes(query.toLowerCase()))
      .map((o) => ({ value: o.id, label: o.name }));
    if (!multi && !required) options.unshift({ value: '', label: placeholder });
    return (
      <ResponsiveSelect
        form
        theme={theme}
        label={label}
        value={single}
        checkedValues={multi ? selected : undefined}
        selectedLabel={
          multi
            ? f.options
                .filter((o) => selected.includes(o.id))
                .map((o) => o.name)
                .join(', ') || placeholder
            : single
              ? undefined
              : placeholder
        }
        options={options}
        onClose={() => setQuery('')}
        menuHeader={
          f.options.length > 8 ? (
            <Filter
              theme={theme}
              value={query}
              update={setQuery}
              label={'Find ' + label.toLowerCase()}
            />
          ) : undefined
        }
        onValueChange={(v) =>
          update(
            !multi
              ? v
              : selected.includes(v)
                ? selected.filter((id) => id !== v)
                : [...selected, v],
          )
        }
      />
    );
  }
  const parent = f.kind === 'parent',
    multiLine = f.kind === 'textarea';
  return (
    <View style={{ gap: 4 }}>
      {f.kind === 'date' ? (
        <DueDateInput
          theme={theme}
          label={label}
          value={single}
          onChange={update}
          disabled={false}
        />
      ) : (
        <Input
          theme={theme}
          label={label}
          value={single}
          multi={multiLine}
          update={(v) => update(parent ? v.trim().toUpperCase() : v)}
          placeholder={
            parent
              ? 'Parent issue key'
              : f.kind === 'labels'
                ? 'Separate labels with spaces'
                : multiLine
                  ? 'Markdown supported'
                  : f.kind === 'number'
                    ? 'Enter a number'
                    : f.id === 'priority'
                      ? 'Priority name or ID'
                      : ''
          }
        />
      )}
      {single && !validCreateValue(f, single) ? (
        <Note theme={theme} error>
          {parent ? 'Enter a key such as ' + project + '-123.' : 'Check ' + label + '.'}
        </Note>
      ) : null}
    </View>
  );
}

export function CreationFields({
  fields,
  render,
}: {
  fields: CreateField[];
  render: (f: CreateField) => ReactNode;
}) {
  const wide = useWindowDimensions().width >= 620;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      {fields.map((f) => (
        <View
          key={f.id}
          style={{
            flexGrow: 1,
            minWidth: 0,
            flexBasis: wide && f.kind !== 'textarea' && f.kind !== 'unsupported' ? '46%' : '100%',
          }}
        >
          {render(f)}
        </View>
      ))}
    </View>
  );
}
export function sprintOptions(fields: CreateField[], sprints: Board['sprints']) {
  return fields.map((f) =>
    f.kind !== 'sprint'
      ? f
      : {
          ...f,
          options: sprints
            .filter((s) => ['active', 'future'].includes(s.state))
            .map((s) => ({ id: String(s.id), name: s.name })),
        },
  );
}
