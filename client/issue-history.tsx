import { useState } from 'react';
import { Text, View } from 'react-native';
import { Icon } from '@getpaseo/plugin/client/ui';
import { useRpc } from '@getpaseo/plugin/client';
import { useInfiniteQuery } from '@tanstack/react-query';
import { listHistory, orderedHistory } from '../shared/issue-history';
import { type } from './design';
import { Action, type SettingsTheme } from './settings-ui';
import { SectionHeading } from './section-heading';
import { useOperations, operationId } from './operations';

export function IssueHistory({ theme, issueKey }: { theme: SettingsTheme; issueKey: string }) {
  const [expanded, setExpanded] = useState(false);
  const { revision, personalScope } = useOperations();
  const [instance] = useState(operationId);
  const read = useRpc(listHistory);
  const history = useInfiniteQuery({
    queryKey: ['jira-history', instance, personalScope, revision, issueKey],
    enabled: expanded,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => read({ key: issueKey, revision, cursor: pageParam }),
    getNextPageParam: (last, _pages, _cursor, cursors) =>
      last.next && !cursors.includes(last.next) ? last.next : undefined,
  });
  const c = theme.colors;
  const meta = { ...type.meta, color: c.foregroundMuted };
  const pages = history.data?.pages ?? [];
  const entries = pages.flatMap((p) => p.entries);
  const unique = new Map(entries.map((e) => [e.id, e]));
  const partial =
    entries.length !== unique.size ||
    pages.some((p) => p.partial) ||
    (!history.hasNextPage && !!pages.at(-1)?.next);
  return (
    <View
      testID={'history-' + issueKey}
      style={{ gap: 10, borderTopWidth: 1, borderColor: c.border, paddingTop: 12 }}
    >
      <View style={{ flexDirection: 'row' }}>
        <SectionHeading
          title="Jira history"
          icon="History"
          theme={theme}
          expanded={expanded}
          onPress={() => setExpanded(!expanded)}
        />
      </View>
      {expanded ? (
        <>
          {orderedHistory([...unique.values()]).map((e) => (
            <View
              key={e.id}
              style={{ gap: 6, paddingBottom: 10, borderBottomWidth: 1, borderColor: c.border }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: 4,
                }}
              >
                <Text style={{ ...meta, color: c.foreground, fontWeight: '600' }}>{e.actor}</Text>
                <Text style={meta}>{new Date(e.created).toLocaleString()}</Text>
              </View>
              {e.changes.length ? (
                e.changes.map((change, i) => (
                  <View key={i} style={{ gap: 3 }}>
                    <Text style={meta}>{change.field}</Text>
                    <View
                      style={{
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        gap: 7,
                        alignItems: 'center',
                      }}
                    >
                      <Text
                        selectable
                        style={{ ...type.body, color: c.foregroundMuted, flexShrink: 1 }}
                      >
                        {change.before}
                      </Text>
                      <Icon name="ArrowRight" size={14} color={c.accent} />
                      <Text selectable style={{ ...type.body, color: c.foreground, flexShrink: 1 }}>
                        {change.after}
                      </Text>
                    </View>
                  </View>
                ))
              ) : (
                <Text style={meta}>Field details unavailable</Text>
              )}
            </View>
          ))}
          {partial ? <Text style={meta}>Jira returned an incomplete history.</Text> : null}
          {history.isFetching ? (
            <Text style={meta}>Loading changes…</Text>
          ) : history.isError ? (
            <View style={{ alignItems: 'flex-start', gap: 4 }}>
              <Text accessibilityRole="alert" style={meta}>
                {history.error.message
                  .replace(/^Request failed: /, '')
                  .replace(/\s+requestType=.*/, '')}
              </Text>
              <Action
                theme={theme}
                label="Retry history"
                icon="RefreshCw"
                onPress={() => void (pages.length ? history.fetchNextPage() : history.refetch())}
              />
            </View>
          ) : history.hasNextPage ? (
            <Action
              theme={theme}
              label="Load more changes"
              onPress={() => void history.fetchNextPage()}
            />
          ) : !entries.length && !partial ? (
            <Text style={meta}>No changes recorded.</Text>
          ) : null}
        </>
      ) : null}
    </View>
  );
}
