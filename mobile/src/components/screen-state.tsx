import { ActivityIndicator, Pressable, Text, View } from 'react-native';

type Props = {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function LoadingState({ label = 'Loading' }: { label?: string }) {
  return (
    <View className="flex-1 items-center justify-center bg-ink-50 px-6 dark:bg-ink-900">
      <ActivityIndicator />
      <Text className="mt-3 text-base text-ink-700 dark:text-ink-100">{label}</Text>
    </View>
  );
}

export function MessageState({ title, message, actionLabel, onAction }: Props) {
  return (
    <View className="flex-1 items-center justify-center bg-ink-50 px-6 dark:bg-ink-900">
      <Text className="text-center text-xl font-semibold text-ink-900 dark:text-ink-50">{title}</Text>
      <Text className="mt-2 text-center text-base text-ink-700 dark:text-ink-100">{message}</Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          className="mt-5 rounded-full bg-peso px-5 py-3 dark:bg-peso-dark">
          <Text className="text-base font-semibold text-white dark:text-ink-900">{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function OfflineBanner({ visible }: { visible: boolean }) {
  if (!visible) {
    return null;
  }
  return (
    <View className="bg-ink-100 px-4 py-2 dark:bg-ink-700">
      <Text className="text-center text-sm text-ink-900 dark:text-ink-50">
        Offline — changes stay on this device
      </Text>
    </View>
  );
}
