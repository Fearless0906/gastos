import type { SQLiteDatabase } from 'expo-sqlite';

import { getCurrentOwnerId } from '@/db/migrate';
import {
  centavosToDecimalString,
  decimalStringToCentavos,
  optionalDecimalStringToCentavos,
} from '@/lib/api-money';
import { createId } from '@/lib/ids';
import { nowIso } from '@/lib/manila';
import { isStarterExpenseCategory, matchingSyncedCategoryId } from '@/lib/starter-categories';
import { shouldApplyServerRow } from '@/lib/sync-merge';
import type {
  Account,
  Budget,
  Category,
  RecurringTransaction,
  Transaction,
} from '@/lib/types';

export type SyncConflict = {
  id: string;
  entity: string;
  record_id: string;
  created_at: string;
};

type ServerAccount = {
  id: string;
  name: string;
  type: Account['type'];
  opening_balance: string;
  credit_limit: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type ServerCategory = {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: Category['type'];
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type ServerTransaction = {
  id: string;
  type: Transaction['type'];
  amount: string;
  account: string;
  destination_account: string | null;
  category: string | null;
  date: string;
  note: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type ServerBudget = {
  id: string;
  category: string;
  month: string;
  amount: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type ServerRecurring = {
  id: string;
  amount: string;
  account: string;
  category: string;
  frequency: RecurringTransaction['frequency'];
  next_due_date: string;
  active: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type SyncPullPayload = {
  synced_at: string;
  accounts: ServerAccount[];
  categories: ServerCategory[];
  transactions: ServerTransaction[];
  budgets: ServerBudget[];
  recurring_transactions: ServerRecurring[];
};

async function recordConflict(
  db: SQLiteDatabase,
  entity: string,
  recordId: string,
): Promise<void> {
  await db.runAsync(
    'INSERT INTO sync_conflicts (id, entity, record_id, created_at) VALUES (?, ?, ?, ?)',
    createId(),
    entity,
    recordId,
    nowIso(),
  );
}

export async function listSyncConflicts(db: SQLiteDatabase): Promise<SyncConflict[]> {
  return db.getAllAsync<SyncConflict>(
    'SELECT * FROM sync_conflicts ORDER BY created_at DESC',
  );
}

export async function clearSyncConflicts(db: SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM sync_conflicts');
}

async function localMeta(
  db: SQLiteDatabase,
  table: string,
  id: string,
): Promise<{ sync_status: 'pending' | 'synced'; last_synced_at: string | null } | null> {
  return db.getFirstAsync(
    `SELECT sync_status, last_synced_at FROM ${table} WHERE id = ?`,
    id,
  );
}

export async function applyPulledChanges(
  db: SQLiteDatabase,
  payload: SyncPullPayload,
  force = false,
): Promise<number> {
  const owner = await getCurrentOwnerId(db);
  let overwritten = 0;
  payload = {
    synced_at: payload.synced_at,
    categories: payload.categories ?? [],
    accounts: payload.accounts ?? [],
    transactions: payload.transactions ?? [],
    budgets: payload.budgets ?? [],
    recurring_transactions: payload.recurring_transactions ?? [],
  };

  for (const row of payload.categories) {
    const local = await localMeta(db, 'categories', row.id);
    const decision = force ? 'apply' : shouldApplyServerRow(local, row.updated_at);
    if (decision === 'keep-pending') {
      continue;
    }
    if (decision === 'overwrite-pending') {
      await recordConflict(db, 'category', row.id);
      overwritten += 1;
    }
    await db.runAsync(
      `INSERT INTO categories (
        id, owner, name, icon, color, type, created_at, updated_at, deleted_at, sync_status, last_synced_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced', ?)
      ON CONFLICT(id) DO UPDATE SET
        owner = excluded.owner, name = excluded.name, icon = excluded.icon, color = excluded.color,
        type = excluded.type, created_at = excluded.created_at, updated_at = excluded.updated_at,
        deleted_at = excluded.deleted_at, sync_status = 'synced', last_synced_at = excluded.last_synced_at`,
      row.id,
      owner,
      row.name,
      row.icon,
      row.color,
      row.type,
      row.created_at,
      row.updated_at,
      row.deleted_at,
      row.updated_at,
    );
  }

  for (const row of payload.accounts) {
    const local = await localMeta(db, 'accounts', row.id);
    const decision = force ? 'apply' : shouldApplyServerRow(local, row.updated_at);
    if (decision === 'keep-pending') {
      continue;
    }
    if (decision === 'overwrite-pending') {
      await recordConflict(db, 'account', row.id);
      overwritten += 1;
    }
    await db.runAsync(
      `INSERT INTO accounts (
        id, owner, name, type, opening_balance, credit_limit, created_at, updated_at,
        deleted_at, sync_status, last_synced_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced', ?)
      ON CONFLICT(id) DO UPDATE SET
        owner = excluded.owner, name = excluded.name, type = excluded.type,
        opening_balance = excluded.opening_balance, credit_limit = excluded.credit_limit,
        created_at = excluded.created_at, updated_at = excluded.updated_at,
        deleted_at = excluded.deleted_at, sync_status = 'synced', last_synced_at = excluded.last_synced_at`,
      row.id,
      owner,
      row.name,
      row.type,
      decimalStringToCentavos(row.opening_balance),
      optionalDecimalStringToCentavos(row.credit_limit),
      row.created_at,
      row.updated_at,
      row.deleted_at,
      row.updated_at,
    );
  }

  for (const row of payload.transactions) {
    const local = await localMeta(db, 'transactions', row.id);
    const decision = force ? 'apply' : shouldApplyServerRow(local, row.updated_at);
    if (decision === 'keep-pending') {
      continue;
    }
    if (decision === 'overwrite-pending') {
      await recordConflict(db, 'transaction', row.id);
      overwritten += 1;
    }
    await db.runAsync(
      `INSERT INTO transactions (
        id, owner, type, amount, account, destination_account, category, date, note,
        created_at, updated_at, deleted_at, sync_status, last_synced_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced', ?)
      ON CONFLICT(id) DO UPDATE SET
        owner = excluded.owner, type = excluded.type, amount = excluded.amount,
        account = excluded.account, destination_account = excluded.destination_account,
        category = excluded.category, date = excluded.date, note = excluded.note,
        created_at = excluded.created_at, updated_at = excluded.updated_at,
        deleted_at = excluded.deleted_at, sync_status = 'synced', last_synced_at = excluded.last_synced_at`,
      row.id,
      owner,
      row.type,
      decimalStringToCentavos(row.amount),
      row.account,
      row.destination_account,
      row.category,
      row.date,
      row.note,
      row.created_at,
      row.updated_at,
      row.deleted_at,
      row.updated_at,
    );
  }

  for (const row of payload.budgets) {
    const local = await localMeta(db, 'budgets', row.id);
    const decision = force ? 'apply' : shouldApplyServerRow(local, row.updated_at);
    if (decision === 'keep-pending') {
      continue;
    }
    if (decision === 'overwrite-pending') {
      await recordConflict(db, 'budget', row.id);
      overwritten += 1;
    }
    await db.runAsync(
      `INSERT INTO budgets (
        id, owner, category, month, amount, created_at, updated_at, deleted_at, sync_status, last_synced_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'synced', ?)
      ON CONFLICT(id) DO UPDATE SET
        owner = excluded.owner, category = excluded.category, month = excluded.month,
        amount = excluded.amount, created_at = excluded.created_at, updated_at = excluded.updated_at,
        deleted_at = excluded.deleted_at, sync_status = 'synced', last_synced_at = excluded.last_synced_at`,
      row.id,
      owner,
      row.category,
      row.month,
      decimalStringToCentavos(row.amount),
      row.created_at,
      row.updated_at,
      row.deleted_at,
      row.updated_at,
    );
  }

  for (const row of payload.recurring_transactions) {
    const local = await localMeta(db, 'recurring_transactions', row.id);
    const decision = force ? 'apply' : shouldApplyServerRow(local, row.updated_at);
    if (decision === 'keep-pending') {
      continue;
    }
    if (decision === 'overwrite-pending') {
      await recordConflict(db, 'recurring transaction', row.id);
      overwritten += 1;
    }
    await db.runAsync(
      `INSERT INTO recurring_transactions (
        id, owner, amount, account, category, frequency, next_due_date, active,
        created_at, updated_at, deleted_at, sync_status, last_synced_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced', ?)
      ON CONFLICT(id) DO UPDATE SET
        owner = excluded.owner, amount = excluded.amount, account = excluded.account,
        category = excluded.category, frequency = excluded.frequency,
        next_due_date = excluded.next_due_date, active = excluded.active,
        created_at = excluded.created_at, updated_at = excluded.updated_at,
        deleted_at = excluded.deleted_at, sync_status = 'synced', last_synced_at = excluded.last_synced_at`,
      row.id,
      owner,
      decimalStringToCentavos(row.amount),
      row.account,
      row.category,
      row.frequency,
      row.next_due_date,
      row.active ? 1 : 0,
      row.created_at,
      row.updated_at,
      row.deleted_at,
      row.updated_at,
    );
  }

  return overwritten;
}

export async function collectPendingChanges(db: SQLiteDatabase): Promise<Record<string, unknown>> {
  const owner = await getCurrentOwnerId(db);
  const accounts = await db.getAllAsync<Account>(
    `SELECT * FROM accounts WHERE owner = ? AND sync_status = 'pending'`,
    owner,
  );
  const categories = await db.getAllAsync<Category>(
    `SELECT * FROM categories WHERE owner = ? AND sync_status = 'pending'`,
    owner,
  );
  const transactions = await db.getAllAsync<Transaction>(
    `SELECT * FROM transactions WHERE owner = ? AND sync_status = 'pending'`,
    owner,
  );
  const budgets = await db.getAllAsync<Budget>(
    `SELECT * FROM budgets WHERE owner = ? AND sync_status = 'pending'`,
    owner,
  );
  const recurring = await db.getAllAsync<RecurringTransaction>(
    `SELECT * FROM recurring_transactions WHERE owner = ? AND sync_status = 'pending'`,
    owner,
  );

  return {
    categories: categories.map((row) => ({
      id: row.id,
      name: row.name,
      icon: row.icon,
      color: row.color,
      type: row.type,
      deleted_at: row.deleted_at,
    })),
    accounts: accounts.map((row) => ({
      id: row.id,
      name: row.name,
      type: row.type,
      opening_balance: centavosToDecimalString(row.opening_balance),
      credit_limit: row.credit_limit === null ? null : centavosToDecimalString(row.credit_limit),
      deleted_at: row.deleted_at,
    })),
    transactions: transactions.map((row) => ({
      id: row.id,
      type: row.type,
      amount: centavosToDecimalString(row.amount),
      account: row.account,
      destination_account: row.destination_account,
      category: row.category,
      date: row.date,
      note: row.note,
      deleted_at: row.deleted_at,
    })),
    budgets: budgets.map((row) => ({
      id: row.id,
      category: row.category,
      month: row.month,
      amount: centavosToDecimalString(row.amount),
      deleted_at: row.deleted_at,
    })),
    recurring_transactions: recurring.map((row) => ({
      id: row.id,
      amount: centavosToDecimalString(row.amount),
      account: row.account,
      category: row.category,
      frequency: row.frequency,
      next_due_date: row.next_due_date,
      active: row.active === 1,
      deleted_at: row.deleted_at,
    })),
  };
}

export async function dropDuplicateUnsyncedStarterCategories(db: SQLiteDatabase): Promise<void> {
  const owner = await getCurrentOwnerId(db);
  const categories = await db.getAllAsync<Category>('SELECT * FROM categories WHERE owner = ?', owner);
  const synced = categories.filter((row) => row.last_synced_at);
  if (synced.length === 0) {
    return;
  }

  for (const local of categories) {
    if (local.last_synced_at || !isStarterExpenseCategory(local)) {
      continue;
    }
    const targetId = matchingSyncedCategoryId(local, synced);
    if (!targetId) {
      continue;
    }

    await db.runAsync(
      'UPDATE transactions SET category = ?, sync_status = \'pending\' WHERE owner = ? AND category = ?',
      targetId,
      owner,
      local.id,
    );
    await db.runAsync(
      'UPDATE recurring_transactions SET category = ?, sync_status = \'pending\' WHERE owner = ? AND category = ?',
      targetId,
      owner,
      local.id,
    );

    const localBudgets = await db.getAllAsync<Budget>(
      'SELECT * FROM budgets WHERE owner = ? AND category = ?',
      owner,
      local.id,
    );
    for (const budget of localBudgets) {
      const existing = await db.getFirstAsync<Budget>(
        `SELECT * FROM budgets
         WHERE owner = ? AND category = ? AND month = ? AND deleted_at IS NULL`,
        owner,
        targetId,
        budget.month,
      );
      if (existing && !budget.deleted_at) {
        await db.runAsync('DELETE FROM budgets WHERE id = ? AND last_synced_at IS NULL', budget.id);
      } else {
        await db.runAsync(
          'UPDATE budgets SET category = ?, sync_status = \'pending\' WHERE id = ?',
          targetId,
          budget.id,
        );
      }
    }

    await db.runAsync(
      'DELETE FROM categories WHERE id = ? AND owner = ? AND last_synced_at IS NULL',
      local.id,
      owner,
    );
  }
}

export async function markPushedRowsSynced(
  db: SQLiteDatabase,
  payload: SyncPullPayload,
): Promise<void> {
  await applyPulledChanges(
    db,
    {
      ...payload,
      accounts: payload.accounts ?? [],
      categories: payload.categories ?? [],
      transactions: payload.transactions ?? [],
      budgets: payload.budgets ?? [],
      recurring_transactions: payload.recurring_transactions ?? [],
    },
    true,
  );
}
