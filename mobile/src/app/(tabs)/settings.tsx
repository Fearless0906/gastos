import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { useSession } from '@/auth/session-provider';
import { LoadingState, MessageState } from '@/components/screen-state';
import { StatusBanners } from '@/components/status-banners';
import { listAccounts, listCategories } from '@/db/repo';
import { queryKeys } from '@/lib/query-keys';
import { useSyncStatus } from '@/sync/sync-provider';
import { useThemePreference } from '@/theme/theme-provider';
import type { ThemePreference } from '@/lib/types';

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const { preference, setPreference } = useThemePreference();
  const { user, signOut } = useSession();
  const sync = useSyncStatus();
  const accountsQuery = useQuery({
    queryKey: queryKeys.accounts,
    queryFn: () => listAccounts(db),
  });
  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => listCategories(db),
  });

  if (accountsQuery.isLoading || categoriesQuery.isLoading) {
    return <LoadingState label="Loading settings" />;
  }
  if (accountsQuery.isError || categoriesQuery.isError) {
    return (
      <MessageState
        title="Could not load settings"
        message="Check the local database and try again."
        actionLabel="Retry"
        onAction={() => {
          accountsQuery.refetch();
          categoriesQuery.refetch();
        }}
      />
    );
  }

  const themes: { id: ThemePreference; label: string }[] = [
    { id: 'light', label: 'Light' },
    { id: 'dark', label: 'Dark' },
    { id: 'system', label: 'System' },
  ];

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-900">
      <StatusBanners />
      <ScrollView
        className="flex-1 px-4"
        contentContainerClassName="pb-8 pt-3"
        refreshControl={
          <RefreshControl refreshing={sync.syncing} onRefresh={() => sync.syncNow()} />
        }>
        <View className="rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
          <Text className="text-base font-medium text-ink-900 dark:text-ink-50">Account</Text>
          {user ? (
            <>
              <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">{user.email}</Text>
              <Pressable
                onPress={async () => {
                  await signOut();
                }}
                className="mt-4 items-center rounded-full bg-peso py-3 dark:bg-peso-dark">
                <Text className="font-semibold text-white dark:text-ink-900">Log out</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
                Log in to sync this device with the server. Local records stay available offline.
              </Text>
              <Pressable
                onPress={() => router.push('/login')}
                className="mt-4 items-center rounded-full bg-peso py-3 dark:bg-peso-dark">
                <Text className="font-semibold text-white dark:text-ink-900">Log in</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/register')}
                className="mt-3 items-center rounded-full bg-white py-3 dark:bg-ink-900">
                <Text className="font-medium text-ink-900 dark:text-ink-50">Create account</Text>
              </Pressable>
            </>
          )}
        </View>

        <Pressable
          onPress={() => router.push('/accounts')}
          className="mt-3 rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
          <Text className="text-base font-medium text-ink-900 dark:text-ink-50">Accounts</Text>
          <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
            {(accountsQuery.data ?? []).length === 0
              ? 'No accounts yet'
              : `${(accountsQuery.data ?? []).length} accounts`}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/categories')}
          className="mt-3 rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
          <Text className="text-base font-medium text-ink-900 dark:text-ink-50">Categories</Text>
          <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
            {(categoriesQuery.data ?? []).length} categories
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/export')}
          className="mt-3 rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
          <Text className="text-base font-medium text-ink-900 dark:text-ink-50">CSV export</Text>
          <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
            Download transactions for a chosen month
          </Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/lock')}
          className="mt-3 rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
          <Text className="text-base font-medium text-ink-900 dark:text-ink-50">App lock</Text>
          <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
            Unlock with biometrics or a PIN
          </Text>
        </Pressable>

        <Text className="mt-6 text-sm font-medium text-ink-700 dark:text-ink-100">Appearance</Text>
        <View className="mt-2 flex-row gap-2">
          {themes.map((theme) => {
            const selected = preference === theme.id;
            return (
              <Pressable
                key={theme.id}
                onPress={() => setPreference(theme.id)}
                className={`flex-1 items-center rounded-full py-3 ${
                  selected ? 'bg-peso dark:bg-peso-dark' : 'bg-white dark:bg-ink-700'
                }`}>
                <Text
                  className={
                    selected
                      ? 'font-semibold text-white dark:text-ink-900'
                      : 'text-ink-900 dark:text-ink-50'
                  }>
                  {theme.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
