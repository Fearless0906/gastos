import { Pressable, Text, View } from 'react-native';

import { appendPesoKey, backspacePesoDraft, draftToCentavos, formatPhp } from '@/lib/money';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'] as const;

type Props = {
  draft: string;
  onChange: (draft: string) => void;
};

export function AmountKeypad({ draft, onChange }: Props) {
  function press(key: (typeof KEYS)[number]) {
    if (key === '⌫') {
      onChange(backspacePesoDraft(draft));
      return;
    }
    onChange(appendPesoKey(draft, key));
  }

  return (
    <View>
      <Text className="text-center text-5xl font-semibold text-ink-900 dark:text-ink-50">
        {formatPhp(draftToCentavos(draft))}
      </Text>
      <Text className="mt-1 text-center text-sm text-ink-700 dark:text-ink-100">
        Type pesos, then a decimal if needed
      </Text>
      <View className="mt-4 flex-row flex-wrap">
        {KEYS.map((key) => (
          <Pressable
            key={key}
            onPress={() => press(key)}
            className="h-16 w-1/3 items-center justify-center">
            <Text className="text-2xl font-medium text-ink-900 dark:text-ink-50">{key}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
