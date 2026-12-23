import type { SQLiteDatabase } from 'expo-sqlite';

import { getCurrentOwnerId, getPreference, setPreference } from '@/db/migrate';
import { lastMonthBudgetCopies } from '@/lib/budgets';
import { createId } from '@/lib/ids';
import { monthStart, nowIso } from '@/lib/manila';
import { requirePositiveCentavos } from '@/lib/money';
import { advanceDueDate } from '@/lib/bills';
import type {
  Account,
  AccountType,
  Budget,
  Category,
  CategoryType,
  RecurringFrequency,
  RecurringTransaction,
  ThemePreference,
  Transaction,
  TransactionType,
} from '@/lib/types';

const LAST_ACCOUNT_KEY = 'last_account_id';
const THEME_KEY = 'theme';

export async function getOwnerId(db: SQLiteDatabase): Promise<string> {
  return getCurrentOwnerId(db);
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

export async function listBudgets(db: SQLiteDatabase, month?: string): Promise<Budget[]> {
  const owner = await getOwnerId(db);
  if (month) {
    return db.getAllAsync<Budget>(
      `SELECT * FROM budgets
       WHERE owner = ? AND deleted_at IS NULL AND month = ?
       ORDER BY month DESC`,
      owner,
      monthStart(month),
    );
  }
  return db.getAllAsync<Budget>(
    'SELECT * FROM budgets WHERE owner = ? AND deleted_at IS NULL ORDER BY month DESC',
    owner,
  );
}

export async function listAllBudgets(db: SQLiteDatabase): Promise<Budget[]> {
  const owner = await getOwnerId(db);
  return db.getAllAsync<Budget>('SELECT * FROM budgets WHERE owner = ?', owner);
}

export async function getBudget(db: SQLiteDatabase, id: string): Promise<Budget | null> {
  const owner = await getOwnerId(db);
  return db.getFirstAsync<Budget>('SELECT * FROM budgets WHERE owner = ? AND id = ?', owner, id);
}

export async function saveBudget(
  db: SQLiteDatabase,
  input: {
    id?: string;
    category: string;
    month: string;
    amount: number;
  },
): Promise<Budget> {
  const owner = await getOwnerId(db);
  const amount = requirePositiveCentavos(input.amount);
  const month = monthStart(input.month);
  if (!/^\d{4}-\d{2}-01$/.test(month)) {
    throw new Error('Budget month must be the first day of the month.');
  }
  await assertCategoryUsable(db, input.category, 'expense', Boolean(input.id));

  const timestamp = nowIso();
  const existingForMonth = await db.getFirstAsync<Budget>(
    `SELECT * FROM budgets
     WHERE owner = ? AND category = ? AND month = ? AND deleted_at IS NULL`,
    owner,
    input.category,
    month,
  );

  if (input.id) {
    const existing = await getBudget(db, input.id);
    if (!existing || existing.deleted_at) {
      throw new Error('Budget not found.');
    }
    if (existingForMonth && existingForMonth.id !== input.id) {
      throw new Error('That category already has a budget this month.');
    }
    await db.runAsync(
      `UPDATE budgets SET category = ?, month = ?, amount = ?, updated_at = ?,
        sync_status = 'pending' WHERE id = ? AND owner = ?`,
      input.category,
      month,
      amount,
      timestamp,
      input.id,
      owner,
    );
    const updated = await getBudget(db, input.id);
    if (!updated) {
      throw new Error('Budget not found.');
    }
    return updated;
  }

  if (existingForMonth) {
    await db.runAsync(
      `UPDATE budgets SET amount = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND owner = ?`,
      amount,
      timestamp,
      existingForMonth.id,
      owner,
    );
    const updated = await getBudget(db, existingForMonth.id);
    if (!updated) {
      throw new Error('Budget not found.');
    }
    return updated;
  }

  const id = createId();
  await db.runAsync(
    `INSERT INTO budgets (
      id, owner, category, month, amount, created_at, updated_at, deleted_at, sync_status, last_synced_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 'pending', NULL)`,
    id,
    owner,
    input.category,
    month,
    amount,
    timestamp,
    timestamp,
  );
  const created = await getBudget(db, id);
  if (!created) {
    throw new Error('Could not save the budget.');
  }
  return created;
}

export async function softDeleteBudget(db: SQLiteDatabase, id: string): Promise<void> {
  const owner = await getOwnerId(db);
  const timestamp = nowIso();
  await db.runAsync(
    `UPDATE budgets SET deleted_at = ?, updated_at = ?, sync_status = 'pending'
     WHERE id = ? AND owner = ? AND deleted_at IS NULL`,
    timestamp,
    timestamp,
    id,
    owner,
  );
}

export async function copyLastMonthBudgets(db: SQLiteDatabase, currentMonth: string): Promise<number> {
  const month = monthStart(currentMonth);
  const all = await listAllBudgets(db);
  const copies = lastMonthBudgetCopies(all, month);
  if (copies.length === 0) {
    throw new Error('No budgets from last month to copy.');
  }
  const categories = await listCategories(db, true);
  const usable = new Set(
    categories
      .filter((category) => !category.deleted_at && category.type === 'expense')
      .map((row) => row.id),
  );
  let copied = 0;
  for (const copy of copies) {
    if (!usable.has(copy.category)) {
      continue;
    }
    await saveBudget(db, {
      category: copy.category,
      month,
      amount: copy.amount,
    });
    copied += 1;
  }
  if (copied === 0) {
    throw new Error('No budgets from last month to copy.');
  }
  return copied;
}

export async function listRecurringTransactions(
  db: SQLiteDatabase,
  includeDeleted = false,
): Promise<RecurringTransaction[]> {
  const owner = await getOwnerId(db);
  if (includeDeleted) {
    return db.getAllAsync<RecurringTransaction>(
      'SELECT * FROM recurring_transactions WHERE owner = ? ORDER BY next_due_date, created_at',
      owner,
    );
  }
  return db.getAllAsync<RecurringTransaction>(
    `SELECT * FROM recurring_transactions
     WHERE owner = ? AND deleted_at IS NULL
     ORDER BY active DESC, next_due_date, created_at`,
    owner,
  );
}

export async function getRecurringTransaction(
  db: SQLiteDatabase,
  id: string,
): Promise<RecurringTransaction | null> {
  const owner = await getOwnerId(db);
  return db.getFirstAsync<RecurringTransaction>(
    'SELECT * FROM recurring_transactions WHERE owner = ? AND id = ?',
    owner,
    id,
  );
}

export async function saveRecurringTransaction(
  db: SQLiteDatabase,
  input: {
    id?: string;
    amount: number;
    account: string;
    category: string;
    frequency: RecurringFrequency;
    next_due_date: string;
    active: boolean;
  },
): Promise<RecurringTransaction> {
  const owner = await getOwnerId(db);
  const amount = requirePositiveCentavos(input.amount);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.next_due_date)) {
    throw new Error('Due date must be YYYY-MM-DD.');
  }
  if (!['weekly', 'monthly', 'yearly'].includes(input.frequency)) {
    throw new Error('Frequency must be weekly, monthly, or yearly.');
  }
  const editing = Boolean(input.id);
  await assertAccountUsable(db, input.account, editing);
  await assertCategoryUsable(db, input.category, 'expense', editing);

  const timestamp = nowIso();
  const active = input.active ? 1 : 0;
  if (input.id) {
    const existing = await getRecurringTransaction(db, input.id);
    if (!existing || existing.deleted_at) {
      throw new Error('Bill not found.');
    }
    await db.runAsync(
      `UPDATE recurring_transactions SET amount = ?, account = ?, category = ?, frequency = ?,
        next_due_date = ?, active = ?, updated_at = ?, sync_status = 'pending'
       WHERE id = ? AND owner = ?`,
      amount,
      input.account,
      input.category,
      input.frequency,
      input.next_due_date,
      active,
      timestamp,
      input.id,
      owner,
    );
    const updated = await getRecurringTransaction(db, input.id);
    if (!updated) {
      throw new Error('Bill not found.');
    }
    return updated;
  }

  const id = createId();
  await db.runAsync(
    `INSERT INTO recurring_transactions (
      id, owner, amount, account, category, frequency, next_due_date, active,
      created_at, updated_at, deleted_at, sync_status, last_synced_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'pending', NULL)`,
    id,
    owner,
    amount,
    input.account,
    input.category,
    input.frequency,
    input.next_due_date,
    active,
    timestamp,
    timestamp,
  );
  const created = await getRecurringTransaction(db, id);
  if (!created) {
    throw new Error('Could not save the bill.');
  }
  return created;
}

