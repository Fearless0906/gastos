export type AccountType = 'cash' | 'bank' | 'e-wallet' | 'credit_card';
export type CategoryType = 'expense' | 'income';
export type TransactionType = 'expense' | 'income' | 'transfer';
export type RecurringFrequency = 'weekly' | 'monthly' | 'yearly';
export type SyncStatus = 'pending' | 'synced';
export type ThemePreference = 'light' | 'dark' | 'system';

export type Account = {
  id: string;
  owner: string;
  name: string;
  type: AccountType;
  opening_balance: number;
  credit_limit: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: SyncStatus;
  last_synced_at: string | null;
};

export type Category = {
  id: string;
  owner: string;
  name: string;
  icon: string;
  color: string;
  type: CategoryType;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: SyncStatus;
  last_synced_at: string | null;
};

export type Transaction = {
  id: string;
  owner: string;
  type: TransactionType;
  amount: number;
  account: string;
  destination_account: string | null;
  category: string | null;
  date: string;
  note: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: SyncStatus;
  last_synced_at: string | null;
};

export type Budget = {
  id: string;
  owner: string;
  category: string;
  month: string;
  amount: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: SyncStatus;
  last_synced_at: string | null;
};

export type RecurringTransaction = {
  id: string;
  owner: string;
  amount: number;
  account: string;
  category: string;
  frequency: RecurringFrequency;
  next_due_date: string;
  active: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: SyncStatus;
  last_synced_at: string | null;
};

export type AccountBalance = {
  accountId: string;
  kind: AccountType;
  openingBalance: number;
  amount: number;
  creditLimit: number | null;
  availableCredit: number | null;
};

export type TransactionFilters = {
  query: string;
  type: TransactionType | 'all';
  accountId: string | 'all';
  categoryId: string | 'all';
  fromDate: string;
  toDate: string;
};
