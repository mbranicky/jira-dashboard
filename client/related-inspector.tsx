import { IssueHistory } from './issue-history';
import { IssuePin } from './personal-issues';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, SafeAreaView, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useRpc, useSettings } from '@getpaseo/plugin/client';
import type { z } from 'zod';
import { connection, readWorkspaceIssue } from '../shared/contracts';
import type { Relationships } from '../shared/relationships';
import { RelationshipList, useRelatedJiraLink } from './issue-relationships';
import { IssueFields } from './issue-fields';
import { JiraContent } from './jira-content';
import { IconAction } from './icon-action';
import { Action, type SettingsTheme } from './settings-ui';
import { FocusScope } from './focus-scope';
import { radii } from './radii';
import { type } from './design';
import { openExternal } from './web';

type Detail = NonNullable<z.output<typeof readWorkspaceIssue.output>>;
type Props = {
  trigger?: (inspect: (key: string) => void) => ReactNode;
  source: string;
  value?: Relationships;
  theme: SettingsTheme;
};

export function ReadOnlyIssue({
  detail,
  theme,
  open,
  children,
}: {
  detail: Detail;
  theme: SettingsTheme;
  open: () => void;
  children: ReactNode;
}) {
  const c = theme.colors;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ ...type.meta, flex: 1, color: c.foregroundMuted }}>
          {detail.issue.key} · {detail.issue.type} · {detail.issue.status}
        </Text>
        <IssuePin theme={theme} issueKey={detail.issue.key} />
      </View>
      <Text selectable style={{ ...type.section, color: c.foreground, fontWeight: '600' }}>
        {detail.issue.summary}
      </Text>
      <IssueFields issue={detail.issue} details={detail.details} theme={theme} site={detail.site} />
      <Text style={{ ...type.body, color: c.foreground, fontWeight: '600' }}>Description</Text>
      <JiraContent theme={theme} blocks={detail.details.richDescription ?? []} onOpenJira={open} />
      {children}
      <IssueHistory theme={theme} issueKey={detail.issue.key} />
    </View>
  );
}

export function IssueRelationships(props: Props) {
  const settings = useSettings(connection);
  const revision = settings.status === 'ready' ? settings.revision : undefined;
  return (
    <RelatedInspector
      key={JSON.stringify([props.source, revision])}
      {...props}
      revision={revision}
    />
  );
}

// Leave the source panel and its editors mounted. A single modal owns the entire trail.
function RelatedInspector({
  trigger,
  source,
  value,
  theme,
  revision,
}: Props & { revision?: string }) {
  const [trail, setTrail] = useState<string[]>([]);
  const { width, height } = useWindowDimensions();
  const compact = width < 760;
  const current = trail.at(-1);
  const { open, error } = useRelatedJiraLink(current);

  const c = theme.colors;
  function inspect(key: string) {
    setTrail((path) => {
      if (key === source) return [];
      const prior = path.indexOf(key);
      return prior < 0 ? [...path, key] : path.slice(0, prior + 1);
    });
  }
  const back = () => setTrail((path) => path.slice(0, -1));
  return (
    <>
      {trigger ? (
        trigger(inspect)
      ) : (
        <RelationshipList value={value} theme={theme} onInspect={inspect} />
      )}
      {current ? (
        <Modal visible transparent animationType="none" onRequestClose={back}>
          <FocusScope theme={theme}>
            <SafeAreaView
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: compact ? c.surface0 : 'rgba(0,0,0,0.5)',
              }}
            >
              <View
                accessibilityViewIsModal
                role="dialog"
                accessibilityLabel="Related issue"
                testID="related-inspector"
                style={{
                  width: compact ? '100%' : 640,
                  height: compact ? '100%' : Math.min(760, height - 48),
                  borderRadius: compact ? 0 : radii.overlay,
                  overflow: 'hidden',
                  backgroundColor: c.surface0,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    borderBottomWidth: 1,
                    borderColor: c.border,
                  }}
                >
                  <View style={{ flex: 1, alignItems: 'flex-start' }}>
                    <Action
                      theme={theme}
                      icon="ArrowLeft"
                      label={'Back to ' + (trail.at(-2) ?? source)}
                      onPress={back}
                    />
                  </View>
                  <Text style={{ ...type.meta, color: c.foregroundMuted }}>Read only</Text>
                  <IconAction
                    theme={theme}
                    icon="ExternalLink"
                    label={'Open ' + current + ' in Jira'}
                    onPress={() => void open(current)}
                  />
                  <IconAction
                    theme={theme}
                    icon="X"
                    label="Close related issue"
                    onPress={() => setTrail([])}
                  />
                </View>
                {error ? (
                  <Text accessibilityRole="alert" style={{ padding: 8, color: c.statusDanger }}>
                    {error}
                  </Text>
                ) : null}
                {trail.map((key, index) => (
                  <RelatedPage
                    key={key}
                    issueKey={key}
                    visible={index === trail.length - 1}
                    revision={revision}
                    theme={theme}
                    inspect={inspect}
                  />
                ))}
              </View>
            </SafeAreaView>
          </FocusScope>
        </Modal>
      ) : null}
    </>
  );
}

function RelatedPage({
  issueKey,
  visible,
  theme,
  revision,
  inspect,
}: {
  issueKey: string;
  visible: boolean;
  theme: SettingsTheme;
  revision?: string;
  inspect: (key: string) => void;
}) {
  const read = useRpc(readWorkspaceIssue);
  const [detail, setDetail] = useState<Detail>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const c = theme.colors;
  useEffect(() => {
    let active = true;
    if (revision === undefined) {
      setError('Connection settings unavailable.');
      return;
    }
    setError('');
    void read({ key: issueKey, revision })
      .then((data) => {
        if (!active) return;
        if (data?.issue.key === issueKey) setDetail(data);
        else setError('Issue not found or no longer accessible.');
      })
      .catch(() => {
        if (active) setError('Could not read this issue. Check your connection and issue access.');
      });
    return () => {
      active = false;
    };
  }, [issueKey, revision, read, attempt]);
  const open = () => {
    if (detail)
      void openExternal(detail.site + '/browse/' + issueKey).catch(() =>
        setError('Could not open Jira.'),
      );
  };
  return (
    <ScrollView
      testID={'related-page-' + issueKey}
      style={{ flex: 1, display: visible ? 'flex' : 'none' }}
      contentContainerStyle={{ padding: 16, gap: 12 }}
    >
      {error ? (
        <Text accessibilityRole="alert" style={{ ...type.body, color: c.statusDanger }}>
          {error}
        </Text>
      ) : null}
      {detail ? (
        <ReadOnlyIssue detail={detail} theme={theme} open={open}>
          <RelationshipList
            value={detail.details.relationships}
            theme={theme}
            onInspect={inspect}
          />
        </ReadOnlyIssue>
      ) : (
        <View style={{ gap: 8, alignItems: 'flex-start' }}>
          <Text style={{ ...type.body, color: c.foregroundMuted }}>
            {error ? issueKey : 'Loading ' + issueKey + '…'}
          </Text>
          {error ? (
            <Action
              theme={theme}
              label="Retry"
              icon="RefreshCw"
              onPress={() => setAttempt((n) => n + 1)}
            />
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}
