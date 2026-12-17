import { defineRpc } from '@getpaseo/plugin';
import { z } from 'zod';

// Discovery rows deliberately lack the sprint, project and status IDs used by board actions.
export const searchCursor = z
  .string()
  .min(1)
  .max(8192)
  .regex(/^[^\s\x00-\x1f]+$/);
export const searchInput = z.object({
  revision: z.string(),
  query: z.string().trim().min(1).max(160),
  project: z.string().trim().max(64),
  cursor: searchCursor.optional(),
});
export const searchPage = z.object({
  issues: z.array(
    z.object({
      key: z.string().regex(/^[A-Z][A-Z0-9_]*-[1-9]\d*$/),
      summary: z.string(),
      status: z.string(),
    }),
  ),
  next: searchCursor.optional(),
});
export type SearchPage = z.infer<typeof searchPage>;
export const searchIssues = defineRpc({
  name: 'issue.search',
  input: searchInput,
  output: searchPage,
});
