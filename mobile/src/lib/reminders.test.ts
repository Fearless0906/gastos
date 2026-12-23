import { beforeEach, describe, expect, it, vi } from 'vitest';

import { rescheduleBillReminders } from '@/lib/reminders';
import type { Category, RecurringTransaction } from '@/lib/types';

const notifications = vi.hoisted(() => ({
  setNotificationHandler: vi.fn(),
  setNotificationChannelAsync: vi.fn(),
  getPermissionsAsync: vi.fn(),
  requestPermissionsAsync: vi.fn(),
  cancelAllScheduledNotificationsAsync: vi.fn(),
  scheduleNotificationAsync: vi.fn(),
  AndroidImportance: { HIGH: 6 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

const platform = vi.hoisted(() => ({ OS: 'android' }));

vi.mock('expo-notifications', () => notifications);
vi.mock('react-native', () => ({
  Platform: platform,
}));

const bill: RecurringTransaction = {
  id: 'bill-1',
  owner: 'owner',
  amount: 89900,
  account: 'account-1',
  category: 'category-1',
  frequency: 'monthly',
  next_due_date: '2026-12-28',
  active: 1,
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
  deleted_at: null,
  sync_status: 'pending',
  last_synced_at: null,
};

const category: Category = {
  id: 'category-1',
  owner: 'owner',
  name: 'Internet',
  icon: 'wifi',
  color: '#000000',
  type: 'expense',
  created_at: '2026-12-01T00:00:00.000Z',
  updated_at: '2026-12-01T00:00:00.000Z',
  deleted_at: null,
  sync_status: 'pending',
  last_synced_at: null,
};

describe('bill reminder scheduling', () => {
  beforeEach(() => {
    platform.OS = 'android';
    notifications.setNotificationChannelAsync.mockReset();
    notifications.getPermissionsAsync.mockReset();
    notifications.requestPermissionsAsync.mockReset();
    notifications.cancelAllScheduledNotificationsAsync.mockReset();
    notifications.scheduleNotificationAsync.mockReset();
    notifications.getPermissionsAsync.mockResolvedValue({ status: 'granted' });
    notifications.cancelAllScheduledNotificationsAsync.mockResolvedValue(undefined);
    notifications.scheduleNotificationAsync.mockResolvedValue('id');
  });

  it('keeps scheduling when Android channel setup is rejected', async () => {
    notifications.setNotificationChannelAsync.mockRejectedValue(
      new Error('ExpoNotificationChannelManager.setNotificationChannelAsync'),
    );

    await expect(
      rescheduleBillReminders([bill], [category], new Date('2026-12-20T00:00:00.000Z')),
    ).resolves.toBeUndefined();

    expect(notifications.getPermissionsAsync).toHaveBeenCalled();
    expect(notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
    expect(notifications.scheduleNotificationAsync.mock.calls[0]?.[0].trigger.channelId).toBe(
      'gastos-bills',
    );
  });
});
