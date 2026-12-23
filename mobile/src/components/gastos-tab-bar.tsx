import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { ScalePress } from '@/components/motion';
import { useGastos } from '@/theme/use-gastos';

const TABS = [
  { href: '/' as const, label: 'Home', icon: 'home' as const, match: (path: string) => path === '/' },
  {
    href: '/transactions' as const,
    label: 'History',
    icon: 'history' as const,
    match: (path: string) => path.startsWith('/transactions'),
  },
  {
    href: '/budget' as const,
    label: 'Budget',
    icon: 'budget' as const,
    match: (path: string) => path.startsWith('/budget'),
  },
  {
    href: '/reports' as const,
    label: 'Reports',
    icon: 'reports' as const,
    match: (path: string) => path.startsWith('/reports'),
  },
];

export function GastosTabBar() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { colors } = useGastos();
  const [pending, setPending] = useState<{ from: string; href: string } | null>(null);
  const activePath = pending && pending.from === pathname ? pending.href : pathname;
  const hide =
    pathname.startsWith('/add') ||
    pathname.startsWith('/bills') ||
    pathname.startsWith('/settings');
  const translateY = useSharedValue(hide ? 90 : 0);
  const opacity = useSharedValue(hide ? 0 : 1);

  useEffect(() => {
    translateY.value = withTiming(hide ? 90 : 0, { duration: 240, easing: Easing.out(Easing.cubic) });
    opacity.value = withTiming(hide ? 0 : 1, { duration: 200 });
  }, [hide, opacity, translateY]);

  const barStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View
      pointerEvents={hide ? 'none' : 'box-none'}
      style={[
        {
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          paddingBottom: Math.max(insets.bottom, 12),
          paddingHorizontal: 16,
          alignItems: 'center',
        },
        barStyle,
      ]}>
      <View style={{ width: '100%', maxWidth: 398, position: 'relative' }}>
        <View
          style={{
            backgroundColor: colors.tabBar,
            borderRadius: 32,
            paddingHorizontal: 8,
            paddingVertical: 8,
            flexDirection: 'row',
            alignItems: 'center',
          }}>
          {TABS.slice(0, 2).map((tab) => (
            <TabButton
              key={tab.href}
              tab={tab}
              focused={tab.match(activePath)}
              colors={colors}
              onPress={() => {
                setPending({ from: pathname, href: tab.href });
                router.push(tab.href);
              }}
            />
          ))}
          <View style={{ width: 64 }} />
          {TABS.slice(2).map((tab) => (
            <TabButton
              key={tab.href}
              tab={tab}
              focused={tab.match(activePath)}
              colors={colors}
              onPress={() => {
                setPending({ from: pathname, href: tab.href });
                router.push(tab.href);
              }}
            />
          ))}
        </View>
        <ScalePress
          onPress={() => router.push('/add')}
          scaleTo={0.9}
          style={{
            position: 'absolute',
            top: -16,
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: '#FFFFFF',
            alignItems: 'center',
            justifyContent: 'center',
            left: '50%',
            marginLeft: -28,
          }}>
          <Icon name="plus" color="#111111" size={26} />
        </ScalePress>
      </View>
    </Animated.View>
  );
}

function TabButton({
  tab,
  focused,
  colors,
  onPress,
}: {
  tab: (typeof TABS)[number];
  focused: boolean;
  colors: { cream: string; tabInactive: string };
  onPress: () => void;
}) {
  const highlight = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    highlight.value = withTiming(focused ? 1 : 0, { duration: 180, easing: Easing.out(Easing.cubic) });
  }, [focused, highlight]);

  const pillStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(highlight.value, [0, 1], ['transparent', colors.cream]),
    transform: [{ scale: 0.94 + highlight.value * 0.06 }],
    opacity: 0.72 + highlight.value * 0.28,
  }));

  return (
    <ScalePress
      onPress={onPress}
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 22,
        paddingVertical: 8,
      }}>
      <Animated.View
        style={[
          {
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 22,
            paddingVertical: 8,
            paddingHorizontal: 10,
            minWidth: 64,
          },
          pillStyle,
        ]}>
        <Icon name={tab.icon} color={focused ? '#111111' : colors.tabInactive} size={18} />
        <Text
          style={{
            marginTop: 2,
            fontSize: 11,
            fontWeight: focused ? '700' : '500',
            color: focused ? '#111111' : colors.tabInactive,
          }}>
          {tab.label}
        </Text>
      </Animated.View>
    </ScalePress>
  );
}
