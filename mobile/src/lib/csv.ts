import { dateInMonth, monthStart } from '@/lib/manila';
import { centavosToPesoInput } from '@/lib/money';
import type { Account, Category, Transaction } from '@/lib/types';

export const CSV_HEADER = [
  'date',
  'type',
  'amount',
  'account',
  'destination_account',
  'category',
  'note',
] as const;

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function transactionsForCsvMonth(
  transactions: Transaction[],
  month: string,
): Transaction[] {
  const start = monthStart(month);
  return transactions
    .filter((row) => row.deleted_at === null && dateInMonth(row.date, start))
    .sort((left, right) => {
      if (left.date === right.date) {
        return left.created_at.localeCompare(right.created_at);
      }
      return left.date.localeCompare(right.date);
    });
}

export function buildTransactionsCsv(
  transactions: Transaction[],
  accounts: Account[],
  categories: Category[],
  month: string,
): string {
  const accountName = new Map(accounts.map((row) => [row.id, row.name]));
  const categoryName = new Map(categories.map((row) => [row.id, row.name]));
  const lines = [CSV_HEADER.join(',')];
  for (const row of transactionsForCsvMonth(transactions, month)) {
    lines.push(
      [
        row.date,
        row.type,
        centavosToPesoInput(row.amount),
        accountName.get(row.account) ?? '',
        row.destination_account ? (accountName.get(row.destination_account) ?? '') : '',
        row.category ? (categoryName.get(row.category) ?? '') : '',
        row.note,
      ]
        .map(csvEscape)
        .join(','),
    );
  }
  return `${lines.join('\n')}\n`;
}

export function csvFileName(month: string): string {
  return `gastos-${monthStart(month).slice(0, 7)}.csv`;
}
