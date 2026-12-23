import { describe, expect, it } from 'vitest';

import { hashesMatch, isValidPin, pinDigestInput } from '@/lib/pin';

describe('PIN rules', () => {
  it('accepts 4 to 8 digits only', () => {
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin('12345678')).toBe(true);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('123456789')).toBe(false);
    expect(isValidPin('12ab')).toBe(false);
  });

  it('never puts the PIN in the digest input without a salt', () => {
    expect(pinDigestInput('abc', '1234')).toBe('abc:1234');
    expect(pinDigestInput('abc', '1234')).not.toBe('1234');
  });

  it('compares hashes without treating different lengths as equal', () => {
    expect(hashesMatch('abcd', 'abcd')).toBe(true);
    expect(hashesMatch('abcd', 'abce')).toBe(false);
    expect(hashesMatch('abcd', 'abc')).toBe(false);
  });
});
