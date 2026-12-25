import { useSettings, type PluginSurfaceProps } from '@getpaseo/plugin/client';
import { ScrollView, Text, View } from 'react-native';
import {
  notificationCategories,
  notificationSettings,
  type Category,
} from '../shared/notifications';
import { SettingsTransfer } from './settings-transfer';
import {
  Feedback,
  SectionTitle,
  settingsSectionStyle,
  SettingsRow,
  ThemedSwitch,
} from './settings-ui';
import { type } from './design';
import { radii } from './radii';

export function WorkspaceTools({
  theme,
  layout,
  inSettingsTab,
}: Pick<PluginSurfaceProps, 'layout' | 'theme'> & { inSettingsTab?: boolean }) {
  const settings = useSettings(notificationSettings),
    c = theme.colors;
  const content = (
    <View
      testID="workspace-tools"
      style={[settingsSectionStyle(layout.compact, inSettingsTab), { gap: 24 }]}
    >
      <View style={{ gap: 16 }}>
        <SectionTitle
          theme={theme}
          icon="Bell"
          title="Agent notifications"
          description="Choose which events from linked agents notify clients on this host."
        />
        <View
          testID="notification-settings"
          style={{ backgroundColor: c.surface1, borderRadius: radii.surface, padding: 16, gap: 8 }}
        >
          {settings.status === 'ready' ? (
            <>
              {(Object.keys(notificationCategories) as Category[]).map((key) => (
                <SettingsRow
                  key={key}
                  theme={theme}
                  label={notificationCategories[key]}
                  hint={
                    key === 'input'
                      ? 'An agent requests permission'
                      : key === 'failure'
                        ? 'A turn ends with an error'
                        : 'An agent finishes a turn'
                  }
                >
                  <ThemedSwitch
                    theme={theme}
                    accessibilityLabel={'Notify · ' + notificationCategories[key]}
                    value={settings.values[key]}
                    disabled={settings.saving}
                    onValueChange={(enabled) =>
                      void settings.save({ ...settings.values, [key]: enabled }, settings.revision)
                    }
                  />
                </SettingsRow>
              ))}
              <Text
                style={{
                  ...type.meta,
                  color: c.foregroundMuted,
                  borderTopWidth: 1,
                  borderColor: c.border,
                  paddingTop: 12,
                }}
              >
                Paseo opens the agent when you select a notification. If notifications are blocked,
                check the Attention inbox.
              </Text>
              {settings.saveError ? (
                <Feedback theme={theme} kind="error">
                  Could not save notification preferences. Try again.
                </Feedback>
              ) : null}
            </>
          ) : (
            <Feedback theme={theme}>
              {settings.status === 'loading'
                ? 'Loading preferences…'
                : 'Could not load notification preferences.'}
            </Feedback>
          )}
        </View>
      </View>
      <SettingsTransfer theme={theme} layout={layout} />
    </View>
  );
  return inSettingsTab ? <ScrollView style={{ flex: 1 }}>{content}</ScrollView> : content;
}
