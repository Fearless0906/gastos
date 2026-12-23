import type { SQLiteDatabase } from 'expo-sqlite';

import {
  getLastSyncCursor,
  setLastSyncCursor,
  setLastSyncError,
} from '@/db/migrate';
import {
  applyPulledChanges,
  collectPendingChanges,
  dropDuplicateUnsyncedStarterCategories,
  markPushedRowsSynced,
  type SyncPullPayload,
} from '@/db/sync-store';
import { apiRequest } from '@/lib/api';
import { getAccessToken } from '@/lib/token-store';

export type SyncResult = {
  overwritten: number;
};

let inFlight: Promise<SyncResult> | null = null;

async function pull(since: string | null): Promise<SyncPullPayload> {
  const query = since ? `?since=${encodeURIComponent(since)}` : '';
  return apiRequest<SyncPullPayload>(`/api/sync/${query}`);
}

export async function syncNow(db: SQLiteDatabase): Promise<SyncResult> {
  if (inFlight) {
    return inFlight;
  }
  inFlight = (async () => {
    const token = await getAccessToken();
    if (!token) {
      return { overwritten: 0 };
    }
    try {
      const cursor = await getLastSyncCursor(db);
      const pulled = await pull(cursor);
      const overwritten = await applyPulledChanges(db, pulled);
      await dropDuplicateUnsyncedStarterCategories(db);
      const pending = await collectPendingChanges(db);
      const pushed = await apiRequest<SyncPullPayload>('/api/sync/', {
        method: 'POST',
        body: pending,
      });
      await markPushedRowsSynced(db, pushed);
      const afterPush = await pull(pulled.synced_at);
      await applyPulledChanges(db, afterPush);
      await setLastSyncCursor(db, afterPush.synced_at);
      await setLastSyncError(db, null);
      return { overwritten };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Sync failed. Local changes are still on this device.';
      await setLastSyncError(db, message);
      throw error;
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}
