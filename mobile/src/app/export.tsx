import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { LoadingState, MessageState } from '@/components/screen-state';
import { StatusBanners } from '@/components/status-banners';
import { listAccounts, listCategories, listTransactions } from '@/db/repo';
import { exportTransactionsCsv } from '@/lib/csv-export';
import { formatMonthLabel, manilaToday, monthStart, shiftMonth } from '@/lib/manila';
import { queryKeys } from '@/lib/query-keys';

export default function ExportScreen() {
  const db = useSQLiteContext();
  const [month, setMonth] = useState(monthStart(manilaToday()));
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const transactionsQuery = useQuery({
    queryKey: queryKeys.transactions,
    queryFn: () => listTransactions(db),
  });
  const accountsQuery = useQuery({
    queryKey: queryKeys.accountsAll,
    queryFn: () => listAccounts(db, true),
  });
  const categoriesQuery = useQuery({
    queryKey: queryKeys.categoriesAll,
    queryFn: () => listCategories(db, true),
  });

  if (transactionsQuery.isLoading || accountsQuery.isLoading || categoriesQuery.isLoading) {
    return <LoadingState label="Loading export" />;
  }
  if (transactionsQuery.isError || accountsQuery.isError || categoriesQuery.isError) {
    return (
      <MessageState
        title="Could not load export"
        message="Check the local database and try again."
        actionLabel="Retry"
        onAction={() => {
          transactionsQuery.refetch();
          accountsQuery.refetch();
          categoriesQuery.refetch();
        }}
      />
    );
  }

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-900">
      <StatusBanners />
      <ScrollView className="flex-1 px-4" contentContainerClassName="pb-8 pt-3">
        <Pressable onPress={() => router.replace('/settings')} className="mb-3">
          <Text className="text-sm font-medium text-peso dark:text-peso-dark">Back to Settings</Text>
        </Pressable>
        <Text className="text-sm text-ink-700 dark:text-ink-100">
          Export transactions for one Asia/Manila month. Amounts are pesos with two decimals. Deleted
          rows are left out.
        </Text>
        <View className="mt-4 flex-row items-center justify-between rounded-2xl bg-white px-3 py-3 dark:bg-ink-700">
          <Pressable onPress={() => setMonth(shiftMonth(month, -1))} className="px-3 py-2">
            <Text className="text-lg text-ink-900 dark:text-ink-50">‹</Text>
          </Pressable>
          <Text className="text-base font-medium text-ink-900 dark:text-ink-50">
            {formatMonthLabel(month)}
          </Text>
          <Pressable onPress={() => setMonth(shiftMonth(month, 1))} className="px-3 py-2">
            <Text className="text-lg text-ink-900 dark:text-ink-50">›</Text>
          </Pressable>
        </View>
        {error ? <Text className="mt-3 text-sm text-red-700">{error}</Text> : null}
        {message ? (
          <Text className="mt-3 text-sm text-ink-700 dark:text-ink-100">{message}</Text>
        ) : null}
        <Pressable
          onPress={async () => {
            setBusy(true);
            setError(null);
            setMessage(null);
            try {
              await exportTransactionsCsv({
                transactions: transactionsQuery.data ?? [],
                accounts: accountsQuery.data ?? [],
                categories: categoriesQuery.data ?? [],
                month,
              });
              setMessage('CSV is ready.');
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : 'Could not export the CSV.');
            } finally {
              setBusy(false);
            }
          }}
          className="mt-6 items-center rounded-full bg-peso py-4 dark:bg-peso-dark">
          <Text className="font-semibold text-white dark:text-ink-900">
            {busy ? 'Exporting…' : 'Export CSV'}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
