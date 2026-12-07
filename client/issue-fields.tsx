import { useState, type ReactNode } from 'react';
import { Icon } from '@getpaseo/plugin/client/ui';
import { openExternal } from './web';
import { Text, View } from 'react-native';
import type { z } from 'zod';
import type { Issue, issueDetailsSchema } from '../shared/contracts';
import type { SettingsTheme } from './settings-ui';

/** Identical field presentation in dashboard details and the workspace Jira tab. */
export function IssueFields({
  issue,
  site,
  details,
  theme,
}: {
  issue: Issue;
  site: string;
  details?: z.infer<typeof issueDetailsSchema>;
  theme: SettingsTheme;
}) {
  const c = theme.colors;
  const parent = issue.parent;
  const [failedUrl, setFailedUrl] = useState('');
  const parentUrl = parent ? `${site}/browse/${encodeURIComponent(parent.key)}` : '';
  const field = (label: string, value: ReactNode) => (
    <View key={label} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
      <Text style={{ color: c.foregroundMuted, fontSize: 12, width: '35%', maxWidth: 132 }}>
        {label}
      </Text>
      <Text
        selectable
        style={{ color: c.foreground, fontSize: 14, lineHeight: 20, flex: 1, minWidth: 0 }}
      >
        {value || 'None'}
      </Text>
    </View>
  );
  return (
    <View style={{ gap: 8 }}>
      {details &&
        field(
          'Story points',
          details.storyPoints === undefined
            ? 'Unavailable'
            : details.storyPoints === null
              ? 'Not estimated'
              : String(details.storyPoints),
        )}
      {field(
        'Parent',
        parent ? (
          <>
            <Text
              accessibilityRole="link"
              accessibilityLabel={`Open parent ${parent.key} in Jira`}
              onPress={() => {
                setFailedUrl('');
                void openExternal(parentUrl).catch(() => setFailedUrl(parentUrl));
              }}
            >
              {parent.key}
              {'\u00a0'}
              <Icon name="ExternalLink" size={11} color={c.foregroundMuted} />
            </Text>
            {` · ${parent.summary}`}
          </>
        ) : null,
      )}
      {parentUrl && failedUrl === parentUrl ? (
        <Text accessibilityRole="alert" style={{ color: c.statusDanger }}>
          Could not open the parent issue in Jira.
        </Text>
      ) : null}
      {field('Fix versions', issue.fixVersions.join(', '))}
      {field('Labels', issue.labels.join(', '))}
      {details?.components?.length ? field('Components', details.components.join(', ')) : null}
      {details?.affectsVersions?.length
        ? field('Affects versions', details.affectsVersions.join(', '))
        : null}
      {details?.originalEstimate && field('Original estimate', details.originalEstimate)}
      {details?.remainingEstimate && field('Remaining estimate', details.remainingEstimate)}
      {details?.timeSpent && field('Time spent', details.timeSpent)}
      {details?.resolution && field('Resolution', details.resolution)}
      {details?.resolved && field('Resolved', new Date(details.resolved).toLocaleString())}
      {details ? (
        <>
          {field('Assignee', details.assignee)}
          {field('Reporter', details.reporter)}
          {field('Due date', details.dueDate)}
          {field('Created', details.created ? new Date(details.created).toLocaleString() : null)}
          {field('Updated', details.updated ? new Date(details.updated).toLocaleString() : null)}
        </>
      ) : null}
    </View>
  );
}
