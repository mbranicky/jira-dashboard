import { useEffect, useState, useSyncExternalStore } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useRpc, type PluginScreenProps } from '@getpaseo/plugin/client';
import { Icon } from '@getpaseo/plugin/client/ui';
import {
  backlogOrder,
  readBacklog,
  type BacklogIssue,
  type BacklogQuery,
  type BacklogSort,
} from '../shared/backlog';
import { createDeviceStore } from '../shared/display-preferences';
import { readWorkspaceIssue } from '../shared/contracts';
import { emptyFilters } from '../shared/board-filters';
import { DetailsShell } from './issue-details';
import { IssueNavigation } from './issue-navigation';
import { IssueRelationships, ReadOnlyIssue } from './related-inspector';
import { Plan } from './issue-actions';
import { Action } from './settings-ui';
import { OperationFeedback } from './operations';
import { IconAction } from './icon-action';
import { priorityStyle } from './priority-badge';
import { errorText } from './action-controls';
import { useAppActive } from './refresh';
import { localDraftStorage, openExternal } from './web';

type Theme = PluginScreenProps['theme'];
type PageStart = { cursor?: string | number; start: number };
const first: PageStart = { start: 0 };
const orderStore = createDeviceStore(
  localDraftStorage,
  backlogOrder,
  (scope) => 'jira-backlog-order:v1:' + scope,
);
export function useBacklog(hostId: string, revision: string, enabled: boolean, scope: string) {
  const {
    values: { sort },
  } = useSyncExternalStore(orderStore.subscribe, () => orderStore.read(scope));
  const active = useAppActive(),
    rpc = useRpc(readBacklog);
  const [criteria, setCriteria] = useState({
    revision,
    search: '',
    mine: false,
    filters: emptyFilters(),
  });
  const input =
    criteria.revision === revision
      ? criteria
      : { revision, search: '', mine: false, filters: emptyFilters() };
  const [term, setTerm] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setTerm(input.search.trim()), 250);
    return () => clearTimeout(t);
  }, [input.search]);
  const waiting = term !== input.search.trim();
  const query: BacklogQuery = { sort, search: term, mine: input.mine, filters: input.filters };
  const id = JSON.stringify([hostId, revision, query]);
  const [history, setHistory] = useState<{ id: string; pages: PageStart[] }>({
    id,
    pages: [first],
  });
  const pages = history.id === id ? history.pages : [first];
  const page = pages.at(-1)!;
  const pageKey = JSON.stringify([id, page.cursor]);
  const [selected, setSelected] = useState<{ page: string; key: string }>();
  const result = useQuery({
    queryKey: ['jira-backlog', hostId, revision, query, page.cursor],
    queryFn: () => rpc({ revision, query, cursor: page.cursor }),
    enabled: enabled && active && !waiting,
    retry: false,
    staleTime: 15000,
    refetchOnWindowFocus: false,
  });
  const data = result.data;
  const issues = data?.issues ?? [];
  const index = selected?.page === pageKey ? issues.findIndex((i) => i.key === selected.key) : -1;
  const next = data?.next;
  const repeated = next != null && pages.some((p) => p.cursor === next);
  function choose(key?: string) {
    setSelected(key ? { page: pageKey, key } : undefined);
  }
  function reset() {
    setHistory({ id, pages: [first] });
    choose();
  }
  function update(values: Partial<Omit<typeof input, 'revision'>>) {
    setCriteria((old) => ({ ...(old.revision === revision ? old : input), ...values }));
    reset();
  }
  function step(forward: boolean) {
    if (forward && (next == null || repeated)) return;
    setHistory({
      id,
      pages: forward
        ? [...pages, { cursor: next!, start: page.start + issues.length }]
        : pages.slice(0, -1),
    });
    choose();
  }
  const end = page.start + issues.length;
  return {
    issues,
    index,
    current: issues[index],
    choose,
    reset,
    update,
    sort,
    setSort(value: BacklogSort) {
      if (value === sort) return;
      reset();
      orderStore.update(scope, { sort: value });
    },
    input,
    pageKey,
    result,
    error: repeated
      ? 'Jira returned a repeated backlog page. Refresh and try again.'
      : result.error
        ? errorText(result.error)
        : '',
    busy: waiting || result.isFetching,
    previous: pages.length > 1,
    more: next != null && !repeated,
    step,
    count: data
      ? issues.length
        ? page.start +
          1 +
          '–' +
          end +
          (data.total !== undefined ? ' of ' + data.total : next == null ? ' of ' + end : '')
        : '0'
      : '…',
  };
}
type Model = ReturnType<typeof useBacklog>;

