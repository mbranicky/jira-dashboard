import { defineRpc } from '@getpaseo/plugin';
import { z } from 'zod';
import { relationshipSchema } from './relationships';
export const historyCursor = z
  .string()
  .min(1)
  .max(8192)
  .regex(/^[^\s\x00-\x1f]+$/);
export const historyEntry = z.object({
  id: z.string(),
  actor: z.string(),
  created: z.string(),
  changes: z.array(z.object({ field: z.string(), before: z.string(), after: z.string() })),
});
export type HistoryEntry = z.infer<typeof historyEntry>;
export const listHistory = defineRpc({
  name: 'issue.history',
  input: z.object({
    key: relationshipSchema.shape.key,
    revision: z.string(),
    cursor: historyCursor.optional(),
  }),
  output: z.object({
    entries: z.array(historyEntry),
    next: historyCursor.optional(),
    partial: z.boolean(),
  }),
});
export function orderedHistory(entries: HistoryEntry[]) {
  return [...entries].sort(
    (a, b) => Date.parse(a.created) - Date.parse(b.created) || a.id.localeCompare(b.id),
  );
}
