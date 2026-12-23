import { Tabs } from 'expo-router';
import { Text } from 'react-native';

import { useThemePreference } from '@/theme/theme-provider';

function TabLabel({ label, focused }: { label: string; focused: boolean }) {
  return (
    <Text
      className={`text-xs ${
        focused ? 'font-semibold text-peso dark:text-peso-dark' : 'text-ink-700 dark:text-ink-100'
      }`}>
      {label}
    </Text>
  );
}

export default function TabsLayout() {
  const { resolved } = useThemePreference();
  const dark = resolved === 'dark';
  return (
    <Tabs
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: dark ? '#1C2420' : '#F6F4F0' },
        headerTintColor: dark ? '#F6F4F0' : '#1C2420',
        tabBarStyle: {
          backgroundColor: dark ? '#1C2420' : '#F6F4F0',
          borderTopColor: dark ? '#3F4A44' : '#EBE6DC',
        },
        tabBarIcon: () => null,
        tabBarIconStyle: { display: 'none' },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Add expense',
          tabBarLabel: ({ focused }) => <TabLabel label="Add" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="transactions"
        options={{
          title: 'Transactions',
          tabBarLabel: ({ focused }) => <TabLabel label="Transactions" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarLabel: ({ focused }) => <TabLabel label="Settings" focused={focused} />,
        }}
      />
    </Tabs>
  );
}
