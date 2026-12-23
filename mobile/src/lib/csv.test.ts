import { describe, expect, it } from 'vitest';

import { buildTransactionsCsv, csvFileName, transactionsForCsvMonth } from '@/lib/csv';
import type { Account, Category, Transaction } from '@/lib/types';

const account: Account = {
  id: 'acct-1',
  owner: 'owner',
  name: 'Cash, wallet',
  type: 'cash',
  opening_balance: 0,
  credit_limit: null,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
  deleted_at: null,
  sync_status: 'synced',
  last_synced_at: '2026-12-01T00:00:00.000Z',
};

const category: Category = {
  id: 'cat-1',
  owner: 'owner',
  name: 'Food',
  icon: 'restaurant',
  color: '#C45C26',
  type: 'expense',
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
  deleted_at: null,
  sync_status: 'synced',
  last_synced_at: '2026-12-01T00:00:00.000Z',
};

function tx(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 'tx-1',
    owner: 'owner',
    type: 'expense',
    amount: 15050,
    account: 'acct-1',
    destination_account: null,
    category: 'cat-1',
    date: '2026-12-23',
    note: 'Lunch, extra',
    created_at: '2026-12-23T01:00:00.000Z',
    updated_at: '2026-12-23T01:00:00.000Z',
    deleted_at: null,
    sync_status: 'synced',
    last_synced_at: '2026-12-23T01:00:00.000Z',
    ...overrides,
  };
}

describe('CSV export', () => {
  it('exports a chosen Manila month with peso amounts and skips deleted rows', () => {
    const csv = buildTransactionsCsv(
      [
        tx(),
        tx({
          id: 'tx-2',
          date: '2026-11-30',
          amount: 20000,
          note: 'November',
        }),
        tx({
          id: 'tx-3',
          deleted_at: '2026-12-23T02:00:00.000Z',
          note: 'Deleted',
        }),
      ],
      [account],
      [category],
      '2026-12-01',
    );
    expect(csv.startsWith('date,type,amount,account,destination_account,category,note\n')).toBe(
      true,
    );
    expect(csv).toContain('2026-12-23,expense,150.50,"Cash, wallet",,Food,"Lunch, extra"');
    expect(csv).not.toContain('November');
    expect(csv).not.toContain('Deleted');
    expect(csv).not.toContain('15050');
  });

  it('keeps only non-deleted rows in the selected month', () => {
    const rows = transactionsForCsvMonth(
      [tx(), tx({ id: 'other', date: '2027-01-01' })],
      '2026-12-23',
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.date).toBe('2026-12-23');
  });

  it('names the file from the Manila month', () => {
    expect(csvFileName('2026-12-23')).toBe('gastos-2026-12.csv');
  });
});
