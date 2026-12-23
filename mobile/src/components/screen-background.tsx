import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FadeInView } from '@/components/motion';
import { useGastos } from '@/theme/use-gastos';

export function ScreenBackground({
  children,
  padded = true,
}: {
  children: ReactNode;
  padded?: boolean;
}) {
  const { colors } = useGastos();
  const insets = useSafeAreaInsets();

  return (
    <LinearGradient colors={[...colors.gradient]} style={{ flex: 1 }}>
      <FadeInView>
        <View
          style={{
            flex: 1,
            paddingTop: padded ? insets.top : 0,
            width: '100%',
            maxWidth: 430,
            alignSelf: 'center',
          }}>
          {children}
        </View>
      </FadeInView>
    </LinearGradient>
  );
}
