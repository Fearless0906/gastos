import { Tabs } from 'expo-router';

import { KuboTabBar } from '@/components/kubo-tab-bar';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={() => <KuboTabBar />}
      screenOptions={{
        headerShown: false,
        animation: 'shift',
        tabBarStyle: { display: 'none' },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="transactions" options={{ title: 'History' }} />
      <Tabs.Screen name="add" options={{ title: 'Add expense' }} />
      <Tabs.Screen name="budget" options={{ title: 'Budget' }} />
      <Tabs.Screen name="reports" options={{ title: 'Reports' }} />
      <Tabs.Screen name="bills" options={{ title: 'Bills', href: null }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', href: null }} />
    </Tabs>
  );
}
