import { Text, View } from 'react-native';

type Props = {
  percent: number;
  label: string;
};

export function ProgressBar({ percent, label }: Props) {
  const width = Math.max(0, Math.min(100, percent));
  return (
    <View>
      <View className="h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-900">
        <View className="h-2 rounded-full bg-peso dark:bg-peso-dark" style={{ width: `${width}%` }} />
      </View>
      <Text className="mt-1 text-xs text-ink-700 dark:text-ink-100">{label}</Text>
    </View>
  );
}
