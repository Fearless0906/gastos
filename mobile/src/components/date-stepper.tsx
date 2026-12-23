import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import { formatNumericDate, manilaToday, shiftIsoDate } from '@/lib/manila';
import { useGastos } from '@/theme/use-gastos';

type Props = {
  value: string;
  onChange: (value: string) => void;
};

export function DateStepper({ value, onChange }: Props) {
  const { colors } = useGastos();
  const today = manilaToday();
  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderRadius: 18,
        paddingHorizontal: 12,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
      <Pressable onPress={() => onChange(shiftIsoDate(value, -1))} style={{ padding: 6 }}>
        <Text style={{ color: colors.ink, fontSize: 18 }}>‹</Text>
      </Pressable>
      <Pressable
        onPress={() => onChange(today)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ color: colors.ink, fontSize: 15, fontWeight: '600' }}>
          {formatNumericDate(value)}
        </Text>
        <Icon name="calendar" color={colors.muted} size={16} />
      </Pressable>
      <Pressable onPress={() => onChange(shiftIsoDate(value, 1))} style={{ padding: 6 }}>
        <Text style={{ color: colors.ink, fontSize: 18 }}>›</Text>
      </Pressable>
    </View>
  );
}
