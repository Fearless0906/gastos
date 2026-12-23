import { describe, expect, it } from 'vitest';

import {
  dateInMonth,
  daysLeftIncludingToday,
  formatMonthLabel,
  manilaToday,
  monthEnd,
  monthStart,
  previousMonth,
  shiftMonth,
  transactionMonth,
} from '@/lib/manila';

describe('Manila month boundaries', () => {
  it('uses the Manila calendar when UTC is still the previous day', () => {
    const now = new Date('2026-12-31T16:30:00.000Z');
    expect(manilaToday(now)).toBe('2027-01-01');
  });

  it('keeps late Manila evening on the same calendar day', () => {
    const now = new Date('2026-12-31T15:30:00.000Z');
    expect(manilaToday(now)).toBe('2026-12-31');
  });

  it('computes December month bounds', () => {
    expect(monthStart('2026-12-23')).toBe('2026-12-01');
    expect(monthEnd('2026-12-23')).toBe('2026-12-31');
  });

  it('counts days left including today', () => {
    expect(daysLeftIncludingToday('2026-12-23')).toBe(9);
    expect(daysLeftIncludingToday('2026-12-31')).toBe(1);
    expect(daysLeftIncludingToday('2026-02-01')).toBe(28);
  });

  it('assigns a transaction to the month of its date', () => {
    expect(transactionMonth('2026-01-01')).toBe('2026-01-01');
    expect(dateInMonth('2026-01-31', '2026-01-01')).toBe(true);
    expect(dateInMonth('2026-02-01', '2026-01-01')).toBe(false);
    expect(dateInMonth('2025-12-31', '2026-01-01')).toBe(false);
  });

  it('shifts months across year boundaries', () => {
    expect(previousMonth('2026-01-15')).toBe('2025-12-01');
    expect(shiftMonth('2026-12-23', 1)).toBe('2027-01-01');
    expect(shiftMonth('2026-03-31', -1)).toBe('2026-02-01');
  });

  it('labels a Manila month without using the device time zone', () => {
    expect(formatMonthLabel('2026-12-23')).toBe('December 2026');
  });
});
