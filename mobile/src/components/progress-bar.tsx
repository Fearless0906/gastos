import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { BudgetWarning } from '@/lib/budgets';
import { useGastos } from '@/theme/use-gastos';

type Props = {
  percent: number;
  warning?: BudgetWarning;
  color?: string;
};

export function ProgressBar({ percent, warning, color }: Props) {
  const { colors } = useGastos();
  const width = Math.max(0, Math.min(100, percent));
  const fill =
    color ??
    (warning === 'over' ? colors.danger : warning === 'near' ? colors.brown : colors.black);
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(width, { duration: 520, easing: Easing.out(Easing.cubic) });
  }, [progress, width]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${progress.value}%`,
  }));

  return (
    <View
      style={{
        height: 10,
        borderRadius: 999,
        backgroundColor: colors.line,
        overflow: 'hidden',
      }}>
      <Animated.View
        style={[{ height: 10, borderRadius: 999, backgroundColor: fill }, fillStyle]}
      />
    </View>
  );
}
