import '../../global.css';
import 'react-native-reanimated';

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
import { gastos } from '@/theme/tokens';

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
  const colors = resolved === 'dark' ? gastos.dark : gastos.light;
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <>
      <StatusBar style={resolved === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          animationDuration: 280,
          contentStyle: { backgroundColor: colors.gradient[0] },
        }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="accounts/index" />
        <Stack.Screen name="accounts/form" />
        <Stack.Screen name="categories/index" />
        <Stack.Screen name="categories/form" />
        <Stack.Screen name="transaction/[id]" />
        <Stack.Screen name="income" />
        <Stack.Screen name="transfer" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="bills/form" />
        <Stack.Screen name="export" />
        <Stack.Screen name="lock" />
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
