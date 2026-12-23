import { View } from 'react-native';

import type { BudgetWarning } from '@/lib/budgets';
import { useKubo } from '@/theme/use-kubo';

type Props = {
  percent: number;
  warning?: BudgetWarning;
  color?: string;
};

export function ProgressBar({ percent, warning, color }: Props) {
  const { colors } = useKubo();
  const width = Math.max(0, Math.min(100, percent));
  const fill =
    color ??
    (warning === 'over' ? colors.danger : warning === 'near' ? colors.brown : colors.black);

  return (
    <View
      style={{
        height: 10,
        borderRadius: 999,
        backgroundColor: colors.line,
        overflow: 'hidden',
      }}>
      <View style={{ height: 10, width: `${width}%`, borderRadius: 999, backgroundColor: fill }} />
    </View>
  );
}
