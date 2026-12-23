import { assertCentavos, centavosToPesoInput } from '@/lib/money';

export function centavosToDecimalString(centavos: number): string {
  return centavosToPesoInput(assertCentavos(centavos));
}

export function decimalStringToCentavos(value: string): number {
  const trimmed = value.trim();
  const negative = trimmed.startsWith('-');
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  if (!/^\d+(\.\d{1,2})?$/.test(unsigned)) {
    throw new Error('API amounts must be decimal strings with at most two places.');
  }
  const [pesosPart, centsPart = ''] = unsigned.split('.');
  const pesos = Number.parseInt(pesosPart, 10);
  const cents = Number.parseInt(centsPart.padEnd(2, '0') || '0', 10);
  const centavos = pesos * 100 + cents;
  return assertCentavos(negative ? -centavos : centavos);
}

export function optionalDecimalStringToCentavos(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  return decimalStringToCentavos(value);
}
