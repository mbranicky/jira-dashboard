import { PersonalIssues } from './personal-issues';
import { useState, useEffect } from 'react';
import { useRpc } from '@getpaseo/plugin/client';
import { Icon } from '@getpaseo/plugin/client/ui';
import { Pressable, Text, TextInput, View } from 'react-native';
import { readWorkspaceIssue } from '../shared/contracts';
import { searchIssues, type SearchPage } from '../shared/issue-search';
import { type, fieldStyle, useControlHeight } from './design';
import { Action, type SettingsTheme } from './settings-ui';
import { IconAction } from './icon-action';
import { IssueRelationships, ReadOnlyIssue } from './related-inspector';
import { OverlayMenu } from './overlay-menu';
import { openExternal } from './web';

type Props = { issues: { key: string; summary: string }[]; theme: SettingsTheme; revision: string };
export function JiraSearch(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <OverlayMenu
      title="Search Jira"
      align="end"
      preferredWidth={520}
      maxHeight="viewport"
      open={open}
      onOpenChange={setOpen}
      theme={props.theme}
      trigger={(toggle) => (
        <IconAction
          theme={props.theme}
          icon="SearchCode"
          label="Search Jira"
          expanded={open}
          onPress={toggle}
        />
      )}
    >
      <SearchPanel {...props} />
    </OverlayMenu>
  );
}

export function SearchPanel({
  theme,
  revision,
  issues,
  initialKey,
  initialQuery,
}: Props & { initialKey?: string; initialQuery?: string }) {
  const c = theme.colors,
    height = useControlHeight();
  const meta = { ...type.meta, color: c.foregroundMuted };
  const search = useRpc(searchIssues),
    read = useRpc(readWorkspaceIssue);
  const [query, setQuery] = useState(initialQuery ?? ''),
    [project, setProject] = useState('');
  const [page, setPage] = useState<SearchPage>(),
    [history, setHistory] = useState<string[]>([]);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [selected, setSelected] = useState<string>(),
    [detail, setDetail] = useState<Awaited<ReturnType<typeof read>>>();
  function reset() {
    setPage(undefined);
    setHistory([]);
    setError('');
  }
  async function run(path: string[] = []) {
    if (busy || !query.trim()) return;
    setBusy(true);
    setError('');
    try {
      const result = await search({ query, project, revision, cursor: path.at(-1) });
      if (result.next && path.includes(result.next))
        throw Error('Jira repeated a page. Narrow your search.');
      setPage(result);
      setHistory(path);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message.replace(/^Request failed: /, '').replace(/\s+requestType=.*$/, '')
          : 'Could not search Jira. Try again.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function inspect(key: string) {
    setSelected(key);
    setBusy(true);
    setError('');
    try {
      const data = await read({ key, revision });
      if (data?.issue.key === key) setDetail(data);
      else setError('Issue not found or no longer accessible.');
    } catch {
      setError('Could not read this issue. Check your connection and issue access.');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (initialKey) void inspect(initialKey);
  }, [initialKey]);
  const notice = error ? (
    <Text accessibilityRole="alert" style={{ ...type.body, color: c.statusDanger }}>
      {error}
    </Text>
  ) : null;
  if (selected) {
    const open = () =>
      void openExternal(detail!.site + '/browse/' + selected).catch(() =>
        setError('Could not open Jira.'),
      );
    return (
      <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Action
            dense
            flushLeft
            theme={theme}
            icon="ArrowLeft"
            label="Back to results"
            disabled={busy}
            onPress={() => {
              setSelected(undefined);
              setDetail(undefined);
              setError('');
            }}
          />
          <Text style={{ ...meta, flex: 1, textAlign: 'right' }}>Read only</Text>
          {detail ? (
            <IconAction
              theme={theme}
              icon="ExternalLink"
              label={'Open ' + selected + ' in Jira'}
              onPress={open}
            />
          ) : null}
        </View>
        {notice}
        {!issues.some((i) => i.key === selected) ? (
          <Text style={meta}>Outside the current board selection</Text>
        ) : null}
        {detail ? (
          <ReadOnlyIssue detail={detail} theme={theme} open={open}>
            <IssueRelationships
              source={selected}
              value={detail.details.relationships}
              theme={theme}
            />
          </ReadOnlyIssue>
        ) : busy ? (
          <Text style={meta}>Loading {selected}…</Text>
        ) : null}
      </>
    );
  }
  return (
    <>
      <TextInput
        autoFocus
        accessibilityLabel="Jira issue key, URL or summary"
        autoCorrect={false}
        autoCapitalize="none"
        maxLength={160}
        editable={!busy}
        value={query}
        onChangeText={(value) => {
          reset();
          setQuery(value);
        }}
        onSubmitEditing={() => void run()}
        placeholder="Issue key, Jira URL or summary words"
        placeholderTextColor={c.foregroundMuted}
        style={fieldStyle(theme, height)}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <TextInput
          accessibilityLabel="Project key"
          autoCorrect={false}
          autoCapitalize="characters"
          maxLength={64}
          editable={!busy}
          value={project}
          onChangeText={(value) => {
            reset();
            setProject(value);
          }}
          onSubmitEditing={() => void run()}
          placeholder="Project key (optional)"
          placeholderTextColor={c.foregroundMuted}
          style={{ ...fieldStyle(theme, height), flex: 1, minWidth: 0 }}
        />
        <Action
          theme={theme}
          label="Search"
          primary
          busy={busy}
          disabled={!query.trim()}
          onPress={() => void run()}
        />
      </View>
      {notice}
      {!page && !error ? (
        <Text style={meta}>
          Search across Jira, including backlog and unassigned issues. Results open read only.
        </Text>
      ) : null}
      {!page && !query && !busy ? (
        <PersonalIssues theme={theme} inspect={inspect} issues={issues} />
      ) : null}
      {page ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ ...meta, flex: 1 }} accessibilityLiveRegion="polite">
              {page.issues.length
                ? 'Updated most recently · Page ' + (history.length + 1)
                : 'No matches you can access.'}
            </Text>
            {history.length || page.next ? (
              <>
                <IconAction
                  dense
                  theme={theme}
                  icon="ChevronLeft"
                  label="Previous results"
                  disabled={!history.length || busy}
                  onPress={() => void run(history.slice(0, -1))}
                />
                <IconAction
                  dense
                  theme={theme}
                  icon="ChevronRight"
                  label="Next results"
                  disabled={!page.next || busy}
                  onPress={() => void run([...history, page.next!])}
                />
              </>
            ) : null}
          </View>
          <View>
            {page.issues.map((issue) => (
              <Pressable
                key={issue.key}
                accessibilityRole="button"
                accessibilityLabel={'Inspect ' + issue.key + ' · ' + issue.summary}
                disabled={busy}
                onPress={() => void inspect(issue.key)}
                style={({ pressed }) => ({
                  borderTopWidth: 1,
                  borderColor: c.border,
                  backgroundColor: pressed ? c.surface2 : 'transparent',
                  paddingVertical: 9,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                })}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={meta}>
                    <Text style={{ color: c.accent, fontWeight: '600' }}>{issue.key}</Text> ·{' '}
                    {issue.status}
                  </Text>
                  <Text style={{ ...type.body, color: c.foreground }}>{issue.summary}</Text>
                </View>
                <Icon name="ChevronRight" size={16} color={c.foregroundMuted} />
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
    </>
  );
}
