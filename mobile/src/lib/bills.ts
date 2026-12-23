import { parseIsoDate, shiftIsoDate } from '@/lib/manila';
import type { RecurringFrequency, RecurringTransaction } from '@/lib/types';

export const HOME_UPCOMING_BILL_DAYS = 14;
export const REMINDER_HOUR_MANILA = 9;

export function addCalendarMonths(isoDate: string, months: number): string {
  if (!Number.isInteger(months)) {
    throw new Error('Month shift must be a whole number.');
  }
  const { year, month, day } = parseIsoDate(isoDate);
  const shifted = new Date(Date.UTC(year, month - 1 + months, 1));
  const nextYear = shifted.getUTCFullYear();
  const nextMonth = shifted.getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(nextYear, nextMonth, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDay);
  return `${nextYear.toString().padStart(4, '0')}-${nextMonth.toString().padStart(2, '0')}-${clampedDay
    .toString()
    .padStart(2, '0')}`;
}

export function advanceDueDate(isoDate: string, frequency: RecurringFrequency): string {
  if (frequency === 'weekly') {
    return shiftIsoDate(isoDate, 7);
  }
  if (frequency === 'monthly') {
    return addCalendarMonths(isoDate, 1);
  }
  if (frequency === 'yearly') {
    return addCalendarMonths(isoDate, 12);
  }
  throw new Error('Frequency must be weekly, monthly, or yearly.');
}

export function isActiveBill(bill: RecurringTransaction): boolean {
  return bill.deleted_at === null && bill.active === 1;
}

export function upcomingBills(
  bills: RecurringTransaction[],
  today: string,
  days: number = HOME_UPCOMING_BILL_DAYS,
): RecurringTransaction[] {
  if (!Number.isInteger(days) || days <= 0) {
    throw new Error('Upcoming bill window must be a positive whole number of days.');
  }
  const lastDay = shiftIsoDate(today, days - 1);
  return bills
    .filter(
      (bill) =>
        isActiveBill(bill) && bill.next_due_date >= today && bill.next_due_date <= lastDay,
    )
    .sort((left, right) => {
      if (left.next_due_date === right.next_due_date) {
        return left.id.localeCompare(right.id);
      }
      return left.next_due_date.localeCompare(right.next_due_date);
    });
}

export function manilaNineAm(isoDate: string): Date {
  parseIsoDate(isoDate);
  return new Date(`${isoDate}T09:00:00+08:00`);
}

export type BillReminder = {
  billId: string;
  kind: 'day-before' | 'due-date';
  fireAt: Date;
  dueDate: string;
};

export function billReminders(
  bills: RecurringTransaction[],
  now: Date = new Date(),
): BillReminder[] {
  const reminders: BillReminder[] = [];
  for (const bill of bills) {
    if (!isActiveBill(bill)) {
      continue;
    }
    const dueAt = manilaNineAm(bill.next_due_date);
    const dayBeforeAt = manilaNineAm(shiftIsoDate(bill.next_due_date, -1));
    if (dayBeforeAt.getTime() > now.getTime()) {
      reminders.push({
        billId: bill.id,
        kind: 'day-before',
        fireAt: dayBeforeAt,
        dueDate: bill.next_due_date,
      });
    }
    if (dueAt.getTime() > now.getTime()) {
      reminders.push({
        billId: bill.id,
        kind: 'due-date',
        fireAt: dueAt,
        dueDate: bill.next_due_date,
      });
    }
  }
  return reminders;
}
