import type { SQLiteDatabase } from 'expo-sqlite';

import { ensureLocalOwner, getPreference, setPreference } from '@/db/migrate';
import { createId } from '@/lib/ids';
import { nowIso } from '@/lib/manila';
import { requirePositiveCentavos } from '@/lib/money';
import type {
  Account,
  AccountType,
  Category,
  CategoryType,
  ThemePreference,
  Transaction,
  TransactionType,
} from '@/lib/types';

const LAST_ACCOUNT_KEY = 'last_account_id';
const THEME_KEY = 'theme';

export async function getOwnerId(db: SQLiteDatabase): Promise<string> {
  return ensureLocalOwner(db);
}

export async function listAccounts(db: SQLiteDatabase, includeDeleted = false): Promise<Account[]> {
  const owner = await getOwnerId(db);
  if (includeDeleted) {
    return db.getAllAsync<Account>(
      'SELECT * FROM accounts WHERE owner = ? ORDER BY name COLLATE NOCASE',
      owner,
    );
  }
  return db.getAllAsync<Account>(
    'SELECT * FROM accounts WHERE owner = ? AND deleted_at IS NULL ORDER BY created_at, name COLLATE NOCASE',
    owner,
  );
}

export async function getAccount(db: SQLiteDatabase, id: string): Promise<Account | null> {
  const owner = await getOwnerId(db);
  return db.getFirstAsync<Account>('SELECT * FROM accounts WHERE owner = ? AND id = ?', owner, id);
}

export async function saveAccount(
  db: SQLiteDatabase,
  input: {
    id?: string;
    name: string;
    type: AccountType;
    opening_balance: number;
    credit_limit: number | null;
  },
): Promise<Account> {
  const owner = await getOwnerId(db);
  const name = input.name.trim();
  if (!name) {
    throw new Error('Name is required.');
  }
  if (input.opening_balance < 0) {
    throw new Error('Opening balance cannot be negative.');
  }
  if (input.type === 'credit_card') {
    if (input.credit_limit === null || input.credit_limit < 0) {
      throw new Error('Credit cards need a credit limit.');
    }
  } else if (input.credit_limit !== null) {
    throw new Error('Only credit cards have a credit limit.');
  }

  const timestamp = nowIso();
  if (input.id) {
    const existing = await getAccount(db, input.id);
    if (!existing || existing.deleted_at) {
      throw new Error('Account not found.');
    }
    await db.runAsync(
      `UPDATE accounts SET name = ?, type = ?, opening_balance = ?, credit_limit = ?,
        updated_at = ?, sync_status = 'pending' WHERE id = ? AND owner = ?`,
      name,
      input.type,
      input.opening_balance,
      input.credit_limit,
      timestamp,
      input.id,
      owner,
    );
    const updated = await getAccount(db, input.id);
    if (!updated) {
      throw new Error('Account not found.');
    }
    return updated;
  }

  const id = createId();
  await db.runAsync(
    `INSERT INTO accounts (
      id, owner, name, type, opening_balance, credit_limit, created_at, updated_at,
      deleted_at, sync_status, last_synced_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 'pending', NULL)`,
    id,
    owner,
    name,
    input.type,
    input.opening_balance,
    input.credit_limit,
    timestamp,
    timestamp,
  );
  const created = await getAccount(db, id);
  if (!created) {
    throw new Error('Could not save the account.');
  }
  return created;
}

export async function softDeleteAccount(db: SQLiteDatabase, id: string): Promise<void> {
  const owner = await getOwnerId(db);
  const timestamp = nowIso();
  await db.runAsync(
    `UPDATE accounts SET deleted_at = ?, updated_at = ?, sync_status = 'pending'
     WHERE id = ? AND owner = ? AND deleted_at IS NULL`,
    timestamp,
    timestamp,
    id,
    owner,
  );
}

export async function listCategories(
  db: SQLiteDatabase,
  includeDeleted = false,
): Promise<Category[]> {
  const owner = await getOwnerId(db);
  if (includeDeleted) {
    return db.getAllAsync<Category>(
      'SELECT * FROM categories WHERE owner = ? ORDER BY name COLLATE NOCASE',
      owner,
    );
  }
  return db.getAllAsync<Category>(
    'SELECT * FROM categories WHERE owner = ? AND deleted_at IS NULL ORDER BY name COLLATE NOCASE',
    owner,
  );
}

