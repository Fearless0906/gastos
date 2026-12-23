export const DATABASE_VERSION = 2;

export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS preferences (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  opening_balance INTEGER NOT NULL,
  credit_limit INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  sync_status TEXT NOT NULL DEFAULT 'pending',
  last_synced_at TEXT
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL,
  name TEXT NOT NULL,
  icon TEXT NOT NULL,
  color TEXT NOT NULL,
  type TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  sync_status TEXT NOT NULL DEFAULT 'pending',
  last_synced_at TEXT
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL,
  type TEXT NOT NULL,
  amount INTEGER NOT NULL,
  account TEXT NOT NULL,
  destination_account TEXT,
  category TEXT,
  date TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  sync_status TEXT NOT NULL DEFAULT 'pending',
  last_synced_at TEXT
);

CREATE TABLE IF NOT EXISTS budgets (
  id TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL,
  category TEXT NOT NULL,
  month TEXT NOT NULL,
  amount INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  sync_status TEXT NOT NULL DEFAULT 'pending',
  last_synced_at TEXT
);

CREATE TABLE IF NOT EXISTS recurring_transactions (
  id TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL,
  amount INTEGER NOT NULL,
  account TEXT NOT NULL,
  category TEXT NOT NULL,
  frequency TEXT NOT NULL,
  next_due_date TEXT NOT NULL,
  active INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  sync_status TEXT NOT NULL DEFAULT 'pending',
  last_synced_at TEXT
);

CREATE INDEX IF NOT EXISTS accounts_owner_deleted ON accounts (owner, deleted_at);
CREATE INDEX IF NOT EXISTS accounts_owner_type ON accounts (owner, type);
CREATE INDEX IF NOT EXISTS categories_owner_deleted ON categories (owner, deleted_at);
CREATE INDEX IF NOT EXISTS categories_owner_type ON categories (owner, type);
CREATE INDEX IF NOT EXISTS transactions_owner_deleted_date ON transactions (owner, deleted_at, date);
CREATE INDEX IF NOT EXISTS transactions_owner_account_date ON transactions (owner, account, date);
CREATE INDEX IF NOT EXISTS transactions_owner_destination_date ON transactions (owner, destination_account, date);
CREATE INDEX IF NOT EXISTS transactions_owner_category_date ON transactions (owner, category, date);
CREATE INDEX IF NOT EXISTS transactions_owner_type_date ON transactions (owner, type, date);
CREATE INDEX IF NOT EXISTS budgets_owner_deleted_month ON budgets (owner, deleted_at, month);
CREATE UNIQUE INDEX IF NOT EXISTS budgets_owner_category_month_active
  ON budgets (owner, category, month) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS recurring_owner_due
  ON recurring_transactions (owner, deleted_at, active, next_due_date);
CREATE INDEX IF NOT EXISTS recurring_owner_account ON recurring_transactions (owner, account);

CREATE TABLE IF NOT EXISTS sync_conflicts (
  id TEXT PRIMARY KEY NOT NULL,
  entity TEXT NOT NULL,
  record_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`;

export const SCHEMA_V2_SQL = `
CREATE TABLE IF NOT EXISTS sync_conflicts (
  id TEXT PRIMARY KEY NOT NULL,
  entity TEXT NOT NULL,
  record_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`;
