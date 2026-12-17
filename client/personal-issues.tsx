import { useEffect, useSyncExternalStore } from 'react';
import { Pressable, Text, View } from 'react-native';
import { createPersonalIssues } from '../shared/personal-issues';
import { useOperations } from './operations';
import { localDraftStorage } from './web';
import { IconAction } from './icon-action';
import type { SettingsTheme } from './settings-ui';
import { type } from './design';
const store = createPersonalIssues(localDraftStorage);
export function usePersonalIssues() {
  const { personalScope: scope } = useOperations();
  const state = useSyncExternalStore(store.subscribe, () =>
    scope ? store.read(scope) : undefined,
  );
  if (!state || !scope) return;
  return {
    ...state.values,
    durable: state.durable,
    change: (action: Parameters<typeof store.change>[1], key = '') =>
      store.change(scope, action, key),
  };
}
export function IssuePin({
  issueKey,
  theme,
  visit = true,
}: {
  issueKey: string;
  theme: SettingsTheme;
  visit?: boolean;
}) {
  const { personalScope } = useOperations();
  const personal = usePersonalIssues();
  useEffect(() => {
    if (visit && personalScope) store.change(personalScope, 'visit', issueKey);
  }, [personalScope, issueKey, visit]);
  if (!personal) return null;
  const pinned = personal.pins.includes(issueKey);
  return (
    <IconAction
      dense
      theme={theme}
      label={(pinned ? 'Unpin ' : 'Pin ') + issueKey}
      icon={pinned ? 'PinOff' : 'Pin'}
      onPress={() => personal.change('pin', issueKey)}
    />
  );
}
export function PersonalIssues({
  theme,
  inspect,
  issues,
}: {
  theme: SettingsTheme;
  inspect: (key: string) => void;
  issues: { key: string; summary: string }[];
}) {
  const personal = usePersonalIssues();
  const c = theme.colors;
  const meta = { ...type.meta, color: c.foregroundMuted };
  if (!personal)
    return <Text style={meta}>Pins and recent issues need a verified Jira account.</Text>;
  return (
    <>
      {(['pins', 'recent'] as const).map((group) =>
        personal[group].length ? (
          <View key={group} style={{ borderTopWidth: 1, borderColor: c.border, paddingTop: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 32 }}>
              <Text style={{ ...meta, flex: 1, fontWeight: '600' }}>
                {group === 'pins' ? 'Pinned' : 'Recently opened'}
              </Text>
              {group === 'recent' ? (
                <IconAction
                  dense
                  icon="Trash2"
                  label="Clear recent history"
                  tooltip="Clear recent history. Keep pinned issues."
                  theme={theme}
                  onPress={() => personal.change('clear')}
                />
              ) : null}
            </View>
            {personal[group].map((key) => {
              const known = issues.find((i) => i.key === key);
              return (
                <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={'Inspect ' + key + ' from ' + group}
                    onPress={() => inspect(key)}
                    style={{ flex: 1, minHeight: 40, justifyContent: 'center' }}
                  >
                    <Text style={{ ...type.body, color: c.accent }}>{key}</Text>
                    <Text numberOfLines={1} style={meta}>
                      {known?.summary ?? 'Outside the current board selection'}
                    </Text>
                  </Pressable>
                  {group === 'pins' ? (
                    <IssuePin issueKey={key} theme={theme} visit={false} />
                  ) : (
                    <IconAction
                      dense
                      theme={theme}
                      label={'Remove ' + key + ' from recent'}
                      icon="X"
                      onPress={() => personal.change('remove', key)}
                    />
                  )}
                </View>
              );
            })}
          </View>
        ) : null,
      )}
      {!personal.durable ? (
        <Text style={meta}>Pins and recent issues are available for this session only.</Text>
      ) : null}
    </>
  );
}
