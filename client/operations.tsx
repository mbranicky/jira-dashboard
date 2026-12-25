import { refreshAfterChange, useAppActive } from './refresh';
import { useRef, createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRpc, useSettings } from '@getpaseo/plugin/client';
import { Icon } from '@getpaseo/plugin/client/ui';
import { connection } from '../shared/contracts';
import {
  readOperations,
  cancelOperation,
  clearOperationLog,
  reconcileOperation,
  reviewOperation,
  recoverOperation,
  resumeOperations,
  operationLabel,
  operationMessage,
  pendingOperation,
  unresolvedOperation,
  type OperationReceipt,
  type OperationFeed,
} from '../shared/operations';
import { Action, type SettingsTheme } from './settings-ui';
import { IconAction } from './icon-action';
import { OverlayMenu } from './overlay-menu';
import { openExternal } from './web';
const empty: OperationFeed = { receipts: [], pause: null };
type ContextValue = {
  personalScope?: string;
  feed: OperationFeed;
  revision: string;
  error?: string;
  record: (r: OperationReceipt) => void;
  refresh: () => void;
  cancel: (id: string) => Promise<void>;
  reconcile: (id: string) => Promise<void>;
  review: (id: string) => Promise<void>;
  resume: () => Promise<void>;
  clearLog: (ids: string[]) => Promise<void>;
};
const Context = createContext<ContextValue>({
  feed: empty,
  revision: '',
  record: () => {},
  refresh: () => {},
  cancel: async () => {},
  reconcile: async () => {},
  review: async () => {},
  resume: async () => {},
  clearLog: async () => {},
});
export const operationId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });
export function OperationsProvider({ hostId, children }: { hostId: string; children: ReactNode }) {
  const settings = useSettings(connection),
    cache = useQueryClient();
  const revision = settings.status === 'ready' ? settings.revision : '';
  const read = useRpc(readOperations),
    cancel = useRpc(cancelOperation),
    clear = useRpc(clearOperationLog),
    reconcile = useRpc(reconcileOperation),
    review = useRpc(reviewOperation),
    recover = useRpc(recoverOperation),
    resume = useRpc(resumeOperations);
  const key = ['jira-operations', hostId, revision];
  const active = useAppActive();
  const query = useQuery({
    queryKey: key,
    enabled: active && !!revision && settings.status === 'ready' && !!settings.values.boardUrl,
    queryFn: async () => {
      const fresh = await read({ revision });
      const previous = cache.getQueryData<OperationFeed>(key);
      // An older poll must not overwrite an RPC result. Local intents remain visible
      // until the host acknowledges them, including a lost response after submission.
      const records = new Map(
        (previous?.scopeKey && previous.scopeKey !== fresh.scopeKey
          ? []
          : (previous?.receipts ?? [])
        ).map((r) => [r.id, r]),
      );
      for (const r of fresh.receipts) {
        const old = records.get(r.id);
        if (
          !old ||
          (r.updatedAt >= old.updatedAt &&
            !(old.updatedAt === 0 && old.state === 'confirmed' && pendingOperation(r)))
        )
          records.set(r.id, old?.logCleared ? { ...r, logCleared: true } : r);
      }
      return { ...fresh, receipts: [...records.values()] };
    },
    retry: false,
    gcTime: 30 * 60 * 1000,
    refetchInterval: (query) =>
      query.state.data?.receipts.some(unresolvedOperation) ? 1500 : 15000,
    refetchIntervalInBackground: false,
  });
  // The initial feed is history. Only newly settled changes require fresh Jira data.
  const previous = useRef<{ hostId: string; revision: string; feed: OperationFeed } | undefined>(
    undefined,
  );
  useEffect(() => {
    const feed = query.data;
    const prior = previous.current;
    if (!feed) return;
    previous.current = { hostId, revision, feed };
    if (!prior || prior.hostId !== hostId || prior.revision !== revision) return;
    const known = new Map(prior.feed.receipts.map((r) => [r.id, r]));
    const affected = new Set<string>();
    let refreshBoard = false;
    for (const receipt of feed.receipts) {
      const old = known.get(receipt.id);
      if (
        receipt.state === old?.state &&
        receipt.reviewedAt === old.reviewedAt &&
        receipt.observation?.statusId === old.observation?.statusId
      )
        continue;
      if (pendingOperation(receipt)) continue;
      if (receipt.kind === 'move') refreshBoard = true;
      if (receipt.state !== 'confirmed' || old?.state === 'confirmed') continue;
      if (['fields', 'planning', 'create'].includes(receipt.kind)) refreshBoard = true;
      if (['fields', 'move', 'worklog', 'create', 'link', 'planning'].includes(receipt.kind))
        affected.add(receipt.issueKey);
    }
    if (refreshBoard) {
      refreshAfterChange(cache, ['jira-board', hostId, revision]);
      refreshAfterChange(cache, ['jira-backlog', hostId, revision]);
    }
    for (const issueKey of affected)
      for (const name of ['jira-issue-details', 'jira-workspace-issue'])
        refreshAfterChange(cache, [name, hostId, revision, issueKey]);
  }, [query.data, cache, hostId, revision]);
  const record = (r: OperationReceipt) => {
    // A fast mutation can finish before the first operation poll resolves.
    if (previous.current?.revision !== revision || previous.current.hostId !== hostId)
      previous.current = {
        hostId,
        revision,
        feed: cache.getQueryData<OperationFeed>(key) ?? empty,
      };
    cache.setQueryData<OperationFeed>(key, (old) => ({
      ...(old ?? empty),
      receipts: [
        ...(old?.receipts ?? []).filter((previous) => previous.id !== r.id),
        old?.receipts.some((previous) => previous.id === r.id && previous.logCleared)
          ? { ...r, logCleared: true }
          : r,
      ],
    }));
  };
  const refresh = () => {
    refreshAfterChange(cache, key);
  };
  async function ensure(id: string) {
    const receipt = cache.getQueryData<OperationFeed>(key)?.receipts.find((r) => r.id === id);
    if (receipt?.updatedAt === 0) record(await recover({ revision, receipt }));
  }
  return (
    <Context.Provider
      value={{
        personalScope:
          query.data?.personalKey && !query.isError
            ? JSON.stringify([hostId, query.data.personalKey])
            : undefined,
        feed: query.data ?? empty,
        revision,
        error: query.error?.message,
        record,
        refresh,
        cancel: async (id) => {
          record(await cancel({ revision, id }));
        },
        reconcile: async (id) => {
          await ensure(id);
          record(await reconcile({ revision, id }));
        },
        review: async (id) => {
          await ensure(id);
          record(await review({ revision, id }));
        },
        clearLog: async (ids) => {
          const scopeKey = query.data?.scopeKey;
          if (!scopeKey) throw Error('Refresh the operations log and try again.');
          const cleared = new Set(await clear({ revision, scopeKey, ids }));
          await cache.cancelQueries({ queryKey: key, exact: true }, { revert: false });
          cache.setQueryData<OperationFeed>(key, (old) =>
            old?.scopeKey === scopeKey
              ? {
                  ...old,
                  receipts: old.receipts.map((r) =>
                    cleared.has(r.id) ? { ...r, logCleared: true } : r,
                  ),
                }
              : old,
          );
        },
        resume: async () => {
          await resume({ revision });
          refresh();
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useOperations = () => useContext(Context);
const urgency = (r: OperationReceipt) =>
  r.state === 'unknown' && !r.reviewedAt
    ? 3
    : r.state === 'submitted'
      ? 2
      : r.state === 'queued'
        ? 1
        : 0;
export function useIssueOperation(issueKey: string) {
  return useOperations()
    .feed.receipts.filter((r) => r.issueKey === issueKey)
    .sort((a, b) => urgency(b) - urgency(a) || b.createdAt - a.createdAt)[0];
}
export function OperationFeedback({
  issueKey,
  theme,
  compact = false,
}: {
  issueKey: string;
  theme: SettingsTheme;
  compact?: boolean;
}) {
  const receipt = useIssueOperation(issueKey);
  if (!receipt) return null;
  if (
    !unresolvedOperation(receipt) &&
    Date.now() - (receipt.updatedAt || receipt.createdAt) > 5 * 60000
  )
    return null;
  const c = theme.colors,
    color =
      receipt.state === 'failed'
        ? c.statusDanger
        : receipt.state === 'unknown'
          ? c.statusWarning
          : receipt.state === 'confirmed'
            ? c.statusSuccess
            : c.foregroundMuted;
  return (
    <View
      accessibilityLiveRegion="polite"
      testID={`operation-feedback-${issueKey}`}
      style={{ gap: 4, minWidth: 0 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {pendingOperation(receipt) ? (
          <ActivityIndicator size={12} color={color} />
        ) : (
          <Icon
            name={
              receipt.state === 'confirmed'
                ? 'Check'
                : receipt.state === 'unknown'
                  ? 'CircleHelp'
                  : receipt.state === 'failed'
                    ? 'CircleAlert'
                    : 'CircleMinus'
            }
            size={12}
            color={color}
          />
        )}
        <Text style={{ color, fontSize: compact ? 11 : 12, lineHeight: 17 }}>
          {operationLabel(receipt)}
        </Text>
      </View>
      {!compact ? (
        <>
          <Text style={{ color: c.foregroundMuted, fontSize: 12, lineHeight: 18 }}>
            {operationMessage(receipt)}
          </Text>
          <OperationRecovery receipt={receipt} theme={theme} />
        </>
      ) : null}
    </View>
  );
}
function OperationRecovery({
  receipt,
  theme,
}: {
  receipt: OperationReceipt;
  theme: SettingsTheme;
}) {
  const ops = useOperations();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [reviewing, setReviewing] = useState(false);
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not check the operation.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {receipt.state === 'queued' ? (
          <Action
            dense
            theme={theme}
            icon="X"
            label="Cancel unsent"
            disabled={busy}
            onPress={() => void run(() => ops.cancel(receipt.id))}
          />
        ) : null}
        {receipt.state === 'unknown' && !receipt.reviewedAt ? (
          <>
            {receipt.kind === 'move' ||
            receipt.kind === 'worklog' ||
            (receipt.kind === 'fields' && receipt.batchId) ? (
              <Action
                dense
                theme={theme}
                icon="RefreshCw"
                label={
                  receipt.kind === 'move'
                    ? 'Check Jira status'
                    : receipt.kind === 'worklog'
                      ? 'Check Jira worklogs'
                      : 'Check Jira field'
                }
                disabled={busy}
                onPress={() => void run(() => ops.reconcile(receipt.id))}
              />
            ) : null}
            <Action
              dense
              theme={theme}
              icon="CheckCheck"
              label="I've checked Jira…"
              disabled={busy}
              onPress={() => setReviewing(!reviewing)}
            />
          </>
        ) : null}
      </View>
      {reviewing ? (
        <View style={{ padding: 8, gap: 6, borderWidth: 1, borderColor: theme.colors.border }}>
          <Text style={{ color: theme.colors.foregroundMuted, fontSize: 12, lineHeight: 18 }}>
            Confirm that you checked the issue in Jira. This unlocks a new, separately reviewed
            change. It does not retry or undo this request.
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Action
              dense
              theme={theme}
              label="Mark reviewed"
              disabled={busy}
              onPress={() =>
                void run(async () => {
                  await ops.review(receipt.id);
                  setReviewing(false);
                })
              }
            />
            <Action
              dense
              theme={theme}
              label="Keep unresolved"
              disabled={busy}
              onPress={() => setReviewing(false)}
            />
          </View>
        </View>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={{ color: theme.colors.statusDanger, fontSize: 12 }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}
export function OperationsMenu({ theme, site }: { theme: SettingsTheme; site: string }) {
  const ops = useOperations();
  const [open, setOpen] = useState(false),
    [error, setError] = useState(''),
    [shown, setShown] = useState(30),
    [clearing, setClearing] = useState(false);
  const rows = ops.feed.receipts
      .filter((r) => !r.logCleared || unresolvedOperation(r))
      .sort(
        (a, b) =>
          Number(unresolvedOperation(b)) - Number(unresolvedOperation(a)) ||
          b.createdAt - a.createdAt,
      ),
    active = rows.filter(unresolvedOperation).length;
  return (
    <OverlayMenu
      open={open}
      onOpenChange={setOpen}
      theme={theme}
      title="Jira operations"
      align="end"
      preferredWidth={440}
      maxHeight={480}
      trigger={(toggle) => (
        <IconAction
          dense
          theme={theme}
          label={active ? `Jira operations · ${active} need attention` : 'Jira operations'}
          icon="ListChecks"
          onPress={() => {
            toggle();
            ops.refresh();
          }}
        />
      )}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text
          style={{ flex: 1, color: theme.colors.foregroundMuted, fontSize: 12, lineHeight: 18 }}
        >
          Recent changes on this connection.
        </Text>
        <IconAction
          dense
          theme={theme}
          icon="Trash2"
          label="Clear log"
          tooltip={false}
          disabled={clearing || !ops.feed.scopeKey || rows.length === active}
          onPress={async () => {
            setClearing(true);
            setError('');
            try {
              const ids = rows.filter((r) => !unresolvedOperation(r)).map((r) => r.id);
              for (let start = 0; start < ids.length; start += 1000)
                await ops.clearLog(ids.slice(start, start + 1000));
              setShown(30);
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Could not clear the log.');
            } finally {
              setClearing(false);
            }
          }}
        />
      </View>
      {ops.feed.pause ? (
        <View style={{ gap: 6 }}>
          <Text style={{ color: theme.colors.statusWarning, fontSize: 12 }}>
            Sending paused ·{' '}
            {ops.feed.pause.reason === 'auth'
              ? 'Check sign-in and permissions.'
              : 'Jira rate limit.'}
          </Text>
          <Action
            theme={theme}
            dense
            label="Resume unsent changes"
            icon="Play"
            onPress={() => {
              setError('');
              void ops.resume().catch((e) => setError(e.message));
            }}
          />
        </View>
      ) : null}
      {ops.error || error ? (
        <Text accessibilityRole="alert" style={{ color: theme.colors.statusDanger, fontSize: 12 }}>
          {error || ops.error}
        </Text>
      ) : null}
      {!rows.length && !ops.error ? (
        <Text style={{ color: theme.colors.foregroundMuted, fontSize: 13 }}>
          No recent changes.
        </Text>
      ) : null}
      {rows.length > 0 ? (
        <View>
          {rows.slice(0, shown).map((receipt) => (
            <View
              key={receipt.id}
              style={{
                paddingVertical: 2,
                gap: 2,
                borderTopWidth: 1,
                borderTopColor: theme.colors.border,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ color: theme.colors.foreground, fontSize: 13, flex: 1 }}>
                  {receipt.issueKey} ·{' '}
                  {
                    {
                      move: 'Move',
                      fields: 'Field edit',
                      comment: 'Comment',
                      attachment: 'Attachment',
                      worklog: 'Worklog',
                      create: receipt.resultId ? 'Created ' + receipt.resultId : 'Create issue',
                      link: 'Issue link',
                      planning: 'Sprint change',
                      reference: 'Web link',
                      watch: 'Watch setting',
                      editComment: 'Comment edit',
                    }[receipt.kind]
                  }
                </Text>
                <Text style={{ color: theme.colors.foregroundMuted, fontSize: 12 }}>
                  {operationLabel(receipt)}
                </Text>
                {operationLink(receipt) ? (
                  <IconAction
                    dense
                    theme={theme}
                    role="link"
                    label={`Open ${operationLink(receipt)} in Jira`}
                    icon="ExternalLink"
                    onPress={() => void openExternal(`${site}/browse/${operationLink(receipt)}`)}
                  />
                ) : null}
              </View>
              {receipt.code || receipt.state !== 'confirmed' ? (
                <Text style={{ color: theme.colors.foregroundMuted, fontSize: 12, lineHeight: 16 }}>
                  {operationMessage(receipt)}
                </Text>
              ) : null}
              {receipt.state === 'queued' ||
              (receipt.state === 'unknown' && !receipt.reviewedAt) ? (
                <OperationRecovery receipt={receipt} theme={theme} />
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
      {rows.length > shown ? (
        <Action
          dense
          theme={theme}
          label={`Show more operations (${rows.length - shown} remaining)`}
          onPress={() => setShown(shown + 30)}
        />
      ) : null}
    </OverlayMenu>
  );
}

function operationLink(receipt: OperationReceipt) {
  return receipt.kind === 'create' && !receipt.issueKey.includes('-')
    ? receipt.resultId
    : receipt.issueKey;
}
