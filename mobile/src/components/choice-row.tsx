import { Pressable, ScrollView, Text, View } from 'react-native';

type Option = { id: string; label: string; color?: string };

type Props = {
  options: Option[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

export function ChoiceRow({ options, selectedId, onSelect }: Props) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-2">
      {options.map((option) => {
        const selected = option.id === selectedId;
        return (
          <Pressable
            key={option.id}
            onPress={() => onSelect(option.id)}
            className={`mr-2 rounded-full border px-3 py-2 ${
              selected
                ? 'border-peso bg-peso dark:border-peso-dark dark:bg-peso-dark'
                : 'border-ink-100 bg-white dark:border-ink-700 dark:bg-ink-900'
            }`}>
            <View className="flex-row items-center">
              {option.color ? (
                <View
                  className="mr-2 h-3 w-3 rounded-full"
                  style={{ backgroundColor: option.color }}
                />
              ) : null}
              <Text
                className={`text-sm ${
                  selected
                    ? 'font-semibold text-white dark:text-ink-900'
                    : 'text-ink-900 dark:text-ink-50'
                }`}>
                {option.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
