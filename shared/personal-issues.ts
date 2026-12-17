import { z } from 'zod';
import { createDeviceStore } from './display-preferences';
import type { DraftStorage } from './comment-drafts';
import { relationshipSchema } from './relationships';
const keys = z.array(relationshipSchema.shape.key);
const personal = z.object({ pins: keys.default([]), recent: keys.max(20).default([]) });
export function createPersonalIssues(storage: () => DraftStorage | undefined) {
  const store = createDeviceStore(storage, personal, (scope) => 'jira-personal:v1:' + scope);
  return {
    ...store,
    change(scope: string, action: 'visit' | 'pin' | 'remove' | 'clear', key: string) {
      const { pins, recent } = store.read(scope).values;
      const without = recent.filter((k) => k !== key);
      if (action === 'visit' && recent[0] === key) return;
      store.update(scope, {
        pins:
          action !== 'pin'
            ? pins
            : pins.includes(key)
              ? pins.filter((k) => k !== key)
              : [key, ...pins],
        recent:
          action === 'clear'
            ? []
            : action === 'pin'
              ? recent
              : action === 'remove'
                ? without
                : [key, ...without].slice(0, 20),
      });
    },
  };
}
