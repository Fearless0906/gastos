import { View } from 'react-native';

type Props = {
  name: 'add' | 'transactions' | 'settings';
  color: string;
};

export function TabIcon({ name, color }: Props) {
  if (name === 'add') {
    return (
      <View className="h-6 w-6 items-center justify-center">
        <View className="absolute h-0.5 w-4 rounded-full" style={{ backgroundColor: color }} />
        <View className="absolute h-4 w-0.5 rounded-full" style={{ backgroundColor: color }} />
      </View>
    );
  }

  if (name === 'transactions') {
    return (
      <View className="h-6 w-6 items-center justify-center gap-1">
        <View className="h-0.5 w-4 rounded-full" style={{ backgroundColor: color }} />
        <View className="h-0.5 w-4 rounded-full" style={{ backgroundColor: color }} />
        <View className="h-0.5 w-4 rounded-full" style={{ backgroundColor: color }} />
      </View>
    );
  }

  return (
    <View className="h-6 w-6 items-center justify-center">
      <View
        className="h-4 w-4 rounded-full border-2"
        style={{ borderColor: color }}
      />
      <View
        className="absolute h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: color }}
      />
    </View>
  );
}