export async function softDeleteRecurringTransaction(
  db: SQLiteDatabase,
  id: string,
): Promise<void> {
  const owner = await getOwnerId(db);
  const timestamp = nowIso();
  await db.runAsync(
    `UPDATE recurring_transactions SET deleted_at = ?, updated_at = ?, sync_status = 'pending'
     WHERE id = ? AND owner = ? AND deleted_at IS NULL`,
    timestamp,
    timestamp,
    id,
    owner,
  );
}

export async function recordBillPayment(
  db: SQLiteDatabase,
  billId: string,
  paymentDate: string,
): Promise<{ transaction: Transaction; bill: RecurringTransaction }> {
  const bill = await getRecurringTransaction(db, billId);
  if (!bill || bill.deleted_at) {
    throw new Error('Bill not found.');
  }
  if (bill.active !== 1) {
    throw new Error('Inactive bills cannot record a payment.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paymentDate)) {
    throw new Error('Date must be YYYY-MM-DD.');
  }

  let created: Transaction | null = null;
  let updatedBill: RecurringTransaction | null = null;
  await db.withTransactionAsync(async () => {
    created = await saveTransaction(db, {
      type: 'expense',
      amount: bill.amount,
      account: bill.account,
      destination_account: null,
      category: bill.category,
      date: paymentDate,
      note: '',
    });
    updatedBill = await saveRecurringTransaction(db, {
      id: bill.id,
      amount: bill.amount,
      account: bill.account,
      category: bill.category,
      frequency: bill.frequency,
      next_due_date: advanceDueDate(bill.next_due_date, bill.frequency),
      active: true,
    });
  });
  if (!created || !updatedBill) {
    throw new Error('Could not record the bill payment.');
  }
  return { transaction: created, bill: updatedBill };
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
