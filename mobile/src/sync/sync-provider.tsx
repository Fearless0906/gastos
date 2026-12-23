import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNetworkState } from 'expo-network';
import { useSQLiteContext } from 'expo-sqlite';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';

import { useSession } from '@/auth/session-provider';
import {
  countPendingChanges,
  getCurrentOwnerId,
  getLastSyncAt,
  getLastSyncError,
} from '@/db/migrate';
import { listSyncConflicts } from '@/db/sync-store';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import { queryKeys } from '@/lib/query-keys';
import { syncNow } from '@/lib/sync';

type SyncContextValue = {
  syncing: boolean;
  pendingCount: number;
  lastSyncAt: string | null;
  lastError: string | null;
  conflictCount: number;
  refreshStatus: () => Promise<void>;
  syncNow: () => Promise<void>;
};

const SyncContext = createContext<SyncContextValue | null>(null);

export function SyncProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const { user } = useSession();
  const network = useNetworkState();
  const invalidate = useInvalidateLedger();
  const client = useQueryClient();
  const wasOffline = useRef(false);
  const startedForUser = useRef<string | null>(null);

  const statusQuery = useQuery({
    queryKey: queryKeys.syncStatus,
    queryFn: async () => {
      const owner = await getCurrentOwnerId(db);
      return {
        pendingCount: await countPendingChanges(db, owner),
        lastSyncAt: await getLastSyncAt(db),
        lastError: await getLastSyncError(db),
        conflictCount: (await listSyncConflicts(db)).length,
      };
    },
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      if (!user) {
        return;
      }
      await syncNow(db);
    },
    onSettled: async () => {
      await invalidate();
      await client.invalidateQueries({ queryKey: queryKeys.syncStatus });
    },
  });

  const refreshStatus = useCallback(async () => {
    await client.invalidateQueries({ queryKey: queryKeys.syncStatus });
  }, [client]);

  const runSync = useCallback(async () => {
    await syncMutation.mutateAsync();
  }, [syncMutation]);

  useEffect(() => {
    if (!user) {
      startedForUser.current = null;
      return;
    }
    if (startedForUser.current === user.id) {
      return;
    }
    startedForUser.current = user.id;
    void syncMutation.mutateAsync();
  }, [syncMutation, user]);

  useEffect(() => {
    const offline = network.isConnected === false || network.isInternetReachable === false;
    if (wasOffline.current && !offline && user) {
      void syncMutation.mutateAsync();
    }
    wasOffline.current = offline;
  }, [network.isConnected, network.isInternetReachable, syncMutation, user]);

  const value = useMemo<SyncContextValue>(
    () => ({
      syncing: syncMutation.isPending,
      pendingCount: statusQuery.data?.pendingCount ?? 0,
      lastSyncAt: statusQuery.data?.lastSyncAt ?? null,
      lastError: statusQuery.data?.lastError ?? null,
      conflictCount: statusQuery.data?.conflictCount ?? 0,
      refreshStatus,
      syncNow: runSync,
    }),
    [refreshStatus, runSync, statusQuery.data, syncMutation.isPending],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSyncStatus(): SyncContextValue {
  const value = useContext(SyncContext);
  if (!value) {
    throw new Error('SyncProvider is missing.');
  }
  return value;
}
