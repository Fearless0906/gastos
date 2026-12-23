import { ScrollView, Text, View } from 'react-native';

import { CategoryBadge } from '@/components/category-badge';
import { ScalePress } from '@/components/motion';
import { useGastos } from '@/theme/use-gastos';

type Option = { id: string; label: string; color?: string; icon?: string };

type Props = {
  options: Option[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  wrap?: boolean;
};

export function ChoiceRow({ options, selectedId, onSelect, wrap = false }: Props) {
  const { colors } = useGastos();

  const chips = options.map((option) => {
    const selected = option.id === selectedId;
    return (
      <ScalePress
        key={option.id}
        onPress={() => onSelect(option.id)}
        scaleTo={0.94}
        style={{
          marginRight: wrap ? 0 : 8,
          borderRadius: 999,
          paddingHorizontal: 12,
          paddingVertical: 8,
          backgroundColor: selected ? colors.cream : colors.card,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
        }}>
        {option.icon || option.color ? (
          <CategoryBadge name={option.label} icon={option.icon} size={18} />
        ) : null}
        <Text
          style={{
            color: colors.ink,
            fontSize: 13,
            fontWeight: selected ? '700' : '500',
          }}>
          {option.label}
        </Text>
      </ScalePress>
    );
  });

  if (wrap) {
    return <View style={{ marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{chips}</View>;
  }

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
      {chips}
    </ScrollView>
  );
}
