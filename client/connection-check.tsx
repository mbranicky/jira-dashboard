import { diagnosticReport, tokenScopeGuide } from '../shared/diagnostic-report';
import { radii } from './radii';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useRpc } from '@getpaseo/plugin/client';
import { Icon } from '@getpaseo/plugin/client/ui';
import type { z } from 'zod';
import { testConnection, type connectionCheckResult } from '../shared/connection-check';
import { Action, type SettingsTheme } from './settings-ui';
export function ConnectionCheck({
  theme,
  boardUrl,
  envPath,
}: {
  theme: SettingsTheme;
  boardUrl: string;
  envPath: string;
}) {
  const check = useRpc(testConnection);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<z.infer<typeof connectionCheckResult>>();
  const [error, setError] = useState('');
  const c = theme.colors;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Action
          theme={theme}
          icon="PlugZap"
          label={busy ? 'Checking…' : 'Test connection'}
          disabled={busy || !boardUrl.trim() || !envPath.trim()}
          onPress={() => {
            setBusy(true);
            setError('');
            setResult(undefined);
            void check({ boardUrl, envPath })
              .then(setResult)
              .catch((e) =>
                setError(
                  e.message.replace(/^Request failed: /, '').replace(/\s+requestType=.*$/, ''),
                ),
              )
              .finally(() => setBusy(false));
          }}
        />
        {busy ? <ActivityIndicator size="small" color={c.accent} /> : null}
      </View>
      {result ? <ConnectionCheckResult theme={theme} result={result} /> : null}
      {error ? (
        <Text accessibilityRole="alert" style={{ color: c.statusDanger }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

export function ConnectionCheckResult({
  theme,
  result,
  transport = 'rest',
  consent = true,
}: {
  transport?: 'rest' | 'twg' | 'mcp';
  consent?: boolean;
  theme: SettingsTheme;
  result: z.infer<typeof connectionCheckResult>;
}) {
  const c = theme.colors;
  const [tab, setTab] = useState<'Connection results' | 'Diagnostic report'>('Connection results');
  const details = tab === 'Connection results';
  const [showScopes, setShowScopes] = useState(false);
  const [gridWidth, setGridWidth] = useState(0);
  const columnGap = 20;
  const columns = Math.max(
    1,
    Math.floor((gridWidth + columnGap) / ((details ? 300 : 210) + columnGap)),
  );
  const cellWidth = gridWidth
    ? Math.floor((gridWidth - columnGap * (columns - 1)) / columns)
    : undefined;
  const report = diagnosticReport(result, transport, consent);
  const permissionNote = result.permissionCheckReason
    ? {
        'missing-scope': 'Jira requires read:permission:jira for the permission lookup.',
        'no-issue':
          'No issue is assigned to you in the checked sprint. Select Test connection again once you have an assigned issue there.',
        'no-sprint': 'There is no active or future sprint to check for assigned issues.',
        unavailable: 'The Jira permission lookup failed. Select Test connection again to retry.',
      }[result.permissionCheckReason]
    : result.issuePermissions
      ? 'Permissions apply to the first assigned issue and its project. Write scopes are unverified.'
      : !result.ok
        ? 'The connection check did not finish. Resolve the failed check in Connection results and select Test connection again.'
        : transport !== 'rest'
          ? 'Tool checks use local definitions. Jira permissions and writes are unverified.'
          : undefined;
  const checks = details ? result.steps : report.checks;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ gap: 8, padding: 12, borderRadius: radii.card, backgroundColor: c.surface2 }}
    >
      <View
        accessibilityRole="tablist"
        style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: c.border }}
      >
        {(['Connection results', 'Diagnostic report'] as const).map((name) => (
          <Pressable
            key={name}
            accessibilityRole="tab"
            aria-selected={tab === name}
            accessibilityState={{ selected: tab === name }}
            onPress={() => setTab(name)}
            style={{
              minHeight: 40,
              justifyContent: 'center',
              paddingHorizontal: 10,
              borderBottomWidth: 2,
              borderBottomColor: tab === name ? c.accent : 'transparent',
            }}
          >
            <Text style={{ fontSize: 13, color: tab === name ? c.foreground : c.foregroundMuted }}>
              {name}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={{ gap: 12 }}>
        <View style={{ gap: 6 }}>
          <Text selectable style={{ color: c.foregroundMuted, fontSize: 12 }}>
            {report.connection}
          </Text>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 4,
            }}
          >
            <Text
              accessibilityRole="header"
              style={{ color: c.foreground, fontSize: 13, lineHeight: 18 }}
            >
              {details
                ? result.ok
                  ? 'Read connection verified'
                  : 'Connection needs attention'
                : 'Connection checks'}
            </Text>
            <Text style={{ color: c.foregroundMuted, fontSize: 12 }}>
              {checks.filter((check) => check.state === 'passed').length} of {checks.length} passed
            </Text>
          </View>
          <View
            onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}
            style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap, rowGap: 4 }}
          >
            {checks.map((check) => {
              const { label, state } = check;
              const color =
                state === 'passed'
                  ? c.statusSuccess
                  : state === 'failed'
                    ? c.statusDanger
                    : c.foregroundMuted;
              return (
                <View
                  key={label}
                  testID="diagnostic-check"
                  style={{ width: cellWidth ?? '100%', gap: 2, paddingVertical: details ? 2 : 0 }}
                >
                  <View
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 22 }}
                  >
                    <Icon
                      name={
                        state === 'passed' ? 'Check' : state === 'failed' ? 'CircleAlert' : 'Minus'
                      }
                      size={15}
                      color={color}
                    />
                    <Text selectable style={{ flex: 1, color: c.foreground, fontSize: 13 }}>
                      {label}
                    </Text>
                    <Text selectable style={{ color, fontSize: 12 }}>
                      {{ passed: 'Passed', failed: 'Failed', skipped: 'Skipped' }[state]}
                    </Text>
                  </View>
                  {details && 'message' in check ? (
                    <Text
                      selectable
                      style={{
                        marginLeft: 23,
                        color: c.foregroundMuted,
                        fontSize: 12,
                        lineHeight: 16,
                      }}
                    >
                      {String(check.message)}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
        {report.backlog ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 6,
              borderTopWidth: 1,
              borderColor: c.border,
              paddingTop: 8,
            }}
          >
            <Icon name="List" size={14} color={c.foregroundMuted} />
            <Text style={{ fontSize: 13, color: c.foreground }}>Board backlog</Text>
            <Text
              selectable
              style={{
                fontSize: 12,
                marginLeft: 'auto',
                color: report.backlog === 'passed' ? c.statusSuccess : c.foregroundMuted,
              }}
            >
              {report.backlog === 'passed'
                ? 'Readable'
                : report.backlog === 'missing-scope'
                  ? 'Check backlog read scopes'
                  : 'Read unavailable'}
            </Text>
          </View>
        ) : null}
        {details ? (
          <Text style={{ color: c.foregroundMuted, fontSize: 12, lineHeight: 18 }}>
            Read-only check of the values above. Settings are not saved.{' '}
            {result.issuePermissions
              ? 'Issue permissions checked for ' + result.issuePermissions.issueKey + '.'
              : ''}
          </Text>
        ) : (
          <View style={{ gap: 6 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
              }}
            >
              <Text
                accessibilityRole="header"
                style={{ color: c.foreground, fontSize: 13, fontWeight: '600' }}
              >
                Jira actions
              </Text>
              {transport === 'rest' ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showScopes }}
                  onPress={() => setShowScopes(!showScopes)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 }}
                >
                  <Text style={{ color: c.foreground, fontSize: 12 }}>
                    {showScopes ? 'Hide token scopes' : 'Show token scopes'}
                  </Text>
                  <Icon
                    name={showScopes ? 'ChevronUp' : 'ChevronDown'}
                    size={14}
                    color={c.foregroundMuted}
                  />
                </Pressable>
              ) : null}
            </View>
            {permissionNote ? (
              <Text selectable style={{ color: c.foregroundMuted, fontSize: 12, lineHeight: 16 }}>
                {permissionNote}
              </Text>
            ) : null}
            {report.scopeHints.length ? (
              <View
                style={{
                  gap: 4,
                  borderLeftWidth: 2,
                  borderLeftColor: c.statusWarning,
                  paddingLeft: 10,
                }}
              >
                <Text style={{ color: c.foreground, fontSize: 13, fontWeight: '600' }}>
                  Check these read scopes
                </Text>
                <Text selectable style={{ color: c.foreground, fontSize: 12, lineHeight: 18 }}>
                  {report.scopeHints.join(' · ')}
                </Text>
                <Text style={{ color: c.foregroundMuted, fontSize: 12, lineHeight: 16 }}>
                  Keep your current scopes and add any missing ones to a replacement Jira token.
                  Update JIRA_API_TOKEN in your credentials file, then select Test connection again.
                </Text>
              </View>
            ) : null}
            {transport === 'rest' && showScopes ? (
              <View style={{ gap: 6, paddingVertical: 4 }}>
                <Text style={{ color: c.foregroundMuted, fontSize: 12, lineHeight: 16 }}>
                  These 11 additions bring the original 27 scopes to 38. Add four for worklogs and
                  two for story point discovery if the board does not identify its field. The read
                  check cannot confirm write scopes.
                </Text>
                {[
                  ...tokenScopeGuide,
                  [
                    'Worklogs',
                    'read:issue-worklog.property:jira',
                    'read:issue-worklog:jira',
                    'write:issue-worklog.property:jira',
                    'write:issue-worklog:jira',
                  ],
                  ['Story point lookup', 'read:field:jira', 'read:project-category:jira'],
                ].map(([name, ...scopes]) => (
                  <View
                    key={name}
                    style={{ flexDirection: gridWidth >= 600 ? 'row' : 'column', gap: 2 }}
                  >
                    <Text style={{ color: c.foreground, fontSize: 12, width: 150 }}>{name}</Text>
                    <Text
                      selectable
                      style={{
                        color: c.foregroundMuted,
                        fontSize: 12,
                        flexShrink: 1,
                        lineHeight: 16,
                      }}
                    >
                      {scopes.join(' · ')}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
            <ActionRows
              theme={theme}
              actions={report.actions}
              compact={gridWidth < 600}
              rest={transport === 'rest'}
            />
            {transport === 'rest' ? (
              <Text style={{ color: c.foregroundMuted, fontSize: 12, lineHeight: 16 }}>
                Watching checks Browse access for your own account. Jira checks the target issue,
                workflow and token when you submit a change.
              </Text>
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
}

function ActionRows({
  theme,
  actions,
  compact,
  rest,
}: {
  theme: SettingsTheme;
  actions: ReturnType<typeof diagnosticReport>['actions'];
  compact: boolean;
  rest: boolean;
}) {
  const c = theme.colors;
  const muted = { color: c.foregroundMuted, fontSize: 12, lineHeight: 16 };
  return (
    <View>
      {!compact ? (
        <View style={{ flexDirection: 'row', gap: 12, paddingVertical: 4 }}>
          <Text style={{ ...muted, flex: 1 }}>Action</Text>
          <Text style={{ ...muted, flex: 1 }}>{rest ? 'Read check' : 'Tool support'}</Text>
          <Text style={{ ...muted, width: 196, textAlign: 'right' }}>Jira permission</Text>
        </View>
      ) : null}
      {actions.map(({ label, permission, capability }) => {
        const granted = permission === 'Permission granted',
          denied = permission === 'Permission denied';
        const color = granted ? c.statusSuccess : denied ? c.statusDanger : c.foregroundMuted;
        const warning =
          capability === 'Scope mismatch' ||
          capability === 'Read failed' ||
          capability === 'Tool unavailable or incompatible';
        const status = (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: compact ? 'flex-start' : 'flex-end',
              gap: 5,
              width: compact ? undefined : 196,
            }}
          >
            <Icon
              name={granted ? 'Check' : denied ? 'CircleAlert' : 'Minus'}
              size={14}
              color={color}
            />
            <Text selectable style={{ ...muted, color, flexShrink: 1 }}>
              {permission}
            </Text>
          </View>
        );
        const title = (
          <Text
            selectable
            style={{
              color: c.foreground,
              fontSize: 13,
              lineHeight: 18,
              flex: compact ? undefined : 1,
            }}
          >
            {label}
          </Text>
        );
        const detail = (
          <Text
            selectable
            style={{
              ...muted,
              flex: compact ? undefined : 1,
              color: warning ? c.statusWarning : c.foregroundMuted,
            }}
          >
            {capability}
          </Text>
        );
        return (
          <View
            key={label}
            testID="diagnostic-action"
            style={{ borderTopWidth: 1, borderColor: c.border, paddingVertical: 6 }}
          >
            {compact ? (
              <View style={{ gap: 3 }}>
                {title}
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    rowGap: 2,
                    columnGap: 8,
                  }}
                >
                  {detail}
                  {status}
                </View>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                {title}
                {detail}
                {status}
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}
