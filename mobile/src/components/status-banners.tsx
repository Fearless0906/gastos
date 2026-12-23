import { useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, Text, View } from 'react-native';

import { OfflineBanner } from '@/components/screen-state';
import {
  countPendingChanges,
  getCurrentOwnerId,
  getLastSyncAt,
  getLastSyncError,
} from '@/db/migrate';
import { clearSyncConflicts, listSyncConflicts } from '@/db/sync-store';
import { useOffline } from '@/hooks/use-offline';
import { queryKeys } from '@/lib/query-keys';
import { useSession } from '@/auth/session-provider';
import { useSyncStatus } from '@/sync/sync-provider';

export function StatusBanners() {
  const db = useSQLiteContext();
  const offline = useOffline();
  const sync = useSyncStatus();
  const { user } = useSession();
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

  const pendingCount = statusQuery.data?.pendingCount ?? sync.pendingCount;
  const lastError = statusQuery.data?.lastError ?? sync.lastError;
  const lastSyncAt = statusQuery.data?.lastSyncAt ?? sync.lastSyncAt;
  const conflictCount = statusQuery.data?.conflictCount ?? sync.conflictCount;

  let syncLabel = 'Saved on this device';
  if (!user) {
    syncLabel =
      pendingCount > 0
        ? `${pendingCount} change${pendingCount === 1 ? '' : 's'} saved on this device`
        : 'Saved on this device';
  } else if (sync.syncing) {
    syncLabel = 'Syncing…';
  } else if (lastError) {
    syncLabel = 'Sync failed. Changes stay on this device.';
  } else if (pendingCount > 0) {
    syncLabel = `${pendingCount} change${pendingCount === 1 ? '' : 's'} waiting to sync`;
  } else if (lastSyncAt) {
    syncLabel = 'Synced';
  }

  return (
    <View>
      <OfflineBanner visible={offline} />
      <View className="bg-ink-100 px-4 py-2 dark:bg-ink-700">
        <Text className="text-center text-sm text-ink-900 dark:text-ink-50">{syncLabel}</Text>
      </View>
      {conflictCount > 0 ? (
        <View className="bg-ink-100 px-4 py-2 dark:bg-ink-700">
          <Text className="text-center text-sm text-ink-900 dark:text-ink-50">
            A local change was overwritten by a newer copy already received by the server.
          </Text>
          <Pressable
            onPress={async () => {
              await clearSyncConflicts(db);
              await sync.refreshStatus();
            }}
            className="mt-1 items-center">
            <Text className="text-sm font-semibold text-peso dark:text-peso-dark">Dismiss</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
