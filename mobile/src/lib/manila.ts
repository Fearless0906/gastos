const MANILA = 'Asia/Manila';

function manilaParts(now: Date): { year: string; month: string; day: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: MANILA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    year: lookup.year ?? '1970',
    month: lookup.month ?? '01',
    day: lookup.day ?? '01',
  };
}

export function manilaToday(now: Date = new Date()): string {
  const { year, month, day } = manilaParts(now);
  return `${year}-${month}-${day}`;
}

export function parseIsoDate(value: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new Error('Date must be YYYY-MM-DD.');
  }
  return {
    year: Number.parseInt(match[1], 10),
    month: Number.parseInt(match[2], 10),
    day: Number.parseInt(match[3], 10),
  };
}

export function monthStart(isoDate: string): string {
  const { year, month } = parseIsoDate(isoDate);
  return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-01`;
}

export function monthEnd(isoDate: string): string {
  const { year, month } = parseIsoDate(isoDate);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${lastDay
    .toString()
    .padStart(2, '0')}`;
}

export function daysLeftIncludingToday(today: string): number {
  const { day } = parseIsoDate(today);
  const { day: lastDay } = parseIsoDate(monthEnd(today));
  return lastDay - day + 1;
}

export function transactionMonth(isoDate: string): string {
  return monthStart(isoDate);
}

export function dateInMonth(isoDate: string, month: string): boolean {
  const start = monthStart(month);
  const end = monthEnd(start);
  return isoDate >= start && isoDate <= end;
}

export function shiftIsoDate(isoDate: string, days: number): string {
  const { year, month, day } = parseIsoDate(isoDate);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  const yyyy = shifted.getUTCFullYear().toString().padStart(4, '0');
  const mm = (shifted.getUTCMonth() + 1).toString().padStart(2, '0');
  const dd = shifted.getUTCDate().toString().padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function shiftMonth(isoDate: string, months: number): string {
  if (!Number.isInteger(months)) {
    throw new Error('Month shift must be a whole number.');
  }
  const { year, month } = parseIsoDate(monthStart(isoDate));
  const shifted = new Date(Date.UTC(year, month - 1 + months, 1));
  const yyyy = shifted.getUTCFullYear().toString().padStart(4, '0');
  const mm = (shifted.getUTCMonth() + 1).toString().padStart(2, '0');
  return `${yyyy}-${mm}-01`;
}

export function previousMonth(isoDate: string): string {
  return shiftMonth(isoDate, -1);
}

export function formatMonthLabel(isoDate: string): string {
  const { year, month } = parseIsoDate(monthStart(isoDate));
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-PH', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDayHeading(isoDate: string, today: string): string {
  if (isoDate === today) {
    return 'Today';
  }
  if (isoDate === shiftIsoDate(today, -1)) {
    return 'Yesterday';
  }
  const { year, month, day } = parseIsoDate(isoDate);
  const label = new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return label;
}

export function formatNumericDate(isoDate: string): string {
  const { year, month, day } = parseIsoDate(isoDate);
  return `${month.toString().padStart(2, '0')}/${day.toString().padStart(2, '0')}/${year}`;
}

export function formatShortMonthDay(isoDate: string): string {
  const { year, month, day } = parseIsoDate(isoDate);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDayGroupHeading(isoDate: string, today: string): string {
  const short = formatShortMonthDay(isoDate);
  if (isoDate === today) {
    return `Today, ${short}`;
  }
  if (isoDate === shiftIsoDate(today, -1)) {
    return `Yesterday, ${short}`;
  }
  return formatDayHeading(isoDate, today);
}

export function daysUntil(isoDate: string, today: string): number {
  const start = parseIsoDate(today);
  const end = parseIsoDate(isoDate);
  const from = Date.UTC(start.year, start.month - 1, start.day);
  const to = Date.UTC(end.year, end.month - 1, end.day);
  return Math.round((to - from) / 86_400_000);
}

export function nowIso(): string {
  return new Date().toISOString();
}
