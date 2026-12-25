import { z } from 'zod';
import {
  connectionSchema,
  dashboardPreferencesSchema,
  mappingFormSchema,
  mappingSchema,
  mappingsSchema,
  type Connection,
  type Mapping,
} from './contracts';
import { boardFiltersSchema, savedViewSchema } from './board-filters';
import { canonicalBoardUrl, savedBoardSchema } from './saved-boards';

export const transferLimit = 512 * 1024;
export const sections = {
  mappings: 'Project mappings',
  boards: 'Saved boards',
  views: 'Saved views',
} as const;
export type Section = keyof typeof sections;
export type HostSettings = {
  connection: Connection;
  mappings: Mapping[];
  dashboard: z.infer<typeof dashboardPreferencesSchema>;
};
const envelope = {
  format: z.literal('jira-sprint-workspace'),
  version: z.literal(1),
  site: z.string(),
};
const view = savedViewSchema
  .omit({ id: true })
  .extend({ filters: boardFiltersSchema.strict() })
  .strict();
const transfer = z.discriminatedUnion('section', [
  z.strictObject({
    ...envelope,
    section: z.literal('boards'),
    items: z.array(savedBoardSchema.strict()).min(1).max(20),
  }),
  z.strictObject({
    ...envelope,
    section: z.literal('views'),
    items: z
      .array(z.strictObject({ board: z.string(), view }))
      .min(1)
      .max(600),
  }),
  z.strictObject({
    ...envelope,
    section: z.literal('mappings'),
    items: z.array(mappingSchema.strict()).min(1).max(200),
  }),
]);
export type Transfer = z.infer<typeof transfer>;
export type ImportMode = 'merge' | 'replace';
export function siteFor(url: string) {
  return new URL(canonicalBoardUrl(url)).origin;
}
function siteBoard(url: string, site: string) {
  const key = canonicalBoardUrl(url);
  if (siteFor(key) !== site || key !== url)
    throw Error('Use canonical board URLs on the connected Jira site.');
  return key;
}
function onSite(url: string, site: string) {
  try {
    return siteFor(url) === site;
  } catch {
    return false;
  }
}
const mappingKey = (m: Mapping) => JSON.stringify([m.jiraProjectKey, m.paseoProjectId]);
const viewKey = (row: { board: string; view: { name: string } }) =>
  JSON.stringify([row.board, row.view.name.toLowerCase()]);
