import { spentThisMonth } from '@/lib/budgets';
import { monthStart, shiftMonth } from '@/lib/manila';
import type { Transaction } from '@/lib/types';

export const REPORT_TREND_MONTHS = 6;

export type MonthSpend = {
  month: string;
  amount: number;
};

export type MonthComparison = {
  currentMonth: string;
  previousMonth: string;
  currentSpent: number;
  previousSpent: number;
  difference: number;
};

export function sixMonthTrend(transactions: Transaction[], month: string): MonthSpend[] {
  const current = monthStart(month);
  const rows: MonthSpend[] = [];
  for (let offset = REPORT_TREND_MONTHS - 1; offset >= 0; offset -= 1) {
    const trendMonth = shiftMonth(current, -offset);
    rows.push({
      month: trendMonth,
      amount: spentThisMonth(transactions, trendMonth),
    });
  }
  return rows;
}

export function compareWithLastMonth(
  transactions: Transaction[],
  month: string,
): MonthComparison {
  const currentMonth = monthStart(month);
  const previous = shiftMonth(currentMonth, -1);
  const currentSpent = spentThisMonth(transactions, currentMonth);
  const previousSpent = spentThisMonth(transactions, previous);
  return {
    currentMonth,
    previousMonth: previous,
    currentSpent,
    previousSpent,
    difference: currentSpent - previousSpent,
  };
}
