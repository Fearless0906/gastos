import { countsAsSpending } from '@/lib/balances';
import { dateInMonth, daysLeftIncludingToday, monthStart, previousMonth } from '@/lib/manila';
import { assertCentavos } from '@/lib/money';
import type { Budget, Category, Transaction } from '@/lib/types';

export const HOME_TOP_CATEGORY_LIMIT = 5;
export const HOME_RECENT_TRANSACTION_LIMIT = 10;

export type BudgetWarning = 'ok' | 'near' | 'over';

export type CategorySpend = {
  categoryId: string;
  name: string;
  amount: number;
};

export type CategoryBudgetProgress = {
  categoryId: string;
  name: string;
  budgetAmount: number;
  spent: number;
  remaining: number;
  warning: BudgetWarning;
};

export type SafeToSpend =
  | { kind: 'no-budget'; spentThisMonth: number }
  | {
      kind: 'daily';
      spentThisMonth: number;
      totalBudget: number;
      budgetedSpending: number;
      budgetLeft: number;
      daysLeft: number;
      dailyAmount: number;
    }
  | {
      kind: 'overspent';
      spentThisMonth: number;
      totalBudget: number;
      budgetedSpending: number;
      budgetLeft: number;
      daysLeft: number;
      overspentAmount: number;
    };

function activeBudgets(budgets: Budget[], month: string): Budget[] {
  const start = monthStart(month);
  return budgets.filter((row) => row.deleted_at === null && row.month === start);
}

function expensesInMonth(transactions: Transaction[], month: string): Transaction[] {
  return transactions.filter((row) => countsAsSpending(row) && dateInMonth(row.date, month));
}

export function divideHalfUp(numerator: number, denominator: number): number {
  const top = assertCentavos(numerator);
  if (!Number.isInteger(denominator) || denominator <= 0) {
    throw new Error('Days left must be a positive whole number.');
  }
  if (top < 0) {
    throw new Error('Safe to spend uses a non-negative remaining budget.');
  }
  const quotient = Math.trunc(top / denominator);
  const remainder = top % denominator;
  if (remainder * 2 >= denominator) {
    return quotient + 1;
  }
  return quotient;
}

export function spentThisMonth(transactions: Transaction[], month: string): number {
  return expensesInMonth(transactions, month).reduce((sum, row) => sum + row.amount, 0);
}

export function totalBudget(budgets: Budget[], month: string): number {
  return activeBudgets(budgets, month).reduce((sum, row) => sum + row.amount, 0);
}

export function budgetedCategoryIds(budgets: Budget[], month: string): Set<string> {
  return new Set(activeBudgets(budgets, month).map((row) => row.category));
}

export function budgetedSpending(
  transactions: Transaction[],
  budgets: Budget[],
  month: string,
): number {
  const budgeted = budgetedCategoryIds(budgets, month);
  return expensesInMonth(transactions, month)
    .filter((row) => row.category !== null && budgeted.has(row.category))
    .reduce((sum, row) => sum + row.amount, 0);
}

export function categorySpending(
  transactions: Transaction[],
  month: string,
  categoryId: string,
): number {
  return expensesInMonth(transactions, month)
    .filter((row) => row.category === categoryId)
    .reduce((sum, row) => sum + row.amount, 0);
}

export function budgetWarning(spent: number, budgetAmount: number): BudgetWarning {
  const used = assertCentavos(spent);
  const limit = assertCentavos(budgetAmount);
  if (limit <= 0) {
    throw new Error('Budget amount must be greater than zero.');
  }
  if (used >= limit) {
    return 'over';
  }
  if (used * 5 >= limit * 4) {
    return 'near';
  }
  return 'ok';
}

export function budgetWarningLabel(warning: BudgetWarning): string {
  if (warning === 'over') {
    return 'Limit reached';
  }
  if (warning === 'near') {
    return 'Near limit';
  }
  return 'On track';
}

export function budgetWarningIcon(warning: BudgetWarning): string {
  if (warning === 'over') {
    return '!';
  }
  if (warning === 'near') {
    return '▲';
  }
  return '✓';
}

export function progressPercent(spent: number, budgetAmount: number): number {
  const used = assertCentavos(spent);
  const limit = assertCentavos(budgetAmount);
  if (limit <= 0) {
    return 0;
  }
  const percent = Math.trunc((used * 100) / limit);
  return percent > 100 ? 100 : percent;
}

export function categoryBudgetProgress(
  categories: Category[],
  budgets: Budget[],
  transactions: Transaction[],
  month: string,
): CategoryBudgetProgress[] {
  const names = new Map(categories.map((category) => [category.id, category.name]));
  return activeBudgets(budgets, month)
    .map((budget) => {
      const spent = categorySpending(transactions, month, budget.category);
      return {
        categoryId: budget.category,
        name: names.get(budget.category) ?? 'Category',
        budgetAmount: budget.amount,
        spent,
        remaining: budget.amount - spent,
        warning: budgetWarning(spent, budget.amount),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function spendingByCategory(
  transactions: Transaction[],
  categories: Category[],
  month: string,
): CategorySpend[] {
  const names = new Map(categories.map((category) => [category.id, category.name]));
  const totals = new Map<string, number>();
  for (const row of expensesInMonth(transactions, month)) {
    if (!row.category) {
      continue;
    }
    totals.set(row.category, (totals.get(row.category) ?? 0) + row.amount);
  }
  return [...totals.entries()]
    .map(([categoryId, amount]) => ({
      categoryId,
      name: names.get(categoryId) ?? 'Category',
      amount,
    }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
}

export function topCategories(
  transactions: Transaction[],
  categories: Category[],
  month: string,
  limit = HOME_TOP_CATEGORY_LIMIT,
): CategorySpend[] {
  return spendingByCategory(transactions, categories, month).slice(0, limit);
}

export function recentTransactions(
  transactions: Transaction[],
  limit = HOME_RECENT_TRANSACTION_LIMIT,
): Transaction[] {
  return [...transactions]
    .filter((row) => row.deleted_at === null)
    .sort((a, b) => {
      if (a.date === b.date) {
        return b.created_at.localeCompare(a.created_at);
      }
      return b.date.localeCompare(a.date);
    })
    .slice(0, limit);
}

export function calculateSafeToSpend(
  transactions: Transaction[],
  budgets: Budget[],
  today: string,
): SafeToSpend {
  const month = monthStart(today);
  const spent = spentThisMonth(transactions, month);
  const budgetTotal = totalBudget(budgets, month);
  const daysLeft = daysLeftIncludingToday(today);

  if (budgetTotal === 0) {
    return { kind: 'no-budget', spentThisMonth: spent };
  }

  const budgeted = budgetedSpending(transactions, budgets, month);
  const budgetLeft = budgetTotal - budgeted;

  if (budgetLeft < 0) {
    return {
      kind: 'overspent',
      spentThisMonth: spent,
      totalBudget: budgetTotal,
      budgetedSpending: budgeted,
      budgetLeft,
      daysLeft,
      overspentAmount: -budgetLeft,
    };
  }

  return {
    kind: 'daily',
    spentThisMonth: spent,
    totalBudget: budgetTotal,
    budgetedSpending: budgeted,
    budgetLeft,
    daysLeft,
    dailyAmount: divideHalfUp(budgetLeft, daysLeft),
  };
}

export function lastMonthBudgetCopies(
  budgets: Budget[],
  currentMonth: string,
): { category: string; amount: number }[] {
  const lastMonth = previousMonth(currentMonth);
  return activeBudgets(budgets, lastMonth).map((row) => ({
    category: row.category,
    amount: row.amount,
  }));
}
