export const MAX_CENTAVOS = 999_999_999_999;

export function assertCentavos(value: number): number {
  if (!Number.isInteger(value)) {
    throw new Error('Money must be whole centavos.');
  }
  if (Math.abs(value) > MAX_CENTAVOS) {
    throw new Error('Amount exceeds the allowed maximum.');
  }
  return value;
}

export function requirePositiveCentavos(value: number): number {
  const amount = assertCentavos(value);
  if (amount <= 0) {
    throw new Error('Amount must be greater than zero.');
  }
  return amount;
}

export function parsePesoInputToCentavos(input: string): number {
  const trimmed = input.trim().replace(/,/g, '');
  if (!trimmed) {
    throw new Error('Enter an amount.');
  }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    throw new Error('Use pesos with at most two decimal places.');
  }
  const [pesosPart, centsPart = ''] = trimmed.split('.');
  const pesos = Number.parseInt(pesosPart, 10);
  const cents = Number.parseInt(centsPart.padEnd(2, '0') || '0', 10);
  return requirePositiveCentavos(pesos * 100 + cents);
}

export function parseOpeningPesosToCentavos(input: string): number {
  const trimmed = input.trim().replace(/,/g, '');
  if (!trimmed) {
    return 0;
  }
  return parseNonNegativePesosToCentavos(trimmed);
}

export function parseNonNegativePesosToCentavos(input: string): number {
  const trimmed = input.trim().replace(/,/g, '');
  if (!trimmed) {
    throw new Error('Enter an amount.');
  }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    throw new Error('Use pesos with at most two decimal places.');
  }
  const [pesosPart, centsPart = ''] = trimmed.split('.');
  const pesos = Number.parseInt(pesosPart, 10);
  const cents = Number.parseInt(centsPart.padEnd(2, '0') || '0', 10);
  return assertCentavos(pesos * 100 + cents);
}

export function draftToCentavos(draft: string): number {
  if (!draft || draft === '.') {
    return 0;
  }
  const normalized = draft.endsWith('.') ? `${draft}00` : draft;
  try {
    return parseNonNegativePesosToCentavos(normalized);
  } catch {
    return 0;
  }
}

export function centavosToPesoInput(centavos: number): string {
  const amount = assertCentavos(centavos);
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  const pesos = Math.floor(abs / 100);
  const cents = abs % 100;
  return `${sign}${pesos}.${cents.toString().padStart(2, '0')}`;
}

export function formatPhp(centavos: number): string {
  const amount = assertCentavos(centavos);
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  const pesos = Math.floor(abs / 100);
  const cents = abs % 100;
  const grouped = pesos.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}₱${grouped}.${cents.toString().padStart(2, '0')}`;
}

export function formatPhpCompact(centavos: number): string {
  const amount = assertCentavos(centavos);
  if (amount % 100 === 0) {
    const sign = amount < 0 ? '-' : '';
    const pesos = Math.abs(amount) / 100;
    const grouped = pesos.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `${sign}₱${grouped}`;
  }
  return formatPhp(amount);
}

export function formatPhpThousands(centavos: number): string {
  const amount = assertCentavos(centavos);
  const pesos = amount / 100;
  if (Math.abs(pesos) >= 1000) {
    const thousands = pesos / 1000;
    const rounded = Math.round(thousands * 10) / 10;
    return `₱${rounded.toFixed(1).replace(/\.0$/, '')}k`;
  }
  return formatPhpCompact(amount);
}

export function appendPesoKey(draft: string, key: string): string {
  if (key === '.') {
    if (draft.includes('.')) {
      return draft;
    }
    return draft === '' ? '0.' : `${draft}.`;
  }
  if (!/^\d$/.test(key)) {
    return draft;
  }
  if (draft.includes('.')) {
    const cents = draft.split('.')[1] ?? '';
    if (cents.length >= 2) {
      return draft;
    }
    return `${draft}${key}`;
  }
  const next = draft === '0' ? key : `${draft}${key}`;
  const pesos = Number.parseInt(next, 10);
  if (!Number.isInteger(pesos) || pesos * 100 > MAX_CENTAVOS) {
    return draft;
  }
  return next;
}

export function backspacePesoDraft(draft: string): string {
  return draft.slice(0, -1);
}
