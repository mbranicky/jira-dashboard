import { z } from 'zod';
import type { DraftStorage } from './comment-drafts';
export const displayPreferencesSchema = z.object({
  density: z.enum(['compact', 'comfortable']).default('compact'),
  columnWidth: z.union([z.literal(260), z.literal(300), z.literal(360)]).default(300),
  showParent: z.boolean().default(true),
  showTags: z.boolean().default(true),
});
export type DisplayPreferences = z.infer<typeof displayPreferencesSchema>;
export const defaultDisplayPreferences = displayPreferencesSchema.parse({});
export const displayStorageKey = (host: string) =>
  `paseo-jira-sprint-workspace:display:v1:${encodeURIComponent(host)}`;

export function createDisplayStore(storage: () => DraftStorage | undefined) {
  return createDeviceStore(storage, displayPreferencesSchema, displayStorageKey);
}

export function createDeviceStore<T>(
  storage: () => DraftStorage | undefined,
  schema: z.ZodType<T>,
  storageKey: (scope: string) => string,
) {
  type Snapshot = { values: T; durable: boolean };
  const defaults = schema.parse({});
  const cache = new Map<string, Snapshot>();
  const listeners = new Set<() => void>();
  return {
    read(host: string): Snapshot {
      const cached = cache.get(host);
      if (cached) return cached;
      let values = defaults,
        durable = false;
      try {
        const target = storage();
        durable = !!target;
        const raw = target?.getItem(storageKey(host));
        if (raw) {
          const parsed = schema.safeParse(JSON.parse(raw));
          if (parsed.success) values = parsed.data;
        }
      } catch {}
      const snapshot = { values, durable };
      cache.set(host, snapshot);
      return snapshot;
    },
    update(host: string, values: T) {
      const parsed = schema.parse(values);
      let durable = false;
      try {
        const target = storage();
        if (target) {
          target.setItem(storageKey(host), JSON.stringify(parsed));
          durable = true;
        }
      } catch {}
      cache.set(host, { values: parsed, durable });
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
