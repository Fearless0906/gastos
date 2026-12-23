import { describe, expect, it } from 'vitest';

import { calculateAccountBalance, countsAsIncome, countsAsSpending } from '@/lib/balances';
import type { Account, Transaction } from '@/lib/types';

function account(partial: Partial<Account> & Pick<Account, 'id' | 'type'>): Account {
  return {
    owner: 'owner',
    name: partial.id,
    opening_balance: 100000,
    credit_limit: partial.type === 'credit_card' ? 1_000_000 : null,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    deleted_at: null,
    sync_status: 'pending',
    last_synced_at: null,
    ...partial,
  };
}

function tx(partial: Partial<Transaction> & Pick<Transaction, 'id' | 'type' | 'amount' | 'account'>): Transaction {
  return {
    owner: 'owner',
    destination_account: null,
    category: 'food',
    date: '2026-12-23',
    note: '',
    created_at: '2026-12-23T00:00:00.000Z',
    updated_at: '2026-12-23T00:00:00.000Z',
    deleted_at: null,
    sync_status: 'pending',
    last_synced_at: null,
    ...partial,
  };
}

describe('balances', () => {
  it('starts from opening balance and applies income and expenses', () => {
    const cash = account({ id: 'cash', type: 'cash', opening_balance: 100000 });
    const result = calculateAccountBalance(cash, [
      tx({ id: '1', type: 'expense', amount: 15050, account: 'cash' }),
      tx({ id: '2', type: 'income', amount: 20000, account: 'cash', category: 'salary' }),
    ]);
    expect(result.amount).toBe(104950);
  });

  it('moves transfer amounts without counting them as income or expense', () => {
    const cash = account({ id: 'cash', type: 'cash', opening_balance: 100000 });
    const bank = account({ id: 'bank', type: 'bank', opening_balance: 500000 });
    const transfer = tx({
      id: 't',
      type: 'transfer',
      amount: 30000,
      account: 'cash',
      destination_account: 'bank',
      category: null,
    });
    expect(calculateAccountBalance(cash, [transfer]).amount).toBe(70000);
    expect(calculateAccountBalance(bank, [transfer]).amount).toBe(530000);
    expect(countsAsSpending(transfer)).toBe(false);
    expect(countsAsIncome(transfer)).toBe(false);
  });

  it('treats a credit card purchase as spending and increases amount owed', () => {
    const card = account({
      id: 'card',
      type: 'credit_card',
      opening_balance: 20000,
      credit_limit: 1_000_000,
    });
    const purchase = tx({
      id: 'p',
      type: 'expense',
      amount: 8000,
      account: 'card',
      date: '2026-12-20',
    });
    const result = calculateAccountBalance(card, [purchase]);
    expect(result.amount).toBe(28000);
    expect(result.availableCredit).toBe(972000);
    expect(countsAsSpending(purchase)).toBe(true);
    expect(purchase.date).toBe('2026-12-20');
  });

  it('treats a credit card payment as a transfer', () => {
    const bank = account({ id: 'bank', type: 'bank', opening_balance: 500000 });
    const card = account({
      id: 'card',
      type: 'credit_card',
      opening_balance: 20000,
      credit_limit: 1_000_000,
    });
    const payment = tx({
      id: 'pay',
      type: 'transfer',
      amount: 5000,
      account: 'bank',
      destination_account: 'card',
      category: null,
    });
    expect(calculateAccountBalance(card, [payment]).amount).toBe(15000);
    expect(calculateAccountBalance(bank, [payment]).amount).toBe(495000);
    expect(countsAsSpending(payment)).toBe(false);
  });

  it('ignores soft-deleted transactions', () => {
    const cash = account({ id: 'cash', type: 'cash', opening_balance: 100000 });
    const deleted = tx({
      id: 'd',
      type: 'expense',
      amount: 10000,
      account: 'cash',
      deleted_at: '2026-12-23T01:00:00.000Z',
    });
    expect(calculateAccountBalance(cash, [deleted]).amount).toBe(100000);
  });
});
