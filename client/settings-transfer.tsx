import { MappingCompatibilityError, resolveMappingProvider } from '../shared/mapping-provider';
import { usePaseo, useSettings, type PluginSurfaceProps } from '@getpaseo/plugin/client';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { connection, dashboardPreferences, mappings, type Mapping } from '../shared/contracts';
import {
  exportSettings,
  parseTransfer,
  previewTransfer,
  sections,
  transferLimit,
  type Section,
  type ImportMode,
  type Transfer,
} from '../shared/settings-transfer';
import { canTransferFiles, readJsonFile, saveJson } from './web';
import { Action, Feedback, SectionTitle } from './settings-ui';
import { ResponsiveSelect } from './responsive-select';
import { fieldStyle, type } from './design';
import { radii } from './radii';

type Props = Pick<PluginSurfaceProps, 'layout' | 'theme'>;
const message = (error: unknown) =>
  error instanceof Error ? error.message : 'Could not read settings.';
export function SettingsTransfer({ theme, layout: { compact } }: Props) {
  const host = usePaseo(),
    config = useSettings(connection),
    projects = useSettings(mappings),
    dashboard = useSettings(dashboardPreferences);
  const [section, setSection] = useState<Section>('mappings');
  const [mode, setMode] = useState<ImportMode>('merge');
  const [panel, setPanel] = useState<'export' | 'import'>();
  const [raw, setRaw] = useState('');
  const [targets, setTargets] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<{ data: Transfer; revision: string }>();
  const [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const data = preview?.data;
  const catalog = useQuery({
    queryKey: ['jira-transfer-catalog'],
    enabled: data?.section === 'mappings',
    queryFn: async () => {
      const [local, providers] = await Promise.all([
        host.projects.list(),
        host.providers.listAvailable(),
      ]);
      if (providers.error) throw Error('Could not load projects or providers.');
      return {
        projects: local.projects.map((p) => ({
          projectId: p.projectId,
          name: p.projectCustomName || p.projectDisplayName,
          projectKind: p.projectKind,
          projectRootPath: p.projectRootPath,
        })),
        providers: providers.providers.filter((p) => p.available).map((p) => p.provider),
      };
    },
  });
  const c = theme.colors,
    meta = { ...type.meta, color: c.foregroundMuted },
    body = { ...type.body, color: c.foreground };
  const row = { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 } as const;
  if (config.status !== 'ready' || projects.status !== 'ready' || dashboard.status !== 'ready')
    return (
      <Feedback theme={theme}>
        Load the connection, mappings and views to transfer settings.
      </Feedback>
    );
  const current = {
    connection: config.values,
    mappings: projects.values.items,
    dashboard: dashboard.values,
  };
  const revision = JSON.stringify([config.revision, projects.revision, dashboard.revision]);
  function reset() {
    setRaw('');
    setPanel(undefined);
    setError('');
    setNotice('');
    setPreview(undefined);
    setTargets({});
    setMode('merge');
  }
  function review(text: string) {
    setError('');
    setPreview(undefined);
    setTargets({});
    setMode('merge');
    try {
      const data = parseTransfer(text, current.connection.boardUrl);
      setPreview({ data, revision });
      setRaw('');
    } catch (e) {
      setError(message(e));
    }
  }
  let plan: ReturnType<typeof previewTransfer> | undefined;
  let problem = '';
  if (data) {
    if (revision !== preview.revision)
      problem = 'Settings changed. Close this preview and import again.';
    else if (
      data.section === 'mappings' &&
      (catalog.isError || catalog.isFetching || !catalog.data)
    )
      problem = catalog.isError
        ? 'Could not load local projects and providers.'
        : 'Checking local projects…';
    else
      try {
        plan = previewTransfer(
          data,
          current,
          mode,
          catalog.data ?? { projects: [], providers: [] },
          targets,
        );
      } catch (e) {
        problem = message(e);
      }
  }
  async function checkProjects(incoming: Mapping[]) {
    // Check the selected local projects, never paths or provider names supplied by a file.
    for (const item of incoming) {
      const project = catalog.data?.projects.find((p) => p.projectId === item.paseoProjectId);
      const [provider] = item.provider.split('/');
      if (!project || !catalog.data?.providers.includes(provider))
        return 'Refresh projects and check the selected provider.';
      try {
        await resolveMappingProvider(host.providers, project, item);
      } catch (e) {
        return (
          item.name +
          ' · ' +
          (e instanceof MappingCompatibilityError ? e.message : 'Could not check the provider.')
        );
      }
    }
  }
  const apply = async () => {
    if (!plan || !plan.added || busy) return;
    setBusy(true);
    setError('');
    try {
      if (plan.section === 'mappings') {
        const unsupported = await checkProjects(plan.value.items.slice(-plan.added));
        if (unsupported) {
          setError(unsupported);
          return;
        }
      }
      const ok =
        plan.section === 'boards'
          ? await config.save(plan.value, config.revision)
          : plan.section === 'views'
            ? await dashboard.save(plan.value, dashboard.revision)
            : await projects.save(plan.value, projects.revision);
      if (!ok) throw Error();
      reset();
      setNotice('Imported ' + plan.added + ' · ' + sections[plan.section]);
    } catch {
      setError('Import failed. Reload the settings and review again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ gap: 16 }}>
      <SectionTitle
        theme={theme}
        icon="ArrowRightLeft"
        title="Transfer settings"
        description="Move saved settings between Paseo hosts on the same Jira site."
      />
      <View
        testID="settings-transfer"
        style={{ gap: 12, padding: 16, borderRadius: radii.surface, backgroundColor: c.surface1 }}
      >
        {!panel ? (
          <>
            <ResponsiveSelect
              theme={theme}
              compact={compact}
              label="Export"
              value={section}
              options={Object.entries(sections).map(([value, label]) => ({ value, label }))}
              onValueChange={(v) => {
                reset();
                setSection(v as Section);
              }}
            />
            <Text style={meta}>
              One section per file. Credentials, connection paths, local layouts, pins and drafts
              stay here. Treat project names, filters and skill names as private.
            </Text>
            <View style={row}>
              <Action
                theme={theme}
                icon="Download"
                label="Export JSON"
                flushLeft
                onPress={() => {
                  reset();
                  try {
                    const output = exportSettings(section, current);
                    if (canTransferFiles) {
                      saveJson('jira-' + section + '.json', output);
                      setNotice('Exported ' + sections[section].toLowerCase() + '.');
                    } else {
                      setRaw(output);
                      setPanel('export');
                    }
                  } catch (e) {
                    setError(message(e));
                  }
                }}
              />
              <Action
                theme={theme}
                icon="Upload"
                label="Import settings"
                onPress={() => {
                  reset();
                  setPanel('import');
                }}
              />
            </View>
          </>
        ) : data ? (
          <>
            <View style={{ ...row, justifyContent: 'space-between' }}>
              <Text style={body}>
                {sections[data.section]} · {data.items.length}
              </Text>
              <Text style={meta}>{data.site.replace('https://', '')}</Text>
            </View>
            <ResponsiveSelect
              theme={theme}
              compact={compact}
              label="Import method"
              value={mode}
              disabled={busy}
              options={[
                { label: 'Merge', value: 'merge' },
                { label: 'Replace', value: 'replace' },
              ]}
              onValueChange={(v) => {
                setError('');
                setMode(v as ImportMode);
              }}
            />
            <Text style={meta}>
              {mode === 'merge'
                ? 'Keep existing entries and skip duplicates.'
                : 'Remove all current ' +
                  sections[data.section].toLowerCase() +
                  ' for this site and use only the entries below.'}
            </Text>
            {data.section === 'mappings' ? (
              <>
                <Text style={meta}>
                  Only import trusted mappings. Check the skill and start column before applying.
                </Text>
                {[...new Set(data.items.map((m) => m.paseoProjectId))].map((id) => {
                  const local = catalog.data?.projects ?? [];
                  const selected =
                    (Object.hasOwn(targets, id) ? targets[id] : undefined) ??
                    (local.some((p) => p.projectId === id) ? id : '');
                  return (
                    <View
                      key={id}
                      style={{ paddingTop: 12, gap: 8, borderTopWidth: 1, borderColor: c.border }}
                    >
                      {data.items
                        .filter((m) => m.paseoProjectId === id)
                        .map((m) => (
                          <View key={m.jiraProjectKey} style={{ gap: 4 }}>
                            <Text style={body}>
                              {m.jiraProjectKey} · {m.name}
                              {m.preferred ? ' · Preferred' : ''}
                            </Text>
                            <Text style={meta}>
                              {[
                                m.provider,
                                m.model,
                                m.modeId,
                                m.isolation === 'directory' ? 'Shared directory' : 'New worktree',
                                m.entrySkill ? 'Skill ' + m.entrySkill : 'No skill',
                                m.startWorkColumn || m.startWorkStatusId
                                  ? 'Start on move to ' + (m.startWorkColumn || m.startWorkStatusId)
                                  : 'Manual start',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </Text>
                          </View>
                        ))}
                      <ResponsiveSelect
                        theme={theme}
                        compact={compact}
                        label="Local project"
                        value={selected}
                        disabled={busy}
                        options={[
                          { value: '', label: 'Choose a project' },
                          ...local.map((p) => ({ value: p.projectId, label: p.name })),
                        ]}
                        onValueChange={(v) => {
                          setError('');
                          setTargets((prev) => ({ ...prev, [id]: v }));
                        }}
                      />
                    </View>
                  );
                })}
              </>
            ) : data.section === 'boards' ? (
              data.items.map((b) => (
                <Text key={b.url} style={body}>
                  {b.name} · Board {b.url.split('/').pop()}
                </Text>
              ))
            ) : (
              data.items.map(({ board, view }) => (
                <View key={board + view.name}>
                  <Text style={body}>
                    {view.name} · Board {board.split('/').pop()}
                  </Text>
                  <Text style={meta}>
                    {[view.search, ...Object.values(view.filters).flat()]
                      .filter(Boolean)
                      .join(' · ') || 'All issues'}
                  </Text>
                </View>
              ))
            )}
            {problem ? (
              <Feedback theme={theme} kind={catalog.isFetching ? 'loading' : 'error'}>
                {problem}
              </Feedback>
            ) : null}
            {plan ? (
              <Text style={body}>
                {plan.added} to import · {plan.skipped} skipped · {plan.removed} to remove
              </Text>
            ) : null}
            <View style={{ ...row, justifyContent: 'flex-end' }}>
              <Action theme={theme} label="Cancel" disabled={busy} onPress={reset} />
              <Action
                theme={theme}
                label={
                  mode === 'merge'
                    ? 'Merge settings'
                    : 'Replace ' + sections[data.section].toLowerCase()
                }
                primary
                busy={busy}
                disabled={!plan?.added}
                onPress={() => void apply()}
              />
            </View>
          </>
        ) : (
          <>
            <Text style={body}>
              {panel === 'export' ? 'Copy this JSON to the other host' : 'Paste settings JSON'}
            </Text>
            <TextInput
              accessibilityLabel="Settings JSON"
              multiline
              editable={panel === 'import' && !busy}
              value={raw}
              onChangeText={setRaw}
              autoCapitalize="none"
              autoCorrect={false}
              style={[fieldStyle(theme), { height: 112, textAlignVertical: 'top' }]}
            />
            <View style={row}>
              {panel === 'import' && canTransferFiles ? (
                <Action
                  theme={theme}
                  label="Choose file"
                  flushLeft
                  icon="FileJson"
                  disabled={busy}
                  onPress={async () => {
                    setBusy(true);
                    try {
                      const text = await readJsonFile(transferLimit);
                      if (text !== undefined) review(text);
                    } catch {
                      setError('Choose a UTF-8 JSON file up to 512 KB.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              ) : null}
              <Action
                theme={theme}
                label={panel === 'export' ? 'Done' : 'Cancel'}
                disabled={busy}
                onPress={reset}
              />
              {panel === 'import' ? (
                <Action
                  theme={theme}
                  primary
                  label="Review import"
                  disabled={busy || !raw.trim()}
                  onPress={() => review(raw)}
                />
              ) : null}
            </View>
          </>
        )}
        {error ? (
          <Feedback theme={theme} kind="error">
            {error}
          </Feedback>
        ) : null}
        {notice ? (
          <Feedback theme={theme} kind="success">
            {notice}
          </Feedback>
        ) : null}
      </View>
    </View>
  );
}
