import { describe, expect, it } from 'vitest';

import {
  budgetedSpending,
  budgetWarning,
  calculateSafeToSpend,
  categorySpending,
  divideHalfUp,
  lastMonthBudgetCopies,
  progressPercent,
  recentTransactions,
  spentThisMonth,
  topCategories,
  totalBudget,
} from '@/lib/budgets';
import { compareWithLastMonth, sixMonthTrend } from '@/lib/reports';
import type { Budget, Category, Transaction } from '@/lib/types';

function budget(partial: Partial<Budget> & Pick<Budget, 'id' | 'category' | 'month' | 'amount'>): Budget {
  return {
    owner: 'owner',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    deleted_at: null,
    sync_status: 'pending',
    last_synced_at: null,
    ...partial,
  };
}

function category(id: string, name: string): Category {
  return {
    id,
    owner: 'owner',
    name,
    icon: 'ellipse',
    color: '#5C6570',
    type: 'expense',
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    deleted_at: null,
    sync_status: 'pending',
    last_synced_at: null,
  };
}

function tx(
  partial: Partial<Transaction> & Pick<Transaction, 'id' | 'type' | 'amount' | 'date'>,
): Transaction {
  return {
    owner: 'owner',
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

const categories = [category('food', 'Food'), category('transport', 'Transport'), category('rent', 'Rent')];

describe('budget totals and safe to spend', () => {
  it('sums this month’s budgets and ignores deleted rows', () => {
    const rows = [
      budget({ id: '1', category: 'food', month: '2026-12-01', amount: 500000 }),
      budget({ id: '2', category: 'transport', month: '2026-12-01', amount: 200000 }),
      budget({
        id: '3',
        category: 'rent',
        month: '2026-12-01',
        amount: 1500000,
        deleted_at: '2026-12-02T00:00:00.000Z',
      }),
      budget({ id: '4', category: 'food', month: '2026-11-01', amount: 400000 }),
    ];
    expect(totalBudget(rows, '2026-12-23')).toBe(700000);
  });

  it('counts all expenses as spent this month and ignores transfers and income', () => {
    const rows = [
      tx({ id: '1', type: 'expense', amount: 15050, date: '2026-12-23', category: 'food' }),
      tx({ id: '2', type: 'expense', amount: 8000, date: '2026-12-10', category: 'rent' }),
      tx({
        id: '3',
        type: 'transfer',
        amount: 30000,
        date: '2026-12-23',
        category: null,
        destination_account: 'bank',
      }),
      tx({ id: '4', type: 'income', amount: 20000, date: '2026-12-23', category: 'salary' }),
      tx({
        id: '5',
        type: 'expense',
        amount: 9999,
        date: '2026-12-23',
        deleted_at: '2026-12-23T01:00:00.000Z',
      }),
    ];
    expect(spentThisMonth(rows, '2026-12-01')).toBe(23050);
  });

  it('counts only budgeted category spending toward safe to spend', () => {
    const budgets = [budget({ id: '1', category: 'food', month: '2026-12-01', amount: 500000 })];
    const rows = [
      tx({ id: '1', type: 'expense', amount: 10000, date: '2026-12-23', category: 'food' }),
      tx({ id: '2', type: 'expense', amount: 25000, date: '2026-12-23', category: 'rent' }),
    ];
    expect(budgetedSpending(rows, budgets, '2026-12-01')).toBe(10000);
    expect(spentThisMonth(rows, '2026-12-01')).toBe(35000);
  });

  it('divides remaining budget by days left including today and rounds half up', () => {
    expect(divideHalfUp(10000, 9)).toBe(1111);
    expect(divideHalfUp(5, 2)).toBe(3);
    expect(divideHalfUp(4, 9)).toBe(0);
    expect(divideHalfUp(5, 9)).toBe(1);

    const budgets = [budget({ id: '1', category: 'food', month: '2026-12-01', amount: 90000 })];
    const rows = [tx({ id: '1', type: 'expense', amount: 9000, date: '2026-12-23' })];
    const result = calculateSafeToSpend(rows, budgets, '2026-12-23');
    expect(result.kind).toBe('daily');
    if (result.kind === 'daily') {
      expect(result.daysLeft).toBe(9);
      expect(result.budgetLeft).toBe(81000);
      expect(result.dailyAmount).toBe(9000);
    }
  });

  it('uses one day left on the last Manila day of the month', () => {
    const budgets = [budget({ id: '1', category: 'food', month: '2026-12-01', amount: 10000 })];
    const result = calculateSafeToSpend([], budgets, '2026-12-31');
    expect(result.kind).toBe('daily');
    if (result.kind === 'daily') {
      expect(result.daysLeft).toBe(1);
      expect(result.dailyAmount).toBe(10000);
    }
  });

  it('never shows a negative daily amount and reports the overspent total', () => {
    const budgets = [budget({ id: '1', category: 'food', month: '2026-12-01', amount: 10000 })];
    const rows = [tx({ id: '1', type: 'expense', amount: 12500, date: '2026-12-23' })];
    const result = calculateSafeToSpend(rows, budgets, '2026-12-23');
    expect(result.kind).toBe('overspent');
    if (result.kind === 'overspent') {
      expect(result.overspentAmount).toBe(2500);
      expect(result.budgetLeft).toBe(-2500);
    }
  });

  it('assigns spending by the Manila calendar month of the transaction date', () => {
    const budgets = [
      budget({ id: '1', category: 'food', month: '2026-12-01', amount: 50000 }),
      budget({ id: '2', category: 'food', month: '2027-01-01', amount: 50000 }),
    ];
    const rows = [
      tx({ id: 'dec', type: 'expense', amount: 10000, date: '2026-12-31' }),
      tx({ id: 'jan', type: 'expense', amount: 7000, date: '2027-01-01' }),
    ];
    expect(spentThisMonth(rows, '2026-12-01')).toBe(10000);
    expect(spentThisMonth(rows, '2027-01-01')).toBe(7000);
    const december = calculateSafeToSpend(rows, budgets, '2026-12-31');
    const january = calculateSafeToSpend(rows, budgets, '2027-01-01');
    expect(december.kind).toBe('daily');
    expect(january.kind).toBe('daily');
    if (december.kind === 'daily' && january.kind === 'daily') {
      expect(december.budgetedSpending).toBe(10000);
      expect(january.budgetedSpending).toBe(7000);
      expect(december.daysLeft).toBe(1);
      expect(january.daysLeft).toBe(31);
    }
  });

  it('prompts for a budget when none is set this month', () => {
    const result = calculateSafeToSpend(
      [tx({ id: '1', type: 'expense', amount: 1500, date: '2026-12-23' })],
      [],
      '2026-12-23',
    );
    expect(result).toEqual({ kind: 'no-budget', spentThisMonth: 1500 });
  });

  it('warns at 80% and 100% using whole-centavo comparisons', () => {
    expect(budgetWarning(7999, 10000)).toBe('ok');
    expect(budgetWarning(8000, 10000)).toBe('near');
    expect(budgetWarning(9999, 10000)).toBe('near');
    expect(budgetWarning(10000, 10000)).toBe('over');
    expect(budgetWarning(12000, 10000)).toBe('over');
    expect(progressPercent(2500, 10000)).toBe(25);
    expect(progressPercent(15000, 10000)).toBe(100);
  });

  it('ranks top categories and recent transactions without transfers in spending', () => {
    const rows = [
      tx({ id: '1', type: 'expense', amount: 3000, date: '2026-12-20', category: 'food' }),
      tx({ id: '2', type: 'expense', amount: 9000, date: '2026-12-21', category: 'transport' }),
      tx({ id: '3', type: 'expense', amount: 1000, date: '2026-12-22', category: 'food' }),
      tx({
        id: '4',
        type: 'transfer',
        amount: 50000,
        date: '2026-12-23',
        category: null,
        destination_account: 'bank',
      }),
    ];
    expect(topCategories(rows, categories, '2026-12-01').map((row) => row.categoryId)).toEqual([
      'transport',
      'food',
    ]);
    expect(categorySpending(rows, '2026-12-01', 'food')).toBe(4000);
    expect(recentTransactions(rows, 2).map((row) => row.id)).toEqual(['4', '3']);
  });

  it('copies last month budget amounts for the current month', () => {
    const rows = [
      budget({ id: '1', category: 'food', month: '2026-11-01', amount: 400000 }),
      budget({ id: '2', category: 'transport', month: '2026-11-01', amount: 150000 }),
      budget({ id: '3', category: 'food', month: '2026-12-01', amount: 100000 }),
    ];
    expect(lastMonthBudgetCopies(rows, '2026-12-01')).toEqual([
      { category: 'food', amount: 400000 },
      { category: 'transport', amount: 150000 },
    ]);
  });

  it('builds a 6-month trend and last-month comparison from Manila months', () => {
    const rows = [
      tx({ id: '1', type: 'expense', amount: 1000, date: '2026-07-15' }),
      tx({ id: '2', type: 'expense', amount: 2000, date: '2026-11-30' }),
      tx({ id: '3', type: 'expense', amount: 3000, date: '2026-12-01' }),
      tx({
        id: '4',
        type: 'transfer',
        amount: 9000,
        date: '2026-12-02',
        category: null,
        destination_account: 'bank',
      }),
    ];
    expect(sixMonthTrend(rows, '2026-12-23').map((row) => [row.month, row.amount])).toEqual([
      ['2026-07-01', 1000],
      ['2026-08-01', 0],
      ['2026-09-01', 0],
      ['2026-10-01', 0],
      ['2026-11-01', 2000],
      ['2026-12-01', 3000],
    ]);
    expect(compareWithLastMonth(rows, '2026-12-23')).toEqual({
      currentMonth: '2026-12-01',
      previousMonth: '2026-11-01',
      currentSpent: 3000,
      previousSpent: 2000,
      difference: 1000,
    });
  });
});
