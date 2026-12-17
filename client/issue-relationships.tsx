import { radii } from './radii';
import { IconAction } from './icon-action';
import { useState, useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSettings } from '@getpaseo/plugin/client';
import { connection } from '../shared/contracts';
import type { Relationships } from '../shared/relationships';
import { SectionHeading } from './section-heading';
import { type SettingsTheme } from './settings-ui';
import { openExternal } from './web';
export function RelationshipList({
  onInspect,
  value,
  theme,
}: {
  onInspect: (key: string) => void;
  value?: Relationships;
  theme: SettingsTheme;
}) {
  const [hover, setHover] = useState<string>();
  const [expanded, setExpanded] = useState(true);
  const { error, open } = useRelatedJiraLink();
  const c = theme.colors;
  return (
    <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: c.border, paddingTop: 14 }}>
      <SectionHeading
        theme={theme}
        title="Related issues and subtasks"
        icon="Link"
        expanded={expanded}
        onPress={() => setExpanded(!expanded)}
      />
      {expanded ? (
        <>
          {!value?.complete ? (
            <Text style={{ color: c.foregroundMuted }}>
              Some relationship details were not supplied by Jira. Open Jira for the complete list.
            </Text>
          ) : !value.items.length ? (
            <Text style={{ color: c.foregroundMuted }}>No linked issues or subtasks.</Text>
          ) : null}
          {value?.items.map((item) => (
            <View
              testID="related-issue-card"
              key={`${item.relationship}/${item.key}`}
              style={{
                paddingRight: 6,
                borderRadius: radii.card,
                backgroundColor: c.surface1,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Inspect related issue ${item.key} · ${item.summary}`}
                onHoverIn={() => setHover(item.key)}
                onHoverOut={() => setHover(undefined)}
                onPress={() => onInspect(item.key)}
                style={({ pressed }) => ({
                  flex: 1,
                  minWidth: 0,
                  gap: 6,
                  padding: 12,
                  borderRadius: radii.card,
                  backgroundColor: pressed || hover === item.key ? c.surface2 : 'transparent',
                })}
              >
                <View
                  style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}
                >
                  <Text style={{ color: c.accent, fontSize: 12, fontWeight: '400' }}>
                    {item.key}
                  </Text>
                  <Text style={{ color: c.foregroundMuted, fontSize: 12 }}>
                    {item.relationship}
                  </Text>
                  <View
                    style={{
                      paddingHorizontal: 6,
                      paddingVertical: 2,
                      borderRadius: radii.small,
                      backgroundColor: c.surface2,
                      maxWidth: '100%',
                    }}
                  >
                    <Text style={{ color: c.foregroundMuted, fontSize: 11 }}>
                      {item.status ?? 'Status unavailable'}
                    </Text>
                  </View>
                </View>
                <Text style={{ color: c.foreground, fontSize: 14, lineHeight: 20 }}>
                  {item.summary}
                </Text>
              </Pressable>
              <IconAction
                theme={theme}
                icon="ExternalLink"
                label={`Open ${item.key} in Jira`}
                onPress={() => void open(item.key)}
              />
            </View>
          ))}
          {error ? (
            <Text accessibilityRole="alert" style={{ color: c.statusDanger }}>
              {error}
            </Text>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

export function useRelatedJiraLink(current?: string) {
  const [error, setError] = useState('');
  const settings = useSettings(connection);
  useEffect(() => setError(''), [current]);

  async function open(key: string) {
    setError('');
    try {
      if (settings.status !== 'ready') throw Error();
      const site = new URL(settings.values.boardUrl);
      if (
        site.protocol !== 'https:' ||
        !site.hostname.endsWith('.atlassian.net') ||
        site.username ||
        site.password
      )
        throw Error();
      await openExternal(`${site.origin}/browse/${encodeURIComponent(key)}`);
    } catch {
      setError('Could not open related issue in Jira.');
    }
  }
  return { error, open };
}
