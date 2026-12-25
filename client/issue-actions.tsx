import { useState } from 'react';
import { Text, View } from 'react-native';
import {
  type Context,
  Dialog,
  Input,
  Note,
  Summary,
  row,
  useInspect,
  useSubmit,
  errorText,
} from './action-controls';
import { safeWebUrl } from '../shared/issue-actions';
import { Action, MenuItem } from './settings-ui';
import { IconAction } from './icon-action';
import { IssueRelationships } from './related-inspector';
import { OverlayMenu } from './overlay-menu';
import { RelatedAction } from './related-actions';
import { ResponsiveSelect } from './responsive-select';
import { SectionHeading } from './section-heading';
import { openExternal } from './web';
import { type } from './design';
import { radii } from './radii';

const entries = [
  ['create', 'Plus', 'Create related issue'],
  ['subtask', 'ListPlus', 'Create subtask'],
  ['link', 'Link', 'Link issue'],
  ['planning', 'Calendar', 'Move to sprint or backlog'],
  ['watch', 'Eye', 'Watch status'],
] as const;
export function IssueActions({ ctx, sprintId }: { ctx: Context; sprintId: number }) {
  const { theme, issueKey } = ctx;
  const [open, setOpen] = useState(false),
    [mode, setMode] = useState<(typeof entries)[number][0]>();
  const close = () => setMode(undefined);
  return (
    <IssueRelationships
      theme={theme}
      source={issueKey}
      trigger={(inspect) => (
        <>
          <OverlayMenu
            theme={theme}
            open={open}
            onOpenChange={setOpen}
            preferredWidth={260}
            trigger={(toggle) => (
              <IconAction
                dense
                label="Issue actions"
                expanded={open}
                theme={theme}
                icon="MoreHorizontal"
                onPress={toggle}
              />
            )}
          >
            {entries.map(([value, icon, label]) => (
              <MenuItem
                key={value}
                theme={theme}
                label={label}
                icon={icon}
                onPress={() => {
                  setOpen(false);
                  setMode(value);
                }}
              />
            ))}
          </OverlayMenu>
          {mode === 'planning' ? (
            <Plan ctx={ctx} current={sprintId} close={close} />
          ) : mode === 'watch' ? (
            <Watch ctx={ctx} close={close} />
          ) : mode ? (
            <RelatedAction mode={mode} ctx={ctx} inspect={inspect} close={close} />
          ) : null}
        </>
      )}
    />
  );
}
export function Plan({
  ctx,
  current,
  close,
}: {
  ctx: Context;
  current: number | null;
  close: () => void;
}) {
  const { theme } = ctx,
    query = useInspect(ctx, { kind: 'planning', current }),
    submit = useSubmit(ctx, 'planning');
  const [value, setValue] = useState('');
  const choices = query.data?.meta.sprints ?? [],
    source =
      current === null && query.data?.meta.sprints
        ? { id: 'backlog', name: 'Backlog', state: '' }
        : choices.find((o) => o.id === String(current));
  const options = [
    ...choices
      .filter((o) => o !== source)
      .map((o) => ({ value: o.id, label: o.name + ' · ' + o.state })),
    ...(current === null ? [] : [{ value: 'backlog', label: 'Backlog' }]),
  ];
  const target = options.find((o) => o.value === value);
  return (
    <Dialog
      ctx={ctx}
      title={current === null ? 'Move to sprint' : 'Move to sprint or backlog'}
      close={close}
      busy={submit.busy}
      footer={
        <>
          <Action theme={theme} label="Cancel" disabled={submit.busy} onPress={close} />
          <Action
            theme={theme}
            label={value === 'backlog' ? 'Move to backlog' : 'Move to sprint'}
            primary
            busy={submit.busy}
            disabled={!source || !target || submit.blocked || query.isFetching}
            onPress={() => {
              if (query.data && target)
                void submit.save(
                  {
                    kind: 'planning',
                    current,
                    target: value === 'backlog' ? null : Number(value),
                    targetName: choices.find((o) => o.id === value)?.name ?? 'Backlog',
                  },
                  query.data.scope,
                  close,
                );
            }}
          />
        </>
      }
    >
      {source ? (
        <>
          <Summary
            theme={theme}
            items={
              current === null
                ? [
                    ['Issue', ctx.issueKey],
                    ['From', 'Backlog'],
                  ]
                : [['Current sprint', source.name + ' · ' + source.state]]
            }
          />
          <ResponsiveSelect
            compact
            theme={theme}
            label="Destination"
            value={value}
            options={options}
            selectedLabel={
              target?.label ?? (current === null ? 'Choose a sprint' : 'Choose a sprint or backlog')
            }
            onValueChange={setValue}
          />
          <Note theme={theme}>
            {current === null
              ? 'The assignee, status and workspace will stay the same.'
              : 'The issue will leave ' + source.name + '. Its status and workspace stay the same.'}
          </Note>
        </>
      ) : (
        <Note theme={theme}>
          {query.error
            ? errorText(query.error)
            : (query.data?.meta.unavailable ?? 'Checking issue membership…')}
        </Note>
      )}
      {submit.error ? (
        <Note theme={theme} error>
          {submit.error}
        </Note>
      ) : null}
    </Dialog>
  );
}
function Watch({ ctx, close }: { ctx: Context; close: () => void }) {
  const { theme } = ctx,
    query = useInspect(ctx, { kind: 'watch' }),
    submit = useSubmit(ctx, 'watch');
  const [confirmed, setConfirmed] = useState<boolean>();
  const watching = confirmed ?? query.data?.meta.watching;
  return (
    <Dialog
      ctx={ctx}
      title="Jira notifications"
      close={close}
      busy={submit.busy}
      footer={
        confirmed !== undefined ? (
          <Action theme={theme} label="Done" onPress={close} />
        ) : (
          <>
            <Action theme={theme} label="Cancel" disabled={submit.busy} onPress={close} />
            {watching !== undefined && !query.data?.meta.unavailable ? (
              <Action
                primary
                theme={theme}
                label={watching ? 'Unwatch' : 'Watch'}
                icon={watching ? 'EyeOff' : 'Eye'}
                busy={submit.busy}
                disabled={submit.blocked}
                onPress={() => {
                  if (query.data)
                    void submit.save({ kind: 'watch', watching: !watching }, query.data.scope, () =>
                      setConfirmed(!watching),
                    );
                }}
              />
            ) : null}
          </>
        )
      }
    >
      {watching !== undefined ? (
        <>
          <Summary
            theme={theme}
            items={[
              [
                confirmed === undefined ? 'Current status' : 'Confirmed',
                watching ? 'Watching ' + ctx.issueKey : 'Not watching ' + ctx.issueKey,
              ],
            ]}
          />
          <Note theme={theme}>
            Watching subscribes your Jira account to issue updates. Your Paseo pins stay the same.
          </Note>
        </>
      ) : (
        <Note theme={theme}>
          {query.error ? errorText(query.error) : 'Checking your watch status…'}
        </Note>
      )}
      {query.data?.meta.unavailable || submit.error ? (
        <Note theme={theme} error>
          {submit.error || query.data?.meta.unavailable}
        </Note>
      ) : null}
    </Dialog>
  );
}
export function WebLinks({ ctx, readOnly }: { ctx: Context; readOnly: boolean }) {
  const { theme } = ctx,
    c = theme.colors;
  const [expanded, setExpanded] = useState(false),
    [adding, setAdding] = useState(false),
    [url, setUrl] = useState(''),
    [title, setTitle] = useState(''),
    [error, setError] = useState('');
  const query = useInspect(ctx, { kind: 'reference' }, expanded),
    submit = useSubmit(ctx, 'reference');
  const meta = query.data?.meta,
    links = meta?.links ?? [];
  const parsed = safeWebUrl.safeParse(url);
  const duplicate = parsed.success && links.some((l) => l.url === parsed.data);
  function cancel() {
    setAdding(false);
    setTitle('');
    setUrl('');
    submit.reset();
  }
  return (
    <View
      style={{ gap: 8, borderTopWidth: 1, borderColor: c.border, paddingTop: 8 }}
      testID="issue-web-links"
    >
      <View style={row}>
        <SectionHeading
          title="Web links"
          theme={theme}
          icon="Globe"
          expanded={expanded}
          onPress={() => setExpanded(!expanded)}
        />
        {expanded ? (
          <IconAction
            theme={theme}
            dense
            label="Refresh web links"
            icon="RefreshCw"
            disabled={query.isFetching || submit.busy}
            onPress={() => void query.refetch()}
          />
        ) : null}
      </View>
      {expanded ? (
        <>
          {links.map((l, i) => (
            <View
              key={i}
              style={{ ...row, padding: 8, borderRadius: radii.card, backgroundColor: c.surface1 }}
            >
              <View style={{ flex: 1, gap: 4 }}>
                <Text selectable style={{ ...type.body, color: c.foreground }}>
                  {l.title}
                </Text>
                <Text
                  selectable
                  numberOfLines={1}
                  style={{ ...type.meta, color: c.foregroundMuted }}
                >
                  {l.url}
                </Text>
              </View>
              <IconAction
                theme={theme}
                icon="ExternalLink"
                role="link"
                label={'Open ' + l.title}
                onPress={() => {
                  setError('');
                  void openExternal(l.url).catch(() => setError('Could not open this link.'));
                }}
              />
            </View>
          ))}
          {query.error || error ? (
            <Note theme={theme} error>
              {error || errorText(query.error)}
            </Note>
          ) : query.isPending ? (
            <Note theme={theme}>Loading links…</Note>
          ) : meta?.incomplete ? (
            <Note theme={theme}>
              Some links could not be verified. Open Jira for the complete list.
            </Note>
          ) : !links.length ? (
            <Note theme={theme}>No web links yet</Note>
          ) : null}
          {!readOnly && meta?.unavailable ? <Note theme={theme}>{meta.unavailable}</Note> : null}
          {adding ? (
            <View style={{ gap: 8 }}>
              <Input theme={theme} label="Link title" value={title} update={setTitle} />
              <Input
                theme={theme}
                label="HTTPS URL"
                value={url}
                update={setUrl}
                max={2048}
                placeholder="https://"
              />
              {duplicate || (url && !parsed.success) ? (
                <Note theme={theme}>
                  {duplicate
                    ? 'This URL is already linked'
                    : 'Enter an HTTPS URL without credentials'}
                </Note>
              ) : null}
              {submit.error ? (
                <Note theme={theme} error>
                  {submit.error}
                </Note>
              ) : null}
              <View style={{ ...row, justifyContent: 'flex-end' }}>
                <Action theme={theme} label="Cancel" onPress={cancel} disabled={submit.busy} />
                <Action
                  theme={theme}
                  primary
                  label="Save link"
                  disabled={
                    !parsed.success ||
                    duplicate ||
                    !title.trim() ||
                    !!meta?.incomplete ||
                    !!query.error ||
                    submit.blocked
                  }
                  busy={submit.busy}
                  onPress={() => {
                    if (query.data && parsed.success)
                      void submit.save(
                        { kind: 'reference', title, url: parsed.data },
                        query.data.scope,
                        () => {
                          cancel();
                          void query.refetch();
                        },
                      );
                  }}
                />
              </View>
            </View>
          ) : !readOnly && meta && !meta.incomplete && !meta.unavailable && !query.error ? (
            <Action
              flushLeft
              theme={theme}
              label="Add web link"
              icon="Plus"
              onPress={() => setAdding(true)}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
}
