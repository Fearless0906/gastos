import { useQuery } from '@tanstack/react-query';
import { Link, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { LoadingState, MessageState } from '@/components/screen-state';
import { StatusBanners } from '@/components/status-banners';
import { listAllBudgets, listCategories, listTransactions } from '@/db/repo';
import {
  calculateSafeToSpend,
  recentTransactions,
  topCategories,
} from '@/lib/budgets';
import { formatDayHeading, manilaToday } from '@/lib/manila';
import { formatPhp } from '@/lib/money';
import { queryKeys } from '@/lib/query-keys';
import { useSyncStatus } from '@/sync/sync-provider';

export default function HomeScreen() {
  const db = useSQLiteContext();
  const sync = useSyncStatus();
  const today = manilaToday();
  const transactionsQuery = useQuery({
    queryKey: queryKeys.transactions,
    queryFn: () => listTransactions(db),
  });
  const categoriesQuery = useQuery({
    queryKey: queryKeys.categoriesAll,
    queryFn: () => listCategories(db, true),
  });
  const budgetsQuery = useQuery({
    queryKey: queryKeys.budgetsAll,
    queryFn: () => listAllBudgets(db),
  });

  if (transactionsQuery.isLoading || categoriesQuery.isLoading || budgetsQuery.isLoading) {
    return <LoadingState label="Loading home" />;
  }
  if (transactionsQuery.isError || categoriesQuery.isError || budgetsQuery.isError) {
    return (
      <MessageState
        title="Could not load home"
        message="Check the local database and try again."
        actionLabel="Retry"
        onAction={() => {
          transactionsQuery.refetch();
          categoriesQuery.refetch();
          budgetsQuery.refetch();
        }}
      />
    );
  }

  const transactions = transactionsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const budgets = budgetsQuery.data ?? [];
  const figures = calculateSafeToSpend(transactions, budgets, today);
  const top = topCategories(transactions, categories, today);
  const recent = recentTransactions(transactions);
  const categoryName = new Map(categories.map((category) => [category.id, category.name]));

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
          <Text className="text-sm text-ink-700 dark:text-ink-100">Spent this month</Text>
          <Text className="mt-1 text-3xl font-semibold text-ink-900 dark:text-ink-50">
            {formatPhp(figures.spentThisMonth)}
          </Text>
        </View>

        {figures.kind === 'no-budget' ? (
          <View className="mt-3 rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
            <Text className="text-base font-medium text-ink-900 dark:text-ink-50">
              Set a budget to see what is safe to spend
            </Text>
            <Text className="mt-2 text-sm text-ink-700 dark:text-ink-100">
              Home can show budget left and a daily amount after this month has a budget.
            </Text>
            <Pressable
              onPress={() => router.push('/budget')}
              className="mt-4 items-center rounded-full bg-peso py-3 dark:bg-peso-dark">
              <Text className="font-semibold text-white dark:text-ink-900">Set a budget</Text>
            </Pressable>
          </View>
        ) : (
          <View className="mt-3 flex-row gap-3">
            <View className="flex-1 rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
              <Text className="text-sm text-ink-700 dark:text-ink-100">Budget left</Text>
              <Text className="mt-1 text-2xl font-semibold text-ink-900 dark:text-ink-50">
                {formatPhp(figures.budgetLeft < 0 ? 0 : figures.budgetLeft)}
              </Text>
            </View>
            <View className="flex-1 rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
              {figures.kind === 'overspent' ? (
                <>
                  <Text className="text-sm text-ink-700 dark:text-ink-100">Overspent</Text>
                  <Text className="mt-1 text-2xl font-semibold text-ink-900 dark:text-ink-50">
                    {formatPhp(figures.overspentAmount)}
                  </Text>
                  <Text className="mt-1 text-xs text-ink-700 dark:text-ink-100">
                    Budgeted categories are over this month
                  </Text>
                </>
              ) : (
                <>
                  <Text className="text-sm text-ink-700 dark:text-ink-100">Safe to spend / day</Text>
                  <Text className="mt-1 text-2xl font-semibold text-ink-900 dark:text-ink-50">
                    {formatPhp(figures.dailyAmount)}
                  </Text>
                  <Text className="mt-1 text-xs text-ink-700 dark:text-ink-100">
                    {figures.daysLeft} {figures.daysLeft === 1 ? 'day' : 'days'} left including today
                  </Text>
                </>
              )}
            </View>
          </View>
        )}

        <Text className="mt-6 text-sm font-semibold text-ink-700 dark:text-ink-100">
          Top categories
        </Text>
        {top.length === 0 ? (
          <View className="mt-2 rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
            <Text className="text-base font-medium text-ink-900 dark:text-ink-50">
              No spending this month
            </Text>
            <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
              Expenses will show here after you add them.
            </Text>
          </View>
        ) : (
          top.map((row) => (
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
          Upcoming bills
        </Text>
        <View className="mt-2 rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
          <Text className="text-base font-medium text-ink-900 dark:text-ink-50">No upcoming bills</Text>
          <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
            Recurring bills will appear here in a later update.
          </Text>
        </View>

        <View className="mt-6 flex-row items-center justify-between">
          <Text className="text-sm font-semibold text-ink-700 dark:text-ink-100">
            Recent transactions
          </Text>
          <Link href="/transactions" className="text-sm text-peso dark:text-peso-dark">
            See all
          </Link>
        </View>
        {recent.length === 0 ? (
          <View className="mt-2 rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
            <Text className="text-base font-medium text-ink-900 dark:text-ink-50">
              No transactions yet
            </Text>
            <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
              Add an expense from the Add tab.
            </Text>
          </View>
        ) : (
          recent.map((row) => {
            const title =
              row.type === 'transfer'
                ? 'Transfer'
                : (categoryName.get(row.category ?? '') ?? 'Category');
            const amountPrefix = row.type === 'expense' ? '-' : row.type === 'income' ? '+' : '';
            return (
              <Pressable
                key={row.id}
                onPress={() => router.push(`/transaction/${row.id}`)}
                className="mt-2 rounded-2xl bg-white px-4 py-3 dark:bg-ink-700">
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-3">
                    <Text className="text-base font-medium text-ink-900 dark:text-ink-50">{title}</Text>
                    <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
                      {formatDayHeading(row.date, today)}
                      {row.note ? ` · ${row.note}` : ''}
                    </Text>
                  </View>
                  <Text className="text-base font-semibold text-ink-900 dark:text-ink-50">
                    {amountPrefix}
                    {formatPhp(row.amount)}
                  </Text>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}
