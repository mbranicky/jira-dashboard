import type { Board, Connection } from '../shared/contracts';

type Read = (config: Connection, sprintId?: number) => Promise<Board>;

// Only dashboard reads may be shared. Transitions and start-work preflights
// must make their own eligibility checks against Jira.
export function createBoardReader(readers: Record<NonNullable<Connection['transport']>, Read>) {
  const pending = new Map<string, Promise<Board>>();
  return async (config: Connection, revision: string, sprintId?: number) => {
    const transport = config.transport ?? 'rest';
    const key = JSON.stringify([revision, transport, config.boardUrl, sprintId]);
    let request = pending.get(key);
    if (!request) {
      request = readers[transport](config, sprintId).finally(() => pending.delete(key));
      pending.set(key, request);
    }
    // Each caller replaces issues with its own operation receipt overlay.
    return { ...(await request) };
  };
}
