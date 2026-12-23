export type LocalSyncRow = {
  sync_status: 'pending' | 'synced';
  last_synced_at: string | null;
};

export function timestampMs(value: string): number {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) {
    throw new Error('Timestamp must be ISO-8601.');
  }
  return parsed;
}

export function serverChangedSinceLastSync(
  lastSyncedAt: string | null,
  serverUpdatedAt: string,
): boolean {
  if (!lastSyncedAt) {
    return true;
  }
  return timestampMs(serverUpdatedAt) > timestampMs(lastSyncedAt);
}

export function shouldApplyServerRow(
  local: LocalSyncRow | null,
  serverUpdatedAt: string,
): 'insert' | 'apply' | 'keep-pending' | 'overwrite-pending' {
  if (!local) {
    return 'insert';
  }
  if (local.sync_status !== 'pending') {
    return 'apply';
  }
  if (!local.last_synced_at) {
    return 'keep-pending';
  }
  if (serverChangedSinceLastSync(local.last_synced_at, serverUpdatedAt)) {
    return 'overwrite-pending';
  }
  return 'keep-pending';
}
