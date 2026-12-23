import { describe, expect, it } from 'vitest';

import {
  appendPesoKey,
  draftToCentavos,
  formatPhp,
  parsePesoInputToCentavos,
  requirePositiveCentavos,
} from '@/lib/money';

describe('money', () => {
  it('parses pesos into centavos without floats', () => {
    expect(parsePesoInputToCentavos('150.50')).toBe(15050);
    expect(parsePesoInputToCentavos('150')).toBe(15000);
  });

  it('rejects zero, negatives, and extra decimals', () => {
    expect(() => parsePesoInputToCentavos('0')).toThrow();
    expect(() => parsePesoInputToCentavos('1.234')).toThrow();
    expect(() => requirePositiveCentavos(0)).toThrow();
  });

  it('formats centavos as PHP', () => {
    expect(formatPhp(15050)).toBe('₱150.50');
    expect(formatPhp(100000000)).toBe('₱1,000,000.00');
  });

  it('builds keypad amounts as pesos with a decimal key', () => {
    let draft = '';
    for (const key of ['1', '5', '0', '.', '5', '0']) {
      draft = appendPesoKey(draft, key);
    }
    expect(draft).toBe('150.50');
    expect(draftToCentavos(draft)).toBe(15050);
  });
});
