import { z } from 'zod';
import type { Issue } from './contracts';
import { activityKey, type WorkspaceActivity } from './workspace-activity';

import { displayPreferencesSchema } from './display-preferences';

export const sizingSchema = displayPreferencesSchema.pick({ density: true, columnWidth: true });
export const organizationSchema = z.object({
  sort: z.enum(['jira', 'priority', 'key', 'activity']).default('jira'),
  sizing: sizingSchema.optional(),
  collapsed: z.array(z.string()).default([]),
});
export type Organization = z.infer<typeof organizationSchema>;

const priorities = [
  ['highest', 'critical', 'blocker'],
  ['high'],
  ['normal', 'medium'],
  ['low'],
  ['lowest'],
];
function priority(issue: Issue) {
  const rank = priorities.findIndex((names) =>
    names.includes(issue.priority?.trim().toLowerCase() ?? ''),
  );
  return rank < 0 ? priorities.length : rank;
}

const keys = new Intl.Collator('en', { numeric: true });
export function sortIssues(
  issues: Issue[],
  sort: Organization['sort'],
  activity?: Record<string, WorkspaceActivity>,
) {
  if (sort === 'jira') return issues;
  function timestamp(issue: Issue) {
    const entry = issue.linkedWorkspace && activity?.[activityKey(issue.linkedWorkspace)];
    return Date.parse(entry?.activityAt ?? entry?.updatedAt ?? '') || 0;
  }
  return [...issues].sort((a, b) => {
    const difference =
      sort === 'priority'
        ? priority(a) - priority(b)
        : sort === 'activity'
          ? timestamp(b) - timestamp(a)
          : 0;
    return difference || keys.compare(a.key, b.key);
  });
}

export function collapseTargets(
  columns: { statusIds: string[] }[],
  columnKeys: string[],
  issues: Issue[],
) {
  const empty: string[] = [],
    finished: string[] = [];
  columns.forEach(({ statusIds }, i) => {
    const members = issues.filter((issue) => statusIds.includes(issue.statusId));
    if (!members.length) empty.push(columnKeys[i]);
    else if (members.every((issue) => issue.statusCategory === 'done'))
      finished.push(columnKeys[i]);
  });
  return { empty, finished };
}
