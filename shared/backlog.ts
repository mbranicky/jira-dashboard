import { defineRpc } from '@getpaseo/plugin';
import { z } from 'zod';
import { issueSchema } from './contracts';
import { boardFiltersSchema } from './board-filters';

export const backlogIssue = issueSchema.extend({
  assignee: z.string().nullable(),
  points: z.number().nullable(),
  updated: z.string().nullish(),
});
export const backlogOrder = z.object({
  sort: z.enum(['jira', 'priority', 'key', 'assignee', 'updated']).default('jira'),
});
export type BacklogSort = z.infer<typeof backlogOrder>['sort'];
const query = backlogOrder.extend({
  search: z.string().trim().max(180),
  mine: z.boolean(),
  filters: boardFiltersSchema.omit({ activity: true }),
});
const cursor = z.union([z.string().min(1).max(8192), z.number().int().nonnegative()]);
export const backlogPage = z.object({
  issues: z.array(backlogIssue),
  next: cursor.nullable(),
  total: z.number().nonnegative().optional(),
  checkedAt: z.string(),
});
export const readBacklog = defineRpc({
  name: 'board.backlog',
  input: z.object({ revision: z.string(), query, cursor: cursor.optional() }),
  output: backlogPage,
});
export type BacklogQuery = z.infer<typeof query>;
export type BacklogIssue = z.infer<typeof backlogIssue>;
export type BacklogPage = z.infer<typeof backlogPage>;
