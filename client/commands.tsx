import { captureBoardFocus } from './web';
import { useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Icon } from '@getpaseo/plugin/client/ui';
import { useSettings } from '@getpaseo/plugin/client';
import { connection, type Issue } from '../shared/contracts';
import { selectSavedBoard, canonicalBoardUrl } from '../shared/saved-boards';
import type { SavedView } from '../shared/board-filters';
import { type LayoutProps, useViewLayouts } from './view-layout';
import { fieldStyle, type, useControlHeight } from './design';
import { Action, type SettingsTheme } from './settings-ui';
import { OverlayMenu } from './overlay-menu';
import { IconAction } from './icon-action';
import { SearchPanel } from './jira-search';
import { usePersonalIssues } from './personal-issues';
import { radii } from './radii';

type Props = LayoutProps & {
  theme: SettingsTheme;
  compact: boolean;
  issues: Issue[];
  views: SavedView[];
  onView: (view: SavedView) => void;
  onBoard: () => void;
  onRefresh: () => void;
  onSettings: () => void;
  refreshDisabled: boolean;
  onIssue: (issue: Issue) => void;
};
export function Commands(props: Props) {
  const [open, setOpen] = useState(false);
  const restore = useRef<() => void>(() => {});
  return (
    <OverlayMenu
      title="Commands"
      theme={props.theme}
      open={open}
      onOpenChange={(value) => {
        if (value) restore.current = captureBoardFocus();
        setOpen(value);
        if (!value) restore.current();
      }}
      align="start"
      preferredWidth={490}
      maxHeight="viewport"
      trigger={(toggle) =>
        props.compact ? (
          <IconAction theme={props.theme} icon="Command" label="Commands" onPress={toggle} />
        ) : (
          <Action theme={props.theme} icon="Command" label="Commands" dense onPress={toggle} />
        )
      }
    >
      <CommandList {...props} close={() => setOpen(false)} />
    </OverlayMenu>
  );
}
function CommandList(props: Props & { close: () => void }) {
  const { theme, issues, views, close } = props;
  const c = theme.colors,
    height = useControlHeight();
  const layouts = useViewLayouts(props);
  const personal = usePersonalIssues();
  const settings = useSettings(connection);
  const [filter, setFilter] = useState(''),
    [error, setError] = useState('');
  const [search, setSearch] = useState<{ key?: string; query?: string }>();
  const [help, setHelp] = useState(false);
  const [hover, setHover] = useState('');
  const [busy, setBusy] = useState(false);
  const config = settings.status === 'ready' ? settings.values : undefined;
  let currentBoard = '';
  try {
    if (config?.savedBoards.length) currentBoard = canonicalBoardUrl(config.boardUrl);
  } catch {
    // Keep commands available while the connection needs setup.
  }
  const revision = settings.status === 'ready' ? settings.revision : '';
  async function switchBoard(url: string) {
    if (settings.status !== 'ready' || busy) return;
    setBusy(true);
    try {
      if (!(await settings.save(selectSavedBoard(settings.values, url), settings.revision)))
        throw Error();
      props.onBoard();
      close();
    } catch {
      setError('Could not switch boards. Check your settings and try again.');
    } finally {
      setBusy(false);
    }
  }
  const finish = (fn: () => void) => () => {
    close();
    fn();
  };
  type Row = { title: string; icon: string; run: () => void; disabled?: boolean; hint?: string };
  const commands: Row[] = [
    {
      title: 'Search Jira',
      icon: 'Search',
      run: () => setSearch({}),
      disabled: !props.layoutReady,
    },
    {
      title: 'Refresh board',
      icon: 'RefreshCw',
      run: finish(props.onRefresh),
      disabled: props.refreshDisabled,
    },
    { title: 'Open settings', icon: 'Settings2', run: finish(props.onSettings) },
    { title: 'Keyboard shortcuts', icon: 'Keyboard', run: () => setHelp(true) },
  ];
  const groups: [string, Row[]][] = [
    ['Actions', commands],
    [
      'Views',
      views.map((view) => ({
        title: view.name,
        icon: 'SlidersHorizontal',
        disabled: !layouts.ready,
        run: finish(() => {
          props.onView(view);
          const layout = layouts.get(view.id);
          if (layout) layouts.apply(layout);
        }),
      })),
    ],
    [
      'Boards',
      (config?.savedBoards ?? [])
        .filter((b) => currentBoard && new URL(b.url).origin === new URL(currentBoard).origin)
        .map((b) => ({
          title: b.name,
          icon: 'PanelsTopLeft',
          disabled:
            busy ||
            settings.status !== 'ready' ||
            settings.saving ||
            canonicalBoardUrl(b.url) === currentBoard,
          run: () => void switchBoard(b.url),
        })),
    ],
  ];
  const keys = new Set([
    ...(personal?.pins ?? []),
    ...(personal?.recent ?? []),
    ...issues.map((i) => i.key),
  ]);
  groups.push([
    'Issues',
    [...keys].map((key) => {
      const issue = issues.find((i) => i.key === key);
      return {
        title: key + (issue ? ' · ' + issue.summary : ''),
        icon: personal?.pins.includes(key) ? 'Pin' : 'FileText',
        hint: issue ? undefined : 'Read only',
        run: issue ? finish(() => props.onIssue(issue)) : () => setSearch({ key }),
      };
    }),
  ]);
  const term = filter.trim().toLowerCase();
  const matches = groups.map(([group, rows]) => ({
    group,
    rows: rows.filter((r) => (group + ' ' + r.title).toLowerCase().includes(term)),
  }));
  const first = matches.flatMap((m) => m.rows).find((r) => !r.disabled);
  if (help || search)
    return (
      <>
        <Action
          theme={theme}
          label="Back to commands"
          icon="ArrowLeft"
          onPress={() => {
            setSearch(undefined);
            setHelp(false);
          }}
        />
        {help ? (
          <>
            {[
              ['.', 'Open commands'],
              ['/', 'Filter the board'],
              ['J / K', 'Next or previous issue'],
              ['Enter', 'Open focused issue or run first match'],
              ['Shift + click', 'Select a range in bulk mode'],
              ['Esc', 'Close menu'],
            ].map(([key, title]) => (
              <View
                key={key}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 }}
              >
                <Text style={{ ...type.body, color: c.foregroundMuted, width: 90 }}>{key}</Text>
                <Text style={{ ...type.body, color: c.foreground, flex: 1 }}>{title}</Text>
              </View>
            ))}
          </>
        ) : (
          <SearchPanel
            theme={theme}
            issues={issues}
            revision={revision}
            initialKey={search?.key}
            initialQuery={search?.query}
          />
        )}
      </>
    );
  return (
    <>
      <TextInput
        autoFocus
        accessibilityLabel="Find a command"
        placeholder="Find an action, board, view or issue"
        placeholderTextColor={c.foregroundMuted}
        value={filter}
        onChangeText={setFilter}
        style={fieldStyle(theme, height)}
        autoCapitalize="none"
        autoCorrect={false}
        onSubmitEditing={() => first?.run()}
      />
      {error ? (
        <Text accessibilityRole="alert" style={{ color: c.statusDanger }}>
          {error}
        </Text>
      ) : null}
      {matches.map(({ group, rows }) =>
        rows.length ? (
          <View key={group}>
            <Text style={{ ...type.meta, fontWeight: '600', color: c.foregroundMuted, padding: 6 }}>
              {group}
            </Text>
            {rows.map((row) => (
              <Pressable
                key={row.title}
                accessibilityRole="button"
                accessibilityLabel={group + ' · ' + row.title}
                disabled={row.disabled}
                accessibilityState={{ disabled: !!row.disabled }}
                onPress={row.run}
                onHoverIn={() => setHover(row.title)}
                onHoverOut={() => setHover('')}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  minHeight: height,
                  gap: 10,
                  paddingHorizontal: 8,
                  borderRadius: radii.control,
                  opacity: row.disabled ? 0.5 : 1,
                  backgroundColor: pressed || hover === row.title ? c.surface2 : 'transparent',
                })}
              >
                <Icon name={row.icon} size={16} color={c.foregroundMuted} />
                <Text style={{ ...type.body, color: c.foreground, flex: 1 }} numberOfLines={1}>
                  {row.title}
                </Text>
                {row.hint ? (
                  <Text style={{ ...type.meta, color: c.foregroundMuted }}>{row.hint}</Text>
                ) : null}
              </Pressable>
            ))}
          </View>
        ) : null,
      )}
      {!matches.some((m) => m.rows.length) ? (
        <Action
          theme={theme}
          label="Search Jira"
          icon="Search"
          disabled={!props.layoutReady}
          onPress={() => setSearch({ query: filter })}
        />
      ) : null}
    </>
  );
}
