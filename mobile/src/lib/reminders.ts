import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { billReminders } from '@/lib/bills';
import type { Category, RecurringTransaction } from '@/lib/types';

const CHANNEL_ID = 'gastos-bills';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

async function prepareAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Bill reminders',
      importance: AndroidImportance.HIGH,
    });
  } catch {
    // Expo Go on Android can reject channel writes after creating the channel.
    // Scheduling still works because expo-notifications falls back when needed.
  }
}

export async function ensureBillReminderPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }
  await prepareAndroidChannel();
  const existing = await Notifications.getPermissionsAsync();
  if (existing.status === 'granted') {
    return true;
  }
  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === 'granted';
}

export async function rescheduleBillReminders(
  bills: RecurringTransaction[],
  categories: Category[],
  now: Date = new Date(),
): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }
  try {
    const allowed = await ensureBillReminderPermissions();
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!allowed) {
      return;
    }
    const categoryName = new Map(categories.map((row) => [row.id, row.name]));
    for (const reminder of billReminders(bills, now)) {
      const bill = bills.find((row) => row.id === reminder.billId);
      const label = bill ? (categoryName.get(bill.category) ?? 'Bill') : 'Bill';
      const when = reminder.kind === 'day-before' ? 'tomorrow' : 'today';
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Bill reminder',
          body: `${label} is due ${when}. Open Gastos to confirm the payment.`,
          data: { billId: reminder.billId },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: reminder.fireAt,
          channelId: CHANNEL_ID,
        },
      });
    }
  } catch {
    // Keep the rest of the app usable if the device notification APIs fail.
  }
}
