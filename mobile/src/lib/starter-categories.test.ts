import { describe, expect, it } from 'vitest';

import { isStarterExpenseCategory, matchingSyncedCategoryId } from '@/lib/starter-categories';

describe('starter category merge', () => {
  it('recognizes a seeded starter category', () => {
    expect(
      isStarterExpenseCategory({
        name: 'Food',
        icon: 'restaurant',
        color: '#C45C26',
        type: 'expense',
      }),
    ).toBe(true);
  });

  it('does not treat a renamed category as an unused starter seed', () => {
    expect(
      isStarterExpenseCategory({
        name: 'Lunch',
        icon: 'restaurant',
        color: '#C45C26',
        type: 'expense',
      }),
    ).toBe(false);
  });

  it('finds the already synced category with the same name and type', () => {
    expect(
      matchingSyncedCategoryId(
        { id: 'local-food', name: 'Food', icon: 'restaurant', color: '#C45C26', type: 'expense' },
        [
          {
            id: 'server-food',
            name: 'Food',
            icon: 'restaurant',
            color: '#C45C26',
            type: 'expense',
            deleted_at: null,
          },
        ],
      ),
    ).toBe('server-food');
  });
});
