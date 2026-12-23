import { Pressable, Text, View } from 'react-native';

import { formatDayHeading, manilaToday, shiftIsoDate } from '@/lib/manila';

type Props = {
  value: string;
  onChange: (value: string) => void;
};

export function DateStepper({ value, onChange }: Props) {
  const today = manilaToday();
  return (
    <View className="mt-2 flex-row items-center justify-between rounded-2xl bg-white px-3 py-3 dark:bg-ink-900">
      <Pressable onPress={() => onChange(shiftIsoDate(value, -1))} className="px-3 py-2">
        <Text className="text-lg text-ink-900 dark:text-ink-50">‹</Text>
      </Pressable>
      <Pressable onPress={() => onChange(today)}>
        <Text className="text-base font-medium text-ink-900 dark:text-ink-50">
          {formatDayHeading(value, today)}
        </Text>
        <Text className="text-center text-xs text-ink-700 dark:text-ink-100">{value}</Text>
      </Pressable>
      <Pressable onPress={() => onChange(shiftIsoDate(value, 1))} className="px-3 py-2">
        <Text className="text-lg text-ink-900 dark:text-ink-50">›</Text>
      </Pressable>
    </View>
  );
}
