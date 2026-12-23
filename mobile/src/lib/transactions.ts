import type { Category, Transaction, TransactionFilters } from '@/lib/types';

export function groupTransactionsByDay(
  transactions: Transaction[],
): { date: string; items: Transaction[] }[] {
  const groups = new Map<string, Transaction[]>();
  const sorted = [...transactions].sort((a, b) => {
    if (a.date === b.date) {
      return b.created_at.localeCompare(a.created_at);
    }
    return b.date.localeCompare(a.date);
  });
  for (const row of sorted) {
    const list = groups.get(row.date) ?? [];
    list.push(row);
    groups.set(row.date, list);
  }
  return [...groups.entries()].map(([date, items]) => ({ date, items }));
}

export function filterTransactions(
  transactions: Transaction[],
  categories: Category[],
  filters: TransactionFilters,
): Transaction[] {
  const categoryName = new Map(categories.map((category) => [category.id, category.name]));
  const query = filters.query.trim().toLowerCase();

  return transactions.filter((row) => {
    if (row.deleted_at) {
      return false;
    }
    if (filters.type !== 'all' && row.type !== filters.type) {
      return false;
    }
    if (
      filters.accountId !== 'all' &&
      row.account !== filters.accountId &&
      row.destination_account !== filters.accountId
    ) {
      return false;
    }
    if (filters.categoryId !== 'all' && row.category !== filters.categoryId) {
      return false;
    }
    if (filters.fromDate && row.date < filters.fromDate) {
      return false;
    }
    if (filters.toDate && row.date > filters.toDate) {
      return false;
    }
    if (!query) {
      return true;
    }
    const note = row.note.toLowerCase();
    const name = row.category ? (categoryName.get(row.category) ?? '').toLowerCase() : '';
    return note.includes(query) || name.includes(query);
  });
}

export const UNDO_WINDOW_MS = 10_000;
