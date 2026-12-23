import { STARTER_EXPENSE_CATEGORIES } from '@/lib/seed';

export type CategoryIdentity = {
  name: string;
  icon: string;
  color: string;
  type: string;
};

export function isStarterExpenseCategory(category: CategoryIdentity): boolean {
  return STARTER_EXPENSE_CATEGORIES.some(
    (starter) =>
      starter.name === category.name &&
      starter.icon === category.icon &&
      starter.color === category.color &&
      category.type === 'expense',
  );
}

export function matchingSyncedCategoryId(
  local: CategoryIdentity & { id: string },
  synced: (CategoryIdentity & { id: string; deleted_at: string | null })[],
): string | null {
  const match = synced.find(
    (row) =>
      row.id !== local.id &&
      !row.deleted_at &&
      row.name === local.name &&
      row.type === local.type,
  );
  return match?.id ?? null;
}
