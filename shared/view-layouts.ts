import { z } from 'zod';
import { organizationSchema, sizingSchema, type Organization } from './board-organization';
import { createDeviceStore, type DisplayPreferences } from './display-preferences';
import type { DraftStorage } from './comment-drafts';

const layoutSchema = organizationSchema.extend({ sizing: sizingSchema });
export type ViewLayout = z.infer<typeof layoutSchema>;
const layoutsSchema = z.object({ layouts: z.record(z.string().uuid(), layoutSchema).default({}) });
export function createViewLayoutStore(storage: () => DraftStorage | undefined) {
  return createDeviceStore(storage, layoutsSchema, (scope) => 'jira-view-layouts:v1:' + scope);
}
export function captureLayout(
  organization: Organization,
  display: DisplayPreferences,
  columnKeys: string[],
): ViewLayout {
  return {
    sort: organization.sort,
    collapsed: organization.collapsed.filter((key) => columnKeys.includes(key)),
    sizing: sizingSchema.parse(display),
  };
}
export function restoreLayout(layout: ViewLayout, columnKeys: string[]): Organization {
  return { ...layout, collapsed: layout.collapsed.filter((key) => columnKeys.includes(key)) };
}
