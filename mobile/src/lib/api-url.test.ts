import { describe, expect, it } from 'vitest';

import { resolveApiBaseUrl } from '@/lib/api-url';

describe('resolveApiBaseUrl', () => {
  it('keeps the configured loopback URL on web', () => {
    expect(resolveApiBaseUrl('http://127.0.0.1:8000', 'web', '10.13.82.210:8082')).toBe(
      'http://127.0.0.1:8000',
    );
  });

  it('rewrites loopback to the Expo packager host on a phone', () => {
    expect(resolveApiBaseUrl('http://127.0.0.1:8000', 'android', '10.13.82.210:8082')).toBe(
      'http://10.13.82.210:8000',
    );
  });

  it('uses the Android emulator host alias when the packager host is loopback', () => {
    expect(resolveApiBaseUrl('http://127.0.0.1:8000/', 'android', '127.0.0.1:8081')).toBe(
      'http://10.0.2.2:8000',
    );
  });

  it('leaves an explicit LAN API URL unchanged', () => {
    expect(resolveApiBaseUrl('http://192.168.1.20:8000', 'android', '10.13.82.210:8082')).toBe(
      'http://192.168.1.20:8000',
    );
  });
});
