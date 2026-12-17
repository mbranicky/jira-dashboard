import { useSyncExternalStore } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon } from '@getpaseo/plugin/client/ui';
import {
  captureLayout,
  createViewLayoutStore,
  restoreLayout,
  type ViewLayout,
} from '../shared/view-layouts';
import type { DisplayPreferences } from '../shared/display-preferences';
import type { useOrganization } from './board-organization';
import { localDraftStorage } from './web';
import type { SettingsTheme } from './settings-ui';

const store = createViewLayoutStore(localDraftStorage);
export type LayoutProps = {
  organization: ReturnType<typeof useOrganization>;
  display: DisplayPreferences;
  columnKeys: string[];
  layoutReady: boolean;
};
export function useViewLayouts({ organization, display, columnKeys, layoutReady }: LayoutProps) {
  const { scope } = organization;
  const snapshot = useSyncExternalStore(store.subscribe, () => store.read(scope));
  const layouts = snapshot.values.layouts;
  return {
    ready: layoutReady,
    durable: snapshot.durable,
    current: captureLayout(organization, display, columnKeys),
    get: (id?: string) => (id ? layouts[id] : undefined),
    save(id: string, layout?: ViewLayout) {
      const next = { ...store.read(scope).values.layouts };
      if (layout) next[id] = layout;
      else delete next[id];
      store.update(scope, { layouts: next });
    },
    apply: (layout: ViewLayout) => organization.update(restoreLayout(layout, columnKeys)),
    reset: () => organization.update({ sort: 'jira', collapsed: [], sizing: undefined }),
  };
}
export function layoutSummary(layout: ViewLayout) {
  const sort = {
    jira: 'Jira order',
    priority: 'Priority',
    key: 'Issue key',
    activity: 'Recent activity',
  }[layout.sort];
  return [
    sort,
    layout.collapsed.length ? layout.collapsed.length + ' collapsed' : 'All expanded',
    layout.sizing.density,
    layout.sizing.columnWidth + ' px',
  ].join(' · ');
}
export function LayoutChoice({
  theme,
  layout,
  checked,
  onChange,
}: {
  theme: SettingsTheme;
  layout: ViewLayout;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  const c = theme.colors;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel="Include layout on this device"
      accessibilityState={{ checked }}
      aria-checked={checked}
      onPress={() => onChange(!checked)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}
    >
      <Icon
        name={checked ? 'SquareCheck' : 'Square'}
        size={16}
        color={checked ? c.accent : c.foregroundMuted}
      />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ fontSize: 13, color: c.foreground }}>Include layout on this device</Text>
        <Text style={{ fontSize: 12, color: c.foregroundMuted }}>
          {checked ? layoutSummary(layout) : 'Opening this view will keep your current layout.'}
        </Text>
      </View>
    </Pressable>
  );
}