export async function getCategory(db: SQLiteDatabase, id: string): Promise<Category | null> {
  const owner = await getOwnerId(db);
  return db.getFirstAsync<Category>(
    'SELECT * FROM categories WHERE owner = ? AND id = ?',
    owner,
    id,
  );
}

export async function saveCategory(
  db: SQLiteDatabase,
  input: {
    id?: string;
    name: string;
    icon: string;
    color: string;
    type: CategoryType;
  },
): Promise<Category> {
  const owner = await getOwnerId(db);
  const name = input.name.trim();
  const icon = input.icon.trim();
  const color = input.color.trim();
  if (!name) {
    throw new Error('Name is required.');
  }
  if (!icon) {
    throw new Error('Icon is required.');
  }
  if (!color) {
    throw new Error('Color is required.');
  }
  const timestamp = nowIso();
  if (input.id) {
    const existing = await getCategory(db, input.id);
    if (!existing || existing.deleted_at) {
      throw new Error('Category not found.');
    }
    await db.runAsync(
      `UPDATE categories SET name = ?, icon = ?, color = ?, type = ?, updated_at = ?,
        sync_status = 'pending' WHERE id = ? AND owner = ?`,
      name,
      icon,
      color,
      input.type,
      timestamp,
      input.id,
      owner,
    );
    const updated = await getCategory(db, input.id);
    if (!updated) {
      throw new Error('Category not found.');
    }
    return updated;
  }
  const id = createId();
  await db.runAsync(
    `INSERT INTO categories (
      id, owner, name, icon, color, type, created_at, updated_at, deleted_at, sync_status, last_synced_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 'pending', NULL)`,
    id,
    owner,
    name,
    icon,
    color,
    input.type,
    timestamp,
    timestamp,
  );
  const created = await getCategory(db, id);
  if (!created) {
    throw new Error('Could not save the category.');
  }
  return created;
}

export async function softDeleteCategory(db: SQLiteDatabase, id: string): Promise<void> {
  const owner = await getOwnerId(db);
  const timestamp = nowIso();
  await db.runAsync(
    `UPDATE categories SET deleted_at = ?, updated_at = ?, sync_status = 'pending'
     WHERE id = ? AND owner = ? AND deleted_at IS NULL`,
    timestamp,
    timestamp,
    id,
    owner,
  );
}

export async function listTransactions(db: SQLiteDatabase): Promise<Transaction[]> {
  const owner = await getOwnerId(db);
  return db.getAllAsync<Transaction>(
    'SELECT * FROM transactions WHERE owner = ? AND deleted_at IS NULL ORDER BY date DESC, created_at DESC',
    owner,
  );
}

export async function listAllTransactions(db: SQLiteDatabase): Promise<Transaction[]> {
  const owner = await getOwnerId(db);
  return db.getAllAsync<Transaction>('SELECT * FROM transactions WHERE owner = ?', owner);
}

export async function getTransaction(db: SQLiteDatabase, id: string): Promise<Transaction | null> {
  const owner = await getOwnerId(db);
  return db.getFirstAsync<Transaction>(
    'SELECT * FROM transactions WHERE owner = ? AND id = ?',
    owner,
    id,
  );
}

async function assertAccountUsable(
  db: SQLiteDatabase,
  id: string,
  allowDeleted: boolean,
): Promise<Account> {
  const account = await getAccount(db, id);
  if (!account) {
    throw new Error('Choose an account.');
  }
  if (!allowDeleted && account.deleted_at) {
    throw new Error('That account is no longer available.');
  }
  return account;
}

async function assertCategoryUsable(
  db: SQLiteDatabase,
  id: string,
  expected: CategoryType,
  allowDeleted: boolean,
): Promise<Category> {
  const category = await getCategory(db, id);
  if (!category) {
    throw new Error('Choose a category.');
  }
  if (!allowDeleted && category.deleted_at) {
    throw new Error('That category is no longer available.');
  }
  if (category.type !== expected) {
    throw new Error('That category does not match this transaction type.');
  }
  return category;
}

