import { describe, expect, it } from 'vitest';

import { shouldApplyServerRow } from '@/lib/sync-merge';

describe('sync merge', () => {
  it('inserts a server row the device does not have', () => {
    expect(shouldApplyServerRow(null, '2026-12-23T04:00:00.000Z')).toBe('insert');
  });

  it('applies a newer server row over a synced local row', () => {
    expect(
      shouldApplyServerRow(
        { sync_status: 'synced', last_synced_at: '2026-12-23T03:00:00.000Z' },
        '2026-12-23T04:00:00.000Z',
      ),
    ).toBe('apply');
  });

  it('keeps a pending local edit when the server has not changed since last sync', () => {
    expect(
      shouldApplyServerRow(
        { sync_status: 'pending', last_synced_at: '2026-12-23T04:00:00.000Z' },
        '2026-12-23T04:00:00.000Z',
      ),
    ).toBe('keep-pending');
  });

  it('overwrites a pending local edit when the server already received a later write', () => {
    expect(
      shouldApplyServerRow(
        { sync_status: 'pending', last_synced_at: '2026-12-23T03:00:00.000Z' },
        '2026-12-23T04:00:00.000Z',
      ),
    ).toBe('overwrite-pending');
  });

  it('keeps a never-synced pending row so the later push can be received by the server', () => {
    expect(
      shouldApplyServerRow(
        { sync_status: 'pending', last_synced_at: null },
        '2026-12-23T04:00:00.000Z',
      ),
    ).toBe('keep-pending');
  });
});
