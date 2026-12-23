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
import { useGastos } from '@/theme/use-gastos';

export function StatusBanners() {
  const db = useSQLiteContext();
  const offline = useOffline();
  const sync = useSyncStatus();
  const { user } = useSession();
  const { colors } = useGastos();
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
  const conflictCount = statusQuery.data?.conflictCount ?? sync.conflictCount;

  let syncLabel: string | null = null;
  if (user && sync.syncing) {
    syncLabel = 'Syncing…';
  } else if (user && lastError) {
    syncLabel = 'Sync failed. Changes stay on this device.';
  } else if (user && pendingCount > 0) {
    syncLabel = `${pendingCount} change${pendingCount === 1 ? '' : 's'} waiting to sync`;
  }

  if (!offline && !syncLabel && conflictCount === 0) {
    return null;
  }

  return (
    <View>
      <OfflineBanner visible={offline} />
      {syncLabel ? (
        <View style={{ backgroundColor: colors.card, paddingHorizontal: 16, paddingVertical: 8 }}>
          <Text style={{ textAlign: 'center', color: colors.ink, fontSize: 13 }}>{syncLabel}</Text>
        </View>
      ) : null}
      {conflictCount > 0 ? (
        <View style={{ backgroundColor: colors.goldSoft, paddingHorizontal: 16, paddingVertical: 8 }}>
          <Text style={{ textAlign: 'center', color: colors.ink, fontSize: 13 }}>
            A local change was overwritten by a newer copy already received by the server.
          </Text>
          <Pressable
            onPress={async () => {
              await clearSyncConflicts(db);
              await sync.refreshStatus();
            }}
            style={{ marginTop: 4, alignItems: 'center' }}>
            <Text style={{ color: colors.ink, fontWeight: '700', fontSize: 13 }}>Dismiss</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
