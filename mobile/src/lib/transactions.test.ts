import { describe, expect, it } from 'vitest';

import { filterTransactions, groupTransactionsByDay } from '@/lib/transactions';
import type { Category, Transaction } from '@/lib/types';

const categories: Category[] = [
  {
    id: 'food',
    owner: 'owner',
    name: 'Food',
    icon: 'restaurant',
    color: '#C45C26',
    type: 'expense',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    deleted_at: null,
    sync_status: 'pending',
    last_synced_at: null,
  },
];

function tx(partial: Partial<Transaction> & Pick<Transaction, 'id' | 'date'>): Transaction {
  return {
    owner: 'owner',
    type: 'expense',
    amount: 1000,
    account: 'cash',
    destination_account: null,
    category: 'food',
    note: '',
    created_at: `${partial.date}T00:00:00.000Z`,
    updated_at: `${partial.date}T00:00:00.000Z`,
    deleted_at: null,
    sync_status: 'pending',
    last_synced_at: null,
    ...partial,
  };
}

describe('transactions list helpers', () => {
  it('groups by Asia/Manila calendar date, newest day first', () => {
    const groups = groupTransactionsByDay([
      tx({ id: '1', date: '2026-12-22' }),
      tx({ id: '2', date: '2026-12-23' }),
      tx({ id: '3', date: '2026-12-23', created_at: '2026-12-23T02:00:00.000Z' }),
    ]);
    expect(groups.map((group) => group.date)).toEqual(['2026-12-23', '2026-12-22']);
    expect(groups[0].items.map((row) => row.id)).toEqual(['3', '2']);
  });

  it('searches note and category name and applies filters', () => {
    const rows = [
      tx({ id: '1', date: '2026-12-23', note: 'Lunch with Ana' }),
      tx({ id: '2', date: '2026-12-20', type: 'income', category: 'food', note: 'Gift' }),
      tx({
        id: '3',
        date: '2026-12-23',
        type: 'transfer',
        account: 'cash',
        destination_account: 'bank',
        category: null,
      }),
    ];
    expect(
      filterTransactions(rows, categories, {
        query: 'food',
        type: 'all',
        accountId: 'all',
        categoryId: 'all',
        fromDate: '',
        toDate: '',
      }).map((row) => row.id),
    ).toEqual(['1', '2']);
    expect(
      filterTransactions(rows, categories, {
        query: 'lunch',
        type: 'expense',
        accountId: 'cash',
        categoryId: 'food',
        fromDate: '2026-12-23',
        toDate: '2026-12-23',
      }).map((row) => row.id),
    ).toEqual(['1']);
  });
});