const sortLabels = {
  jira: ['Jira rank', 'Highest first'],
  key: ['Issue key', 'Ascending'],
  priority: ['Priority', 'Highest first'],
  assignee: ['Assignee', 'Ascending'],
  updated: ['Updated', 'Newest first'],
} as const;
const updatedDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' });

export function BacklogList({
  model,
  theme,
  select,
}: {
  model: Model;
  theme: Theme;
  select: (key: string) => void;
}) {
  const c = theme.colors;
  const [width, setWidth] = useState(0);
  const recent = model.sort === 'updated';
  const narrow = width < (recent ? 810 : 690),
    wide = width >= 900;
  const meta = { color: c.foregroundMuted, fontSize: 12, lineHeight: 16 };
  const assigneeWidth = wide ? 160 : 120;
  const head = { ...meta, fontWeight: '500' as const };
  function heading(field: BacklogSort, size: number) {
    const active = model.sort === field;
    return (
      <View
        style={{
          width: size,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          marginLeft: field === 'assignee' ? 8 : 0,
        }}
      >
        <Text style={{ ...head, color: active ? c.foreground : c.foregroundMuted }}>
          {sortLabels[field][0]}
        </Text>
        {active && field !== 'jira' ? (
          <Icon
            name={field === 'priority' || field === 'updated' ? 'ArrowDown' : 'ArrowUp'}
            size={12}
            color={c.accent}
          />
        ) : null}
      </View>
    );
  }
  const row = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 12,
    gap: 12,
  };
  return (
    <View
      testID="backlog-list"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ flex: 1, minHeight: 0 }}
    >
      <View style={{ ...row, minHeight: 36, borderBottomWidth: 1, borderColor: c.border }}>
        {!narrow ? (
          <>
            {heading(model.sort === 'jira' ? 'jira' : 'key', 128)}
            <Text style={{ ...head, flex: 1 }}>Summary</Text>
            {recent ? (
              heading('updated', 134)
            ) : wide ? (
              <Text style={{ ...head, width: 134 }}>Status</Text>
            ) : null}
            {heading('priority', 86)}
            <Text style={{ ...head, width: 48, textAlign: 'right' }}>Points</Text>
            {heading('assignee', assigneeWidth)}
          </>
        ) : (
          <>
            <Text style={head}>{sortLabels[model.sort][0]}</Text>
            <Text style={{ ...meta, marginLeft: 'auto' }}>{sortLabels[model.sort][1]}</Text>
          </>
        )}
      </View>
      <ScrollView key={model.pageKey} style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
        {model.issues.map((i) => (
          <BacklogRow
            key={i.key}
            issue={i}
            theme={theme}
            selected={model.current?.key === i.key}
            narrow={narrow}
            wide={wide}
            recent={recent}
            onPress={() => select(i.key)}
          />
        ))}
        {!model.issues.length ? (
          <View style={{ padding: 24, alignItems: 'center', gap: 8 }}>
            <Text
              accessibilityLiveRegion="polite"
              style={{ ...meta, color: model.error ? c.statusDanger : c.foreground }}
            >
              {model.busy
                ? 'Loading backlog…'
                : model.error ||
                  (model.previous
                    ? 'End of backlog'
                    : model.input.mine ||
                        model.input.search ||
                        Object.values(model.input.filters).some((v) => v.length)
                      ? 'No matching backlog issues'
                      : 'The backlog is empty')}
            </Text>
            {model.error && !model.busy ? (
              <Action theme={theme} label="Retry" onPress={() => void model.result.refetch()} />
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      {model.error && model.issues.length ? (
        <Text accessibilityRole="alert" style={{ ...meta, color: c.statusDanger, padding: 8 }}>
          {model.error}
        </Text>
      ) : null}
      {model.more || model.previous ? (
        <View
          style={{
            ...row,
            borderTopWidth: 1,
            borderColor: c.border,
            justifyContent: 'flex-end',
            gap: 4,
          }}
        >
          <Text style={{ ...meta, fontVariant: ['tabular-nums'], marginRight: 8 }}>
            {model.count}
          </Text>
          <IconAction
            theme={theme}
            icon="ChevronLeft"
            label="Previous backlog page"
            disabled={!model.previous || model.busy}
            onPress={() => model.step(false)}
          />
          <IconAction
            theme={theme}
            icon="ChevronRight"
            label="Next backlog page"
            disabled={!model.more || model.busy}
            onPress={() => model.step(true)}
          />
        </View>
      ) : null}
    </View>
  );
}

function BacklogRow({
  issue: i,
  theme,
  selected,
  narrow,
  wide,
  recent,
  onPress,
}: {
  issue: BacklogIssue;
  theme: Theme;
  selected: boolean;
  narrow: boolean;
  wide: boolean;
  recent: boolean;
  onPress: () => void;
}) {
  const c = theme.colors;
  const [hover, setHover] = useState(false);
  const timestamp = i.updated ? Date.parse(i.updated) : NaN;
  const detail = recent
    ? Number.isFinite(timestamp)
      ? updatedDate.format(timestamp)
      : '—'
    : i.status;
  const kind = i.type.toLowerCase(),
    priority = priorityStyle(i.priority ?? '');
  const meta = { color: c.foregroundMuted, fontSize: 12, lineHeight: 16 };
  const title = (
    <Text
      numberOfLines={narrow ? 2 : 1}
      style={{ fontSize: 13, lineHeight: 18, color: c.foreground, ...(narrow ? {} : { flex: 1 }) }}
    >
      {i.summary}
    </Text>
  );
  const identity = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, width: 128 }}>
      <Icon
        name={
          kind === 'bug'
            ? 'Bug'
            : kind === 'story'
              ? 'Bookmark'
              : kind === 'task'
                ? 'SquareCheck'
                : 'CircleDot'
        }
        size={14}
        color={kind === 'bug' ? c.statusDanger : kind === 'story' ? c.statusSuccess : c.accent}
      />
      <Text
        numberOfLines={1}
        style={{ ...meta, flexShrink: 1, color: selected ? c.accent : c.foregroundMuted }}
      >
        {i.key}
      </Text>
    </View>
  );
  const level = (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, width: narrow ? undefined : 86 }}
    >
      <Icon name={priority.icon} size={13} color={priority.color} />
      <Text numberOfLines={1} style={{ ...meta, flexShrink: 1 }}>
        {i.priority ?? '—'}
      </Text>
    </View>
  );
  return (
    <View testID={'issue-card-' + i.key} style={{ borderBottomWidth: 1, borderColor: c.border }}>
      <Pressable
        testID="keyboard-issue-title"
        accessibilityRole="button"
        aria-expanded={selected}
        accessibilityLabel={
          'Open details for ' +
          i.key +
          ': ' +
          i.summary +
          ', ' +
          i.type +
          ', ' +
          (i.assignee ?? 'Unassigned')
        }
        onHoverIn={() => setHover(true)}
        onHoverOut={() => setHover(false)}
        onPress={onPress}
        style={{
          minHeight: 40,
          justifyContent: 'center',
          paddingLeft: 10,
          paddingRight: 12,
          paddingVertical: narrow ? 8 : 6,
          gap: 4,
          borderLeftWidth: 2,
          borderLeftColor: selected ? c.accent : 'transparent',
          backgroundColor: selected ? c.surface2 : hover ? c.surface1 : 'transparent',
        }}
      >
        {narrow ? (
          <>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              {identity}
              <Text numberOfLines={1} style={{ ...meta, flex: 1, textAlign: 'right' }}>
                {detail}
              </Text>
            </View>
            {title}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              {level}
              {i.points != null ? <Text style={meta}>{i.points} pts</Text> : null}
              <Text numberOfLines={1} style={{ ...meta, flex: 1, textAlign: 'right' }}>
                {i.assignee ?? 'Unassigned'}
              </Text>
            </View>
          </>
        ) : (
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            {identity}
            {title}
            {wide || recent ? (
              <Text style={{ ...meta, width: 134 }} numberOfLines={1}>
                {detail}
              </Text>
            ) : null}
            {level}
            <Text style={{ ...meta, width: 48, fontVariant: ['tabular-nums'], textAlign: 'right' }}>
              {i.points ?? '—'}
            </Text>
            <Text
              numberOfLines={1}
              style={{
                ...meta,
                width: wide ? 160 : 120,
                marginLeft: 8,
                color: i.assignee ? c.foreground : c.foregroundMuted,
              }}
            >
              {i.assignee ?? 'Unassigned'}
            </Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

export function BacklogDetails({
  model,
  hostId,
  revision,
  theme,
  readOnly,
  select,
  ...shell
}: {
  model: Model;
  hostId: string;
  revision: string;
  theme: Theme;
  readOnly: boolean;
  select: (key: string) => void;
} & Omit<Parameters<typeof DetailsShell>[0], 'theme' | 'children' | 'issueKey'>) {
  const issue = model.current;
  const rpc = useRpc(readWorkspaceIssue);
  const [moving, setMoving] = useState(false),
    [linkError, setLinkError] = useState(false);
  const detail = useQuery({
    enabled: !!issue,
    queryKey: ['jira-workspace-issue', hostId, revision, issue?.key, 'backlog'],
    queryFn: () => rpc({ key: issue!.key, revision }),
    retry: false,
    staleTime: 15000,
  });
  if (!issue) return null;
  const data = detail.data?.issue.key === issue.key ? detail.data : null;
  const index = model.index;
  const ctx = { issueKey: issue.key, theme, hostId, revision };
  return (
    <DetailsShell theme={theme} issueKey={issue.key} {...shell}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <IssueNavigation
          theme={theme}
          position={index + 1}
          total={model.issues.length}
          onPrevious={index > 0 ? () => select(model.issues[index - 1].key) : undefined}
          onNext={
            index + 1 < model.issues.length ? () => select(model.issues[index + 1].key) : undefined
          }
        />
        {!readOnly ? (
          <Action
            theme={theme}
            label="Move to sprint"
            icon="CalendarDays"
            disabled={!data || model.busy || !!model.error}
            onPress={() => setMoving(true)}
          />
        ) : null}
      </View>
      <OperationFeedback issueKey={issue.key} theme={theme} />
      {data ? (
        <ReadOnlyIssue
          detail={data}
          theme={theme}
          open={() =>
            void openExternal(data.site + '/browse/' + issue.key).catch(() => setLinkError(true))
          }
        >
          <IssueRelationships theme={theme} source={issue.key} value={data.details.relationships} />
        </ReadOnlyIssue>
      ) : (
        <Text style={{ color: theme.colors.foregroundMuted, fontSize: 13 }}>
          {detail.isPending ? 'Loading issue details…' : 'Issue unavailable. Refresh the backlog.'}
        </Text>
      )}
      {linkError ? (
        <Text style={{ color: theme.colors.statusDanger }}>Could not open Jira.</Text>
      ) : null}
      {moving ? <Plan ctx={ctx} current={null} close={() => setMoving(false)} /> : null}
    </DetailsShell>
  );
}
