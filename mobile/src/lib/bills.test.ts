import { describe, expect, it } from 'vitest';

import {
  addCalendarMonths,
  advanceDueDate,
  billReminders,
  manilaNineAm,
  upcomingBills,
} from '@/lib/bills';
import type { RecurringTransaction } from '@/lib/types';

function bill(overrides: Partial<RecurringTransaction> = {}): RecurringTransaction {
  return {
    id: 'bill-1',
    owner: 'owner',
    amount: 89900,
    account: 'account-1',
    category: 'category-1',
    frequency: 'monthly',
    next_due_date: '2026-12-28',
    active: 1,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    deleted_at: null,
    sync_status: 'pending',
    last_synced_at: null,
    ...overrides,
  };
}

describe('bill due dates', () => {
  it('advances weekly, monthly, and yearly due dates', () => {
    expect(advanceDueDate('2026-12-28', 'weekly')).toBe('2027-01-04');
    expect(advanceDueDate('2026-12-28', 'monthly')).toBe('2027-01-28');
    expect(advanceDueDate('2026-12-28', 'yearly')).toBe('2027-12-28');
  });

  it('clamps month-end dates instead of overflowing', () => {
    expect(addCalendarMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addCalendarMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(advanceDueDate('2026-01-31', 'yearly')).toBe('2027-01-31');
  });
});

describe('upcoming bills', () => {
  it('shows active bills due in the next 14 days including today', () => {
    const rows = upcomingBills(
      [
        bill({ id: 'today', next_due_date: '2026-12-23' }),
        bill({ id: 'window-end', next_due_date: '2027-01-05' }),
        bill({ id: 'too-late', next_due_date: '2027-01-06' }),
        bill({ id: 'overdue', next_due_date: '2026-12-22' }),
        bill({ id: 'inactive', next_due_date: '2026-12-24', active: 0 }),
        bill({ id: 'deleted', next_due_date: '2026-12-24', deleted_at: '2026-12-20T00:00:00.000Z' }),
      ],
      '2026-12-23',
    );
    expect(rows.map((row) => row.id)).toEqual(['today', 'window-end']);
  });
});

describe('bill reminders', () => {
  it('schedules 09:00 Asia/Manila on the due date and the day before', () => {
    const due = manilaNineAm('2026-12-28');
    expect(due.toISOString()).toBe('2026-12-28T01:00:00.000Z');
    const reminders = billReminders(
      [bill()],
      new Date('2026-12-26T00:00:00.000Z'),
    );
    expect(reminders.map((row) => row.kind)).toEqual(['day-before', 'due-date']);
    expect(reminders[0]?.fireAt.toISOString()).toBe('2026-12-27T01:00:00.000Z');
    expect(reminders[1]?.fireAt.toISOString()).toBe('2026-12-28T01:00:00.000Z');
  });

  it('skips inactive bills and reminder times that already passed', () => {
    const inactive = billReminders(
      [bill({ active: 0 })],
      new Date('2026-12-26T00:00:00.000Z'),
    );
    expect(inactive).toEqual([]);

    const afterDayBefore = billReminders(
      [bill()],
      new Date('2026-12-27T02:00:00.000Z'),
    );
    expect(afterDayBefore.map((row) => row.kind)).toEqual(['due-date']);
  });
});
