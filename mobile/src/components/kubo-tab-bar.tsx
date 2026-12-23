import { router, usePathname } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { useKubo } from '@/theme/use-kubo';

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

export function KuboTabBar() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { colors } = useKubo();
  const hide =
    pathname.startsWith('/add') ||
    pathname.startsWith('/bills') ||
    pathname.startsWith('/settings');

  if (hide) {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingBottom: Math.max(insets.bottom, 12),
        paddingHorizontal: 16,
        alignItems: 'center',
      }}>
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
            <TabButton key={tab.href} tab={tab} focused={tab.match(pathname)} colors={colors} />
          ))}
          <View style={{ width: 64 }} />
          {TABS.slice(2).map((tab) => (
            <TabButton key={tab.href} tab={tab} focused={tab.match(pathname)} colors={colors} />
          ))}
        </View>
        <Pressable
          onPress={() => router.push('/add')}
          style={{
            position: 'absolute',
            alignSelf: 'center',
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
        </Pressable>
      </View>
    </View>
  );
}

function TabButton({
  tab,
  focused,
  colors,
}: {
  tab: (typeof TABS)[number];
  focused: boolean;
  colors: { cream: string; tabInactive: string };
}) {
  return (
    <Pressable
      onPress={() => router.push(tab.href)}
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? colors.cream : 'transparent',
        borderRadius: 22,
        paddingVertical: 8,
      }}>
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
    </Pressable>
  );
}
