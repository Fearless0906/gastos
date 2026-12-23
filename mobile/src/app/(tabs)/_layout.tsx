import { Tabs } from 'expo-router';
import { Text } from 'react-native';

import { TabIcon } from '@/components/tab-icon';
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
  const active = dark ? '#7DCAA3' : '#1F6B4A';
  const inactive = dark ? '#EBE6DC' : '#3F4A44';

  return (
    <Tabs
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: dark ? '#1C2420' : '#F6F4F0' },
        headerTintColor: dark ? '#F6F4F0' : '#1C2420',
        tabBarActiveTintColor: active,
        tabBarInactiveTintColor: inactive,
        tabBarStyle: {
          backgroundColor: dark ? '#1C2420' : '#F6F4F0',
          borderTopColor: dark ? '#3F4A44' : '#EBE6DC',
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarLabel: ({ focused }) => <TabLabel label="Home" focused={focused} />,
          tabBarIcon: ({ focused }) => <TabIcon name="home" color={focused ? active : inactive} />,
        }}
      />
      <Tabs.Screen
        name="add"
        options={{
          title: 'Add expense',
          tabBarLabel: ({ focused }) => <TabLabel label="Add" focused={focused} />,
          tabBarIcon: ({ focused }) => <TabIcon name="add" color={focused ? active : inactive} />,
        }}
      />
      <Tabs.Screen
        name="transactions"
        options={{
          title: 'Transactions',
          tabBarLabel: ({ focused }) => <TabLabel label="Transactions" focused={focused} />,
          tabBarIcon: ({ focused }) => (
            <TabIcon name="transactions" color={focused ? active : inactive} />
          ),
        }}
      />
      <Tabs.Screen
        name="budget"
        options={{
          title: 'Budget',
          tabBarLabel: ({ focused }) => <TabLabel label="Budget" focused={focused} />,
          tabBarIcon: ({ focused }) => <TabIcon name="budget" color={focused ? active : inactive} />,
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: 'Reports',
          tabBarLabel: ({ focused }) => <TabLabel label="Reports" focused={focused} />,
          tabBarIcon: ({ focused }) => (
            <TabIcon name="reports" color={focused ? active : inactive} />
          ),
        }}
      />
      <Tabs.Screen
        name="bills"
        options={{
          title: 'Bills',
          tabBarLabel: ({ focused }) => <TabLabel label="Bills" focused={focused} />,
          tabBarIcon: ({ focused }) => <TabIcon name="bills" color={focused ? active : inactive} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarLabel: ({ focused }) => <TabLabel label="Settings" focused={focused} />,
          tabBarIcon: ({ focused }) => (
            <TabIcon name="settings" color={focused ? active : inactive} />
          ),
        }}
      />
    </Tabs>
  );
}
