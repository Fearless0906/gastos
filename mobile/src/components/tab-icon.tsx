import { View } from 'react-native';

type Props = {
  name: 'home' | 'add' | 'transactions' | 'budget' | 'reports' | 'bills' | 'settings';
  color: string;
};

export function TabIcon({ name, color }: Props) {
  if (name === 'home') {
    return (
      <View className="h-6 w-6 items-center justify-center">
        <View
          className="h-3 w-3 rotate-45 border-l-2 border-t-2"
          style={{ borderColor: color, marginBottom: -4 }}
        />
        <View className="h-3 w-4 border-2" style={{ borderColor: color }} />
      </View>
    );
  }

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

  if (name === 'budget') {
    return (
      <View className="h-6 w-6 flex-row items-end justify-center gap-0.5">
        <View className="h-2 w-1.5 rounded-sm" style={{ backgroundColor: color }} />
        <View className="h-4 w-1.5 rounded-sm" style={{ backgroundColor: color }} />
        <View className="h-3 w-1.5 rounded-sm" style={{ backgroundColor: color }} />
      </View>
    );
  }

  if (name === 'bills') {
    return (
      <View className="h-6 w-6 items-center justify-center">
        <View className="h-5 w-4 rounded-sm border-2" style={{ borderColor: color }} />
        <View className="absolute h-0.5 w-2 rounded-full" style={{ backgroundColor: color }} />
      </View>
    );
  }

  if (name === 'reports') {
    return (
      <View className="h-6 w-6 items-center justify-center">
        <View className="h-4 w-4 rounded-full border-2" style={{ borderColor: color }} />
        <View
          className="absolute h-2 w-0.5"
          style={{ backgroundColor: color, transform: [{ rotate: '40deg' }] }}
        />
      </View>
    );
  }

  return (
    <View className="h-6 w-6 items-center justify-center">
      <View className="h-4 w-4 rounded-full border-2" style={{ borderColor: color }} />
      <View className="absolute h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
    </View>
  );
}