// Each document updates one versioned Paseo settings store. Never serialize a connection,
// local layout IDs, personal preferences, drafts, or an entire settings snapshot.
export function exportSettings(section: Section, current: HostSettings) {
  const site = siteFor(current.connection.boardUrl);
  const items =
    section === 'boards'
      ? current.connection.savedBoards
          .filter((b) => onSite(b.url, site))
          .map((b) => ({ name: b.name, url: canonicalBoardUrl(b.url) }))
      : section === 'views'
        ? Object.entries(current.dashboard.viewsByBoard)
            .filter(([url]) => onSite(url, site))
            .flatMap(([board, views]) =>
              views.map(({ name, search, filters }) => ({
                board: canonicalBoardUrl(board),
                view: { name, search, filters: boardFiltersSchema.parse(filters) },
              })),
            )
        : current.mappings.map((m) => mappingSchema.parse(m));
  if (!items.length)
    throw Error('There are no saved ' + sections[section].toLowerCase() + ' to export.');
  const raw = JSON.stringify(
    { format: 'jira-sprint-workspace', version: 1, site, section, items },
    null,
    2,
  );
  parseTransfer(raw, current.connection.boardUrl);
  return raw;
}
export function parseTransfer(raw: string, boardUrl: string) {
  if (raw.length > transferLimit) throw Error('Choose a smaller settings file.');
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw Error('Enter a JSON settings export.');
  }
  if (value && typeof value === 'object' && 'version' in value && value.version !== 1)
    throw Error('Unsupported settings version. Choose a version 1 export.');
  const parsed = transfer.safeParse(value);
  if (!parsed.success)
    throw Error('Incomplete or unsupported settings. Check the export and try again.');
  const data = parsed.data;
  if (siteFor(boardUrl) !== data.site) throw Error('This export belongs to a different Jira site.');
  const ids =
    data.section === 'boards'
      ? data.items.map((b) => siteBoard(b.url, data.site))
      : data.section === 'views'
        ? data.items.map((row) => {
            siteBoard(row.board, data.site);
            return viewKey(row);
          })
        : data.items.map(mappingKey);
  if (new Set(ids).size !== ids.length) throw Error('The export contains duplicate entries.');
  if (data.section === 'mappings' && !mappingFormSchema.safeParse({ items: data.items }).success)
    throw Error('Complete mapping names, providers and isolation settings before transferring.');
  return data;
}
export type Destination = { projectId: string; name: string };
export type Catalog = { projects: Destination[]; providers: string[] };
function combine<T>(existing: T[], incoming: T[], key: (item: T) => string, mode: ImportMode) {
  const keys = new Set(existing.map(key));
  const added = mode === 'merge' ? incoming.filter((item) => !keys.has(key(item))) : incoming;
  return {
    next: mode === 'merge' ? [...existing, ...added] : added,
    added: added.length,
    skipped: incoming.length - added.length,
    removed: mode === 'merge' ? 0 : existing.length,
  };
}
export function previewTransfer(
  data: Transfer,
  current: HostSettings,
  mode: ImportMode,
  catalog: Catalog,
  targets: Record<string, string>,
) {
  if (siteFor(current.connection.boardUrl) !== data.site)
    throw Error('The connected Jira site changed. Review the export again.');
  if (data.section === 'boards') {
    const boards = current.connection.savedBoards;
    const { next, ...counts } = combine(
      boards.filter((b) => onSite(b.url, data.site)),
      data.items,
      (b) => canonicalBoardUrl(b.url),
      mode,
    );
    const savedBoards = [...boards.filter((b) => !onSite(b.url, data.site)), ...next];
    if (savedBoards.length > 20) throw Error('This would exceed the limit of 20 saved boards.');
    return {
      section: data.section,
      ...counts,
      value: connectionSchema.parse({ ...current.connection, savedBoards }),
    };
  }
  if (data.section === 'views') {
    const viewsByBoard = { ...current.dashboard.viewsByBoard };
    const existing = Object.entries(viewsByBoard)
      .filter(([key]) => onSite(key, data.site))
      .flatMap(([board, views]) => views.map((view) => ({ board, view })));
    const { next, ...counts } = combine(existing, data.items, viewKey, mode);
    for (const key of Object.keys(viewsByBoard))
      if (onSite(key, data.site)) delete viewsByBoard[key];
    for (const { board, view } of next) {
      const views = (viewsByBoard[board] ??= []);
      if (views.length >= 30) throw Error('A board can have up to 30 saved views.');
      views.push(view);
    }
    return {
      section: data.section,
      ...counts,
      value: dashboardPreferencesSchema.parse({ ...current.dashboard, viewsByBoard }),
    };
  }
  const incoming = data.items.map((m) => {
    const id = Object.hasOwn(targets, m.paseoProjectId)
      ? targets[m.paseoProjectId]
      : m.paseoProjectId;
    if (!catalog.projects.some((p) => p.projectId === id))
      throw Error('Choose a local project for each missing destination.');
    if (!catalog.providers.includes(m.provider.split('/')[0]))
      throw Error(
        'A provider is unavailable on this host. Install it or change the source mapping.',
      );
    return { ...m, paseoProjectId: id };
  });
  if (!mappingFormSchema.safeParse({ items: incoming }).success)
    throw Error('Choose distinct destinations for each Jira project.');
  const { next, ...counts } = combine(current.mappings, incoming, mappingKey, mode);
  const result = mappingsSchema.safeParse({ items: next });
  if (!result.success)
    throw Error(
      'Two destinations would be preferred for one Jira project. Clear one preference first.',
    );
  return { section: data.section, ...counts, value: result.data };
}
