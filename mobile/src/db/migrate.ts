import type { SQLiteDatabase } from 'expo-sqlite';

import { DATABASE_VERSION, SCHEMA_SQL } from '@/db/schema';
import { createId } from '@/lib/ids';
import { nowIso } from '@/lib/manila';
import { STARTER_EXPENSE_CATEGORIES } from '@/lib/seed';

const OWNER_KEY = 'local_owner_id';

async function getPreference(db: SQLiteDatabase, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM preferences WHERE key = ?',
    key,
  );
  return row?.value ?? null;
}

async function setPreference(db: SQLiteDatabase, key: string, value: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO preferences (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}

export async function ensureLocalOwner(db: SQLiteDatabase): Promise<string> {
  const existing = await getPreference(db, OWNER_KEY);
  if (existing) {
    return existing;
  }
  const owner = createId();
  await setPreference(db, OWNER_KEY, owner);
  return owner;
}

async function seedStarterCategories(db: SQLiteDatabase, owner: string): Promise<void> {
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

export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (versionRow === null) {
    throw new Error('Could not read the database schema version.');
  }
  if (versionRow.user_version > DATABASE_VERSION) {
    throw new Error('This database is newer than the app supports.');
  }
  if (versionRow.user_version < DATABASE_VERSION) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(SCHEMA_SQL);
      await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
    });
  }
  const owner = await ensureLocalOwner(db);
  await seedStarterCategories(db, owner);
}

export { getPreference, setPreference };
