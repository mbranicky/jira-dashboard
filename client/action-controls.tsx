import { useRef, useState, type ReactNode } from 'react';
import {
  Text,
  TextInput,
  View,
  Modal,
  ScrollView,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { useRpc } from '@getpaseo/plugin/client';
import { useQuery } from '@tanstack/react-query';
import { inspectAction, submitAction, type Change, type Inspection } from '../shared/issue-actions';
import {
  operationMessage,
  unresolvedOperation,
  type OperationReceipt,
  type OperationScope,
} from '../shared/operations';
import { operationId, useOperations } from './operations';
import { type, fieldStyle, useControlHeight } from './design';
import { Action, type SettingsTheme } from './settings-ui';
import { IconAction } from './icon-action';
import { FocusScope } from './focus-scope';
import { radii } from './radii';

export type Context = { issueKey: string; revision: string; theme: SettingsTheme; hostId: string };
export const errorText = (e: unknown) =>
  e instanceof Error
    ? e.message.replace(/^Request failed: /, '').replace(/\s+requestType=.*/, '')
    : 'Could not reach Jira.';
export function useInspect(
  { issueKey, hostId, revision }: Context,
  request: Inspection,
  enabled = true,
) {
  const read = useRpc(inspectAction);
  return useQuery({
    queryKey: ['jira-actions', hostId, revision, issueKey, request],
    queryFn: () => read({ key: issueKey, revision, request }),
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
    gcTime: 0,
  });
}
export function useSubmit(ctx: Context, kind: Change['kind']) {
  const operations = useOperations(),
    send = useRpc(submitAction);
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const pending = operations.feed.receipts.find(
    (r) => r.issueKey === ctx.issueKey && r.kind === kind && unresolvedOperation(r),
  );
  async function save(
    change: Change,
    scope: OperationScope,
    onSuccess: (r: OperationReceipt) => void,
  ) {
    if (lock.current || pending || change.kind !== kind) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const id = operationId();
    try {
      const { receipt, error } = await send({ key: ctx.issueKey, scope, change, id });
      operations.record(receipt);
      if (receipt.state === 'confirmed') onSuccess(receipt);
      else setError(error || operationMessage(receipt));
    } catch (e) {
      operations.record({
        id,
        issueKey: ctx.issueKey,
        kind,
        createdAt: Date.now(),
        updatedAt: 0,
        state: 'unknown',
        code: 'delivery',
      });
      operations.refresh();
      setError(errorText(e) + ' Check Jira operations before trying again.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return {
    save,
    busy,
    blocked: !!pending,
    error: pending ? operationMessage(pending) : error,
    reset: () => setError(''),
  };
}
export function Note({
  theme,
  children,
  error = false,
}: {
  theme: SettingsTheme;
  children: ReactNode;
  error?: boolean;
}) {
  return (
    <Text
      accessibilityRole={error ? 'alert' : undefined}
      style={{
        ...type.body,
        color: error ? theme.colors.statusDanger : theme.colors.foregroundMuted,
      }}
    >
      {children}
    </Text>
  );
}
export function Input({
  theme,
  label,
  value,
  update,
  multi,
  placeholder,
  wrap = false,
  max = 255,
}: {
  theme: SettingsTheme;
  label: string;
  value: string;
  update: (v: string) => void;
  multi?: boolean;
  placeholder?: string;
  wrap?: boolean;
  max?: number;
}) {
  const height = useControlHeight();
  return (
    <View style={{ gap: 4, minWidth: 0 }}>
      <Text style={{ ...type.body, color: theme.colors.foreground }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        style={{
          ...fieldStyle(theme, height),
          ...(wrap ? { minHeight: 56, maxHeight: 100, textAlignVertical: 'top' } : {}),
          ...(multi ? { minHeight: 96, maxHeight: 196, textAlignVertical: 'top' } : {}),
        }}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.foregroundMuted}
        value={value}
        maxLength={multi ? 16000 : max}
        multiline={multi || wrap}
        onChangeText={update}
      />
    </View>
  );
}
export const row = {
  flexDirection: 'row',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 8,
} as const;
export function Summary({ theme, items }: { theme: SettingsTheme; items: [string, string][] }) {
  const c = theme.colors;
  return (
    <View style={{ borderRadius: radii.card, backgroundColor: c.surface0, padding: 12, gap: 12 }}>
      {items.map(([name, value], i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
          <Text style={{ ...type.meta, width: 96, color: c.foregroundMuted, paddingTop: 2 }}>
            {name}
          </Text>
          <Text selectable style={{ ...type.body, flex: 1, color: c.foreground }}>
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}
export function Dialog({
  ctx,
  title,
  close,
  children,
  footer,
  busy,
}: {
  ctx: Context;
  title: string;
  close: () => void;
  children: ReactNode;
  footer?: ReactNode;
  busy: boolean;
}) {
  const { theme, issueKey } = ctx,
    c = theme.colors,
    { width, height } = useWindowDimensions();
  const small = width < 560;
  const standalone = !issueKey.includes('-');
  return (
    <Modal
      transparent
      animationType="none"
      onRequestClose={() => {
        if (!busy) close();
      }}
    >
      <FocusScope theme={theme}>
        <SafeAreaView style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={{
              flex: 1,
              justifyContent: 'center',
              alignItems: 'center',
              padding: small ? 8 : 24,
            }}
          >
            <View
              role="dialog"
              accessibilityLabel={title}
              accessibilityViewIsModal
              testID="issue-action-dialog"
              style={{
                backgroundColor: c.surface1,
                width: '100%',
                maxWidth: standalone ? 600 : 520,
                maxHeight: height - (small ? 32 : 64),
                flexShrink: 1,
                borderRadius: radii.overlay,
                borderWidth: 1,
                borderColor: c.border,
              }}
            >
              <View
                style={{
                  ...row,
                  paddingHorizontal: 16,
                  paddingVertical: 12,
                  borderBottomWidth: 1,
                  borderColor: c.border,
                }}
              >
                <View style={{ flex: 1, gap: 4 }}>
                  {!standalone ? (
                    <Text style={{ ...type.meta, color: c.foregroundMuted }}>{issueKey}</Text>
                  ) : null}
                  <Text style={{ ...type.section, color: c.foreground, fontWeight: '600' }}>
                    {title}
                  </Text>
                </View>
                <IconAction
                  theme={theme}
                  icon="X"
                  label="Close issue action"
                  disabled={busy}
                  onPress={close}
                />
              </View>
              <ScrollView
                key={title}
                keyboardShouldPersistTaps="handled"
                style={{ flexShrink: 1 }}
                contentContainerStyle={{ padding: 16, gap: 12 }}
              >
                {children}
              </ScrollView>
              {footer ? (
                <View
                  style={{
                    ...row,
                    justifyContent: 'flex-end',
                    paddingVertical: 12,
                    paddingHorizontal: 16,
                    borderTopWidth: 1,
                    borderColor: c.border,
                  }}
                >
                  {footer}
                </View>
              ) : null}
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </FocusScope>
    </Modal>
  );
}
