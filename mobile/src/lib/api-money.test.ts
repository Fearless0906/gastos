import { describe, expect, it } from 'vitest';

import { centavosToDecimalString, decimalStringToCentavos } from '@/lib/api-money';

describe('API money conversion', () => {
  it('converts centavos to a two-place decimal string', () => {
    expect(centavosToDecimalString(15050)).toBe('150.50');
    expect(centavosToDecimalString(0)).toBe('0.00');
  });

  it('converts decimal strings back to integer centavos', () => {
    expect(decimalStringToCentavos('150.50')).toBe(15050);
    expect(decimalStringToCentavos('0.00')).toBe(0);
  });

  it('rejects JSON-style floats and extra decimal places', () => {
    expect(() => decimalStringToCentavos('150.505')).toThrow();
    expect(() => decimalStringToCentavos('1e2')).toThrow();
  });
});
