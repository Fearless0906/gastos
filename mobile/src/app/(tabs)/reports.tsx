import { useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { RefreshControl, ScrollView, Text, View } from 'react-native';

import { LoadingState, MessageState } from '@/components/screen-state';
import { StatusBanners } from '@/components/status-banners';
import { listCategories, listTransactions } from '@/db/repo';
import { spendingByCategory } from '@/lib/budgets';
import { formatMonthLabel, manilaToday, monthStart } from '@/lib/manila';
import { formatPhp } from '@/lib/money';
import { queryKeys } from '@/lib/query-keys';
import { useSyncStatus } from '@/sync/sync-provider';
import { compareWithLastMonth, sixMonthTrend } from '@/lib/reports';

export default function ReportsScreen() {
  const db = useSQLiteContext();
  const sync = useSyncStatus();
  const month = monthStart(manilaToday());
  const transactionsQuery = useQuery({
    queryKey: queryKeys.transactions,
    queryFn: () => listTransactions(db),
  });
  const categoriesQuery = useQuery({
    queryKey: queryKeys.categoriesAll,
    queryFn: () => listCategories(db, true),
  });

  if (transactionsQuery.isLoading || categoriesQuery.isLoading) {
    return <LoadingState label="Loading reports" />;
  }
  if (transactionsQuery.isError || categoriesQuery.isError) {
    return (
      <MessageState
        title="Could not load reports"
        message="Check the local database and try again."
        actionLabel="Retry"
        onAction={() => {
          transactionsQuery.refetch();
          categoriesQuery.refetch();
        }}
      />
    );
  }

  const transactions = transactionsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const byCategory = spendingByCategory(transactions, categories, month);
  const trend = sixMonthTrend(transactions, month);
  const comparison = compareWithLastMonth(transactions, month);
  const maxTrend = trend.reduce((max, row) => (row.amount > max ? row.amount : max), 0);
  const differenceLabel =
    comparison.difference === 0
      ? 'Same as last month'
      : comparison.difference > 0
        ? `${formatPhp(comparison.difference)} more than last month`
        : `${formatPhp(-comparison.difference)} less than last month`;

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-900">
      <StatusBanners />
      <ScrollView
        className="flex-1 px-4"
        contentContainerClassName="pb-8 pt-3"
        refreshControl={
          <RefreshControl refreshing={sync.syncing} onRefresh={() => sync.syncNow()} />
        }>
        <Text className="text-base font-semibold text-ink-900 dark:text-ink-50">
          {formatMonthLabel(month)}
        </Text>

        <Text className="mt-6 text-sm font-semibold text-ink-700 dark:text-ink-100">
          Spending by category
        </Text>
        {byCategory.length === 0 ? (
          <View className="mt-2 rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
            <Text className="text-base font-medium text-ink-900 dark:text-ink-50">
              No spending this month
            </Text>
            <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
              Transfers are left out of spending.
            </Text>
          </View>
        ) : (
          byCategory.map((row) => (
            <View
              key={row.categoryId}
              className="mt-2 flex-row items-center justify-between rounded-2xl bg-white px-4 py-3 dark:bg-ink-700">
              <Text className="text-base text-ink-900 dark:text-ink-50">{row.name}</Text>
              <Text className="text-base font-semibold text-ink-900 dark:text-ink-50">
                {formatPhp(row.amount)}
              </Text>
            </View>
          ))
        )}

        <Text className="mt-6 text-sm font-semibold text-ink-700 dark:text-ink-100">
          Last 6 months
        </Text>
        {trend.map((row) => {
          const percent = maxTrend === 0 ? 0 : Math.trunc((row.amount * 100) / maxTrend);
          return (
            <View key={row.month} className="mt-2 rounded-2xl bg-white px-4 py-3 dark:bg-ink-700">
              <View className="flex-row items-center justify-between">
                <Text className="text-sm text-ink-900 dark:text-ink-50">
                  {formatMonthLabel(row.month)}
                </Text>
                <Text className="text-sm font-semibold text-ink-900 dark:text-ink-50">
                  {formatPhp(row.amount)}
                </Text>
              </View>
              <View className="mt-2 h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-900">
                <View
                  className="h-2 rounded-full bg-peso dark:bg-peso-dark"
                  style={{ width: `${percent}%` }}
                />
              </View>
            </View>
          );
        })}

        <Text className="mt-6 text-sm font-semibold text-ink-700 dark:text-ink-100">
          Compared with last month
        </Text>
        <View className="mt-2 rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
          <Text className="text-sm text-ink-700 dark:text-ink-100">
            {formatMonthLabel(comparison.currentMonth)}
          </Text>
          <Text className="mt-1 text-2xl font-semibold text-ink-900 dark:text-ink-50">
            {formatPhp(comparison.currentSpent)}
          </Text>
          <Text className="mt-3 text-sm text-ink-700 dark:text-ink-100">
            {formatMonthLabel(comparison.previousMonth)}
          </Text>
          <Text className="mt-1 text-xl font-semibold text-ink-900 dark:text-ink-50">
            {formatPhp(comparison.previousSpent)}
          </Text>
          <Text className="mt-3 text-sm font-medium text-ink-900 dark:text-ink-50">
            {differenceLabel}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