export async function saveTransaction(
  db: SQLiteDatabase,
  input: {
    id?: string;
    type: TransactionType;
    amount: number;
    account: string;
    destination_account: string | null;
    category: string | null;
    date: string;
    note: string;
  },
): Promise<Transaction> {
  const owner = await getOwnerId(db);
  const amount = requirePositiveCentavos(input.amount);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error('Date must be YYYY-MM-DD.');
  }

  const editing = Boolean(input.id);
  await assertAccountUsable(db, input.account, editing);

  if (input.type === 'transfer') {
    if (!input.destination_account) {
      throw new Error('Choose a destination account.');
    }
    if (input.destination_account === input.account) {
      throw new Error('Destination must differ from the source account.');
    }
    if (input.category) {
      throw new Error('Transfers do not use a category.');
    }
    await assertAccountUsable(db, input.destination_account, editing);
  } else {
    if (input.destination_account) {
      throw new Error('Only transfers have a destination account.');
    }
    if (!input.category) {
      throw new Error('Choose a category.');
    }
    await assertCategoryUsable(
      db,
      input.category,
      input.type === 'income' ? 'income' : 'expense',
      editing,
    );
  }

  const timestamp = nowIso();
  const note = input.note.trim();

  if (input.id) {
    const existing = await getTransaction(db, input.id);
    if (!existing || existing.deleted_at) {
      throw new Error('Transaction not found.');
    }
    await db.runAsync(
      `UPDATE transactions SET type = ?, amount = ?, account = ?, destination_account = ?,
        category = ?, date = ?, note = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND owner = ?`,
      input.type,
      amount,
      input.account,
      input.destination_account,
      input.category,
      input.date,
      note,
      timestamp,
      input.id,
      owner,
    );
    const updated = await getTransaction(db, input.id);
    if (!updated) {
      throw new Error('Transaction not found.');
    }
    return updated;
  }

  const id = createId();
  await db.runAsync(
    `INSERT INTO transactions (
      id, owner, type, amount, account, destination_account, category, date, note,
      created_at, updated_at, deleted_at, sync_status, last_synced_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'pending', NULL)`,
    id,
    owner,
    input.type,
    amount,
    input.account,
    input.destination_account,
    input.category,
    input.date,
    note,
    timestamp,
    timestamp,
  );
  const created = await getTransaction(db, id);
  if (!created) {
    throw new Error('Could not save the transaction.');
  }
  return created;
}

export async function softDeleteTransaction(db: SQLiteDatabase, id: string): Promise<void> {
  const owner = await getOwnerId(db);
  const timestamp = nowIso();
  await db.runAsync(
    `UPDATE transactions SET deleted_at = ?, updated_at = ?, sync_status = 'pending'
     WHERE id = ? AND owner = ? AND deleted_at IS NULL`,
    timestamp,
    timestamp,
    id,
    owner,
  );
}

export async function restoreTransaction(db: SQLiteDatabase, id: string): Promise<void> {
  const owner = await getOwnerId(db);
  const timestamp = nowIso();
  await db.runAsync(
    `UPDATE transactions SET deleted_at = NULL, updated_at = ?, sync_status = 'pending'
     WHERE id = ? AND owner = ?`,
    timestamp,
    id,
    owner,
  );
}

export async function getLastAccountId(db: SQLiteDatabase): Promise<string | null> {
  return getPreference(db, LAST_ACCOUNT_KEY);
}

export async function setLastAccountId(db: SQLiteDatabase, accountId: string): Promise<void> {
  await setPreference(db, LAST_ACCOUNT_KEY, accountId);
}

export async function getThemePreference(db: SQLiteDatabase): Promise<ThemePreference> {
  const value = await getPreference(db, THEME_KEY);
  if (value === 'light' || value === 'dark' || value === 'system') {
    return value;
  }
  return 'system';
}

export async function setThemePreference(
  db: SQLiteDatabase,
  theme: ThemePreference,
): Promise<void> {
  await setPreference(db, THEME_KEY, theme);
}
