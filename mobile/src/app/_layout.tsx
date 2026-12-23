import '../../global.css';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Component, Suspense, useEffect, type ReactNode } from 'react';

import { SessionProvider } from '@/auth/session-provider';
import { LoadingState, MessageState } from '@/components/screen-state';
import { initializeDatabase } from '@/db/migrate';
import { LockProvider } from '@/lock/lock-provider';
import { RemindersProvider } from '@/reminders/reminders-provider';
import { SyncProvider } from '@/sync/sync-provider';
import { ThemeProvider, useThemePreference } from '@/theme/theme-provider';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
    },
  },
});

class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <MessageState
          title="Could not open Gastos"
          message="The local database failed to load. Try again."
          actionLabel="Retry"
          onAction={() => this.setState({ failed: false })}
        />
      );
    }
    return this.props.children;
  }
}

function RootNavigator() {
  const { resolved } = useThemePreference();
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <>
      <StatusBar style={resolved === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerStyle: { backgroundColor: resolved === 'dark' ? '#1C2420' : '#F6F4F0' },
          headerTintColor: resolved === 'dark' ? '#F6F4F0' : '#1C2420',
          contentStyle: { backgroundColor: resolved === 'dark' ? '#1C2420' : '#F6F4F0' },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="accounts/index" options={{ title: 'Accounts' }} />
        <Stack.Screen name="accounts/form" options={{ title: 'Account' }} />
        <Stack.Screen name="categories/index" options={{ title: 'Categories' }} />
        <Stack.Screen name="categories/form" options={{ title: 'Category' }} />
        <Stack.Screen name="transaction/[id]" options={{ title: 'Edit transaction' }} />
        <Stack.Screen name="income" options={{ title: 'Add income' }} />
        <Stack.Screen name="transfer" options={{ title: 'Add transfer' }} />
        <Stack.Screen name="login" options={{ title: 'Log in' }} />
        <Stack.Screen name="register" options={{ title: 'Create account' }} />
        <Stack.Screen name="bills/form" options={{ title: 'Bill' }} />
        <Stack.Screen name="export" options={{ title: 'CSV export' }} />
        <Stack.Screen name="lock" options={{ title: 'App lock' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AppErrorBoundary>
      <SQLiteProvider databaseName="gastos.db" onInit={initializeDatabase}>
        <QueryClientProvider client={queryClient}>
          <Suspense fallback={<LoadingState label="Opening Gastos" />}>
            <ThemeProvider>
              <SessionProvider>
                <SyncProvider>
                  <LockProvider>
                    <RemindersProvider>
                      <RootNavigator />
                    </RemindersProvider>
                  </LockProvider>
                </SyncProvider>
              </SessionProvider>
            </ThemeProvider>
          </Suspense>
        </QueryClientProvider>
      </SQLiteProvider>
    </AppErrorBoundary>
  );
}
