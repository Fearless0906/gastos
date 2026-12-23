import { Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import type { BudgetWarning } from '@/lib/budgets';
import { useGastos } from '@/theme/use-gastos';

export function StatusChip({
  warning,
  percent,
}: {
  warning: BudgetWarning;
  percent?: number;
}) {
  const { colors } = useGastos();
  const background =
    warning === 'over' ? colors.dangerSoft : warning === 'near' ? colors.goldSoft : colors.successSoft;
  const foreground =
    warning === 'over' ? colors.danger : warning === 'near' ? colors.brown : colors.success;
  const label =
    warning === 'over'
      ? `${percent ?? 100}% · Limit reached`
      : warning === 'near'
        ? `${percent ?? 0}% used · Near limit`
        : `${percent ?? 0}% used · On track`;

  return (
    <View
      style={{
        backgroundColor: background,
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 4,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
      }}>
      <Icon
        name={warning === 'ok' ? 'check' : 'warning'}
        color={foreground}
        size={12}
      />
      <Text style={{ color: foreground, fontSize: 11, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}
