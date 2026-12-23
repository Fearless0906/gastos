import type { SQLiteDatabase } from 'expo-sqlite';

import { DATABASE_VERSION, SCHEMA_SQL, SCHEMA_V2_SQL } from '@/db/schema';
import { createId } from '@/lib/ids';
import { nowIso } from '@/lib/manila';
import { STARTER_EXPENSE_CATEGORIES } from '@/lib/seed';

const LOCAL_OWNER_KEY = 'local_owner_id';
const CURRENT_OWNER_KEY = 'current_owner_id';
const SIGNED_IN_EMAIL_KEY = 'signed_in_email';
const LAST_SYNC_CURSOR_KEY = 'last_sync_cursor';
const LAST_SYNC_AT_KEY = 'last_sync_at';
const LAST_SYNC_ERROR_KEY = 'last_sync_error';

export async function getPreference(db: SQLiteDatabase, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM preferences WHERE key = ?',
    key,
  );
  return row?.value ?? null;
}

export async function setPreference(db: SQLiteDatabase, key: string, value: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}

export async function deletePreference(db: SQLiteDatabase, key: string): Promise<void> {
  await db.runAsync('DELETE FROM preferences WHERE key = ?', key);
}

export async function ensureLocalOwner(db: SQLiteDatabase): Promise<string> {
  const existing = await getPreference(db, LOCAL_OWNER_KEY);
  if (existing) {
    return existing;
  }
  const owner = createId();
  await setPreference(db, LOCAL_OWNER_KEY, owner);
  return owner;
}

export async function getCurrentOwnerId(db: SQLiteDatabase): Promise<string> {
  const current = await getPreference(db, CURRENT_OWNER_KEY);
  if (current) {
    return current;
  }
  const local = await ensureLocalOwner(db);
  await setPreference(db, CURRENT_OWNER_KEY, local);
  return local;
}

export async function seedStarterCategories(db: SQLiteDatabase, owner: string): Promise<void> {
  const existing = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM categories WHERE owner = ?',
    owner,
  );
  if ((existing?.count ?? 0) > 0) {
    return;
  }
  const timestamp = nowIso();
  for (const category of STARTER_EXPENSE_CATEGORIES) {
    await db.runAsync(
      `INSERT INTO categories (
        id, owner, name, icon, color, type, created_at, updated_at, deleted_at, sync_status, last_synced_at
      ) VALUES (?, ?, ?, ?, ?, 'expense', ?, ?, NULL, 'pending', NULL)`,
      createId(),
      owner,
      category.name,
      category.icon,
      category.color,
      timestamp,
      timestamp,
    );
  }
}

const OWNED_TABLES = [
  'accounts',
  'categories',
  'transactions',
  'budgets',
  'recurring_transactions',
] as const;

export async function assignOwnerRows(
  db: SQLiteDatabase,
  fromOwner: string,
  toOwner: string,
): Promise<void> {
  if (fromOwner === toOwner) {
    return;
  }
  for (const table of OWNED_TABLES) {
    await db.runAsync(`UPDATE ${table} SET owner = ? WHERE owner = ?`, toOwner, fromOwner);
  }
}

export async function countPendingChanges(db: SQLiteDatabase, owner: string): Promise<number> {
  let total = 0;
  for (const table of OWNED_TABLES) {
    const row = await db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) as count FROM ${table} WHERE owner = ? AND sync_status = 'pending'`,
      owner,
    );
    total += row?.count ?? 0;
  }
  return total;
}

export async function activateSignedInUser(
  db: SQLiteDatabase,
  userId: string,
  email: string,
): Promise<{ assignedLocalRecords: boolean; previousPending: number }> {
  const localOwner = await ensureLocalOwner(db);
  const currentOwner = await getCurrentOwnerId(db);
  let assignedLocalRecords = false;
  let previousPending = 0;

  if (currentOwner === localOwner) {
    await assignOwnerRows(db, localOwner, userId);
    assignedLocalRecords = true;
  } else if (currentOwner !== userId) {
    previousPending = await countPendingChanges(db, currentOwner);
  }

  await setPreference(db, CURRENT_OWNER_KEY, userId);
  await setPreference(db, SIGNED_IN_EMAIL_KEY, email);
  await seedStarterCategories(db, userId);
  return { assignedLocalRecords, previousPending };
}

export async function signedInEmail(db: SQLiteDatabase): Promise<string | null> {
  return getPreference(db, SIGNED_IN_EMAIL_KEY);
}

export async function getLastSyncCursor(db: SQLiteDatabase): Promise<string | null> {
  return getPreference(db, LAST_SYNC_CURSOR_KEY);
}

export async function setLastSyncCursor(db: SQLiteDatabase, value: string): Promise<void> {
  await setPreference(db, LAST_SYNC_CURSOR_KEY, value);
  await setPreference(db, LAST_SYNC_AT_KEY, value);
}

export async function getLastSyncAt(db: SQLiteDatabase): Promise<string | null> {
  return getPreference(db, LAST_SYNC_AT_KEY);
}

export async function getLastSyncError(db: SQLiteDatabase): Promise<string | null> {
  return getPreference(db, LAST_SYNC_ERROR_KEY);
}

export async function setLastSyncError(db: SQLiteDatabase, value: string | null): Promise<void> {
  if (value === null) {
    await deletePreference(db, LAST_SYNC_ERROR_KEY);
    return;
  }
  await setPreference(db, LAST_SYNC_ERROR_KEY, value);
}

export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (versionRow === null) {
    throw new Error('Could not read the database schema version.');
  }
  if (versionRow.user_version > DATABASE_VERSION) {
    throw new Error('This database is newer than the app supports.');
  }
  if (versionRow.user_version < 1) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(SCHEMA_SQL);
      await db.execAsync('PRAGMA user_version = 1');
    });
  }
  if (versionRow.user_version < 2) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(SCHEMA_V2_SQL);
      await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
    });
  }
  const owner = await getCurrentOwnerId(db);
  await seedStarterCategories(db, owner);
}

export {
  CURRENT_OWNER_KEY,
  LAST_SYNC_AT_KEY,
  LAST_SYNC_CURSOR_KEY,
  LOCAL_OWNER_KEY,
  SIGNED_IN_EMAIL_KEY,
};
