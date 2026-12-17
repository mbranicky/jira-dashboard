import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { useQuery, useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query';
import { useRpc } from '@getpaseo/plugin/client';
import { readBoard } from '../shared/contracts';

function subscribe(listener: () => void) {
  const subscription = AppState?.addEventListener('change', listener);
  return () => subscription?.remove();
}
const active = () => !AppState?.currentState || AppState.currentState === 'active';
export function useAppActive() {
  return useSyncExternalStore(subscribe, active, active);
}

// RPCs already dispatched to the host cannot be canceled. A write during a read
// needs one subsequent read, even when several issues changed in the meantime.
const pending = new WeakSet<object>();
export function refreshAfterChange(cache: QueryClient, key: QueryKey) {
  for (const query of cache.getQueryCache().findAll({ queryKey: key })) {
    if (pending.has(query)) continue;
    const refresh = () => {
      pending.delete(query);
      if (cache.getQueryCache().get(query.queryHash) === query)
        void cache.invalidateQueries(
          { queryKey: query.queryKey, exact: true },
          { cancelRefetch: false },
        );
    };
    // Dashboard and workspace panels may observe the same receipt in one turn.
    pending.add(query);
    if (query.state.fetchStatus === 'fetching' && query.promise) {
      void query.promise.then(refresh, refresh);
    } else queueMicrotask(refresh);
  }
}

export function useBoardRefresh(
  hostId: string,
  boardKey: string,
  revision: string,
  sprint: number | undefined,
  enabled: boolean,
  seconds: number,
) {
  const rpc = useRpc(readBoard);
  const cache = useQueryClient();
  const visible = useAppActive();
  const polling = enabled && visible;
  const key = ['jira-board', hostId, revision, boardKey, sprint];
  const interval = seconds * 1000;
  // Each transport exposes different sanitized errors. Back off on all failed
  // polls so even failures without an HTTP status respect the same limit.
  const schedule = useMemo(
    () => ({ delay: interval }),
    [hostId, boardKey, revision, sprint, interval],
  );
  const board = useQuery({
    queryKey: key,
    queryFn: async () => {
      try {
        const value = await rpc(sprint ? { sprintId: sprint } : {});
        schedule.delay = interval;
        return value;
      } catch (error) {
        schedule.delay = Math.min(schedule.delay * 2, Math.max(interval, 15 * 60_000));
        throw error;
      }
    },
    enabled: polling,
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });
  // Schedule from completion so slow RPCs never overlap and a brief trip to
  // Settings or the background doesn't restart the user's entire interval.
  const nextAt = (board.isError ? board.errorUpdatedAt : board.dataUpdatedAt) + schedule.delay;
  const { fetchStatus, refetch } = board;
  useEffect(() => {
    if (!polling || fetchStatus !== 'idle') return;
    const timer = setTimeout(
      () => void refetch({ cancelRefetch: false }),
      Math.max(0, nextAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [polling, fetchStatus, nextAt, refetch]);
  return { board, afterStart: () => refreshAfterChange(cache, key), nextAt };
}
