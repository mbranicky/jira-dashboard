import { useState, useSyncExternalStore } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon } from '@getpaseo/plugin/client/ui';
import { organizationSchema, type Organization } from '../shared/board-organization';
import type { BacklogSort } from '../shared/backlog';
import { createDeviceStore } from '../shared/display-preferences';
import { localDraftStorage } from './web';
import { OverlayMenu } from './overlay-menu';
import { IconAction } from './icon-action';
import type { SettingsTheme } from './settings-ui';
import { radii } from './radii';

const store = createDeviceStore(
  localDraftStorage,
  organizationSchema,
  (scope) => 'jira-board-layout:v1:' + scope,
);
export function useOrganization(host: string, board: string, user?: string) {
  const scope = JSON.stringify([host, board, user]);
  const { values, durable } = useSyncExternalStore(store.subscribe, () => store.read(scope));
  const update = (patch: Partial<Organization>) => store.update(scope, { ...values, ...patch });
  return {
    ...values,
    scope,
    durable,
    update,
    toggle: (key: string) =>
      update({
        collapsed: values.collapsed.includes(key)
          ? values.collapsed.filter((k) => k !== key)
          : [...values.collapsed, key],
      }),
  };
}

const commonSortOptions = [
  ['jira', 'Jira order', 'List'],
  ['priority', 'Priority', 'ChevronsUp'],
  ['key', 'Issue key', 'Hash'],
] as const;
const backlogSortOptions = [
  ...commonSortOptions,
  ['assignee', 'Assignee', 'User'],
  ['updated', 'Recently updated', 'Clock'],
] as const;

function useMenuRows(theme: SettingsTheme, compact: boolean) {
  const [open, setOpen] = useState(false);
  const c = theme.colors;
  function row(
    label: string,
    icon: string,
    apply: () => void,
    selected?: boolean,
    disabled = false,
  ) {
    return (
      <Pressable
        key={label}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected, disabled }}
        aria-pressed={selected}
        disabled={disabled}
        onPress={() => {
          apply();
          setOpen(false);
        }}
        style={({ pressed, hovered }: any) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          minHeight: compact ? 44 : 36,
          paddingHorizontal: 8,
          borderRadius: radii.menuItem,
          backgroundColor: pressed || hovered ? c.surface2 : 'transparent',
          opacity: disabled ? 0.5 : 1,
        })}
      >
        <Icon name={icon} size={16} color={selected ? c.accent : c.foregroundMuted} />
        <Text style={{ flex: 1, fontSize: 13, color: c.foreground }}>{label}</Text>
        {selected ? <Icon name="Check" size={16} color={c.accent} /> : null}
      </Pressable>
    );
  }
  return { open, setOpen, row };
}

export function BacklogSortMenu({
  theme,
  compact,
  sort,
  onSort,
}: {
  theme: SettingsTheme;
  compact: boolean;
  sort: BacklogSort;
  onSort: (value: BacklogSort) => void;
}) {
  const { open, setOpen, row } = useMenuRows(theme, compact);
  const title = 'Sort backlog';
  return (
    <OverlayMenu
      title={title}
      theme={theme}
      open={open}
      onOpenChange={setOpen}
      align="end"
      preferredWidth={236}
      maxHeight="viewport"
      trigger={(toggle) => (
        <IconAction
          theme={theme}
          dense
          label={title}
          icon="ArrowDownWideNarrow"
          expanded={open}
          onPress={toggle}
        />
      )}
    >
      <View>
        {backlogSortOptions.map(([id, label, icon]) =>
          row(label, icon, () => onSort(id), sort === id),
        )}
      </View>
    </OverlayMenu>
  );
}

export function OrganizationMenu({
  theme,
  model,
  targets,
  compact,
}: {
  theme: SettingsTheme;
  model: ReturnType<typeof useOrganization>;
  targets: { empty: string[]; finished: string[] };
  compact: boolean;
}) {
  const { open, setOpen, row } = useMenuRows(theme, compact);
  const c = theme.colors;
  const { sort, collapsed, update } = model;
  const collapse = (label: string, icon: string, keys: string[]) =>
    row(
      label,
      icon,
      () => update({ collapsed: [...new Set([...collapsed, ...keys])] }),
      undefined,
      keys.every((k) => collapsed.includes(k)),
    );
  return (
    <OverlayMenu
      title="Board layout"
      theme={theme}
      open={open}
      onOpenChange={setOpen}
      align="end"
      preferredWidth={280}
      maxHeight="viewport"
      trigger={(toggle) => (
        <IconAction
          theme={theme}
          dense
          label="Board layout"
          tooltip="Sort issues and manage columns"
          icon={sort === 'jira' ? 'Columns3' : 'ArrowDownWideNarrow'}
          expanded={open}
          onPress={toggle}
        />
      )}
    >
      <View>
        <Text
          style={{ color: c.foregroundMuted, fontSize: 12, paddingHorizontal: 8, marginBottom: 4 }}
        >
          Sort within columns
        </Text>
        {(
          [...commonSortOptions, ['activity', 'Recent workspace activity', 'Activity']] as const
        ).map(([id, label, icon]) => row(label, icon, () => update({ sort: id }), sort === id))}
        <Text
          style={{
            fontSize: 12,
            color: c.foregroundMuted,
            paddingHorizontal: 8,
            marginVertical: 8,
          }}
        >
          Sorting is local. Dragging between columns still changes Jira status.
        </Text>
        <View style={{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: 8 }}>
          {collapse('Collapse empty columns', 'Minimize2', targets.empty)}
          {collapse('Collapse finished columns', 'CircleCheck', targets.finished)}
          {row(
            'Expand all columns',
            'Maximize2',
            () => update({ collapsed: [] }),
            undefined,
            !collapsed.length,
          )}
          {model.sizing
            ? row('Use default card sizing', 'RotateCcw', () => update({ sizing: undefined }))
            : null}
        </View>
      </View>
    </OverlayMenu>
  );
}
