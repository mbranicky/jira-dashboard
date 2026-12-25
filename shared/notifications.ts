import { defineSettings } from '@getpaseo/plugin';
import { z } from 'zod';

export const notificationCategories = {
  input: 'Needs input',
  failure: 'Failed',
  review: 'Awaiting inspection',
} as const;
export type Category = keyof typeof notificationCategories;
export const notificationSettings = defineSettings({
  id: 'attention-notifications',
  version: 1,
  scope: 'host',
  schema: z.object({
    input: z.boolean().default(false),
    failure: z.boolean().default(false),
    review: z.boolean().default(false),
  }),
});
