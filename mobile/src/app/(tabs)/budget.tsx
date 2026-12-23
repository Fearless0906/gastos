import { useMutation, useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';

import { ProgressBar } from '@/components/progress-bar';
import { LoadingState, MessageState } from '@/components/screen-state';
import { StatusBanners } from '@/components/status-banners';
import {
  copyLastMonthBudgets,
  listBudgets,
  listCategories,
  listTransactions,
  saveBudget,
  softDeleteBudget,
} from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import {
  budgetWarningIcon,
  budgetWarningLabel,
  categoryBudgetProgress,
  categorySpending,
  progressPercent,
} from '@/lib/budgets';
import { formatMonthLabel, manilaToday, monthStart } from '@/lib/manila';
import { centavosToPesoInput, formatPhp, parsePesoInputToCentavos } from '@/lib/money';
import { queryKeys } from '@/lib/query-keys';
import { useSyncStatus } from '@/sync/sync-provider';

export default function BudgetScreen() {
  const db = useSQLiteContext();
  const sync = useSyncStatus();
  const invalidate = useInvalidateLedger();
  const today = manilaToday();
  const month = monthStart(today);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => listCategories(db),
  });
  const budgetsQuery = useQuery({
    queryKey: queryKeys.budgets,
    queryFn: () => listBudgets(db, month),
  });
  const transactionsQuery = useQuery({
    queryKey: queryKeys.transactions,
    queryFn: () => listTransactions(db),
  });

  const expenseCategories = (categoriesQuery.data ?? []).filter(
    (category) => category.type === 'expense',
  );
  const budgets = budgetsQuery.data ?? [];
  const budgetByCategory = new Map(budgets.map((budget) => [budget.category, budget]));
  const progress = categoryBudgetProgress(
    categoriesQuery.data ?? [],
    budgets,
    transactionsQuery.data ?? [],
    month,
  );
  const progressByCategory = new Map(progress.map((row) => [row.categoryId, row]));

  const saveMutation = useMutation({
    mutationFn: async (categoryId: string) => {
      const draft = (drafts[categoryId] ?? '').trim();
      const existing = budgetByCategory.get(categoryId);
      if (!draft) {
        if (existing) {
          await softDeleteBudget(db, existing.id);
        }
        return;
      }
      await saveBudget(db, {
        id: existing?.id,
        category: categoryId,
        month,
        amount: parsePesoInputToCentavos(draft),
      });
    },
    onSuccess: async (_result, categoryId) => {
      setError(null);
      setCopied(null);
      setDrafts((current) => {
        const next = { ...current };
        delete next[categoryId];
        return next;
      });
      await invalidate();
    },
    onError: (err: Error) => {
      setCopied(null);
      setError(err.message);
    },
  });

  const copyMutation = useMutation({
    mutationFn: () => copyLastMonthBudgets(db, month),
    onSuccess: async (count) => {
      setError(null);
      setDrafts({});
      setCopied(`Copied ${count} ${count === 1 ? 'budget' : 'budgets'} from last month.`);
      await invalidate();
    },
    onError: (err: Error) => {
      setCopied(null);
      setError(err.message);
    },
  });

  if (categoriesQuery.isLoading || budgetsQuery.isLoading || transactionsQuery.isLoading) {
    return <LoadingState label="Loading budget" />;
  }
  if (categoriesQuery.isError || budgetsQuery.isError || transactionsQuery.isError) {
    return (
      <MessageState
        title="Could not load budget"
        message="Check the local database and try again."
        actionLabel="Retry"
        onAction={() => {
          categoriesQuery.refetch();
          budgetsQuery.refetch();
          transactionsQuery.refetch();
        }}
      />
    );
  }

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-900">
      <StatusBanners />
      <ScrollView
        className="flex-1 px-4"
        contentContainerClassName="pb-8 pt-3"
        refreshControl={
          <RefreshControl refreshing={sync.syncing} onRefresh={() => sync.syncNow()} />
        }>
        <Text className="text-sm text-ink-700 dark:text-ink-100">{formatMonthLabel(month)}</Text>
        <Pressable
          onPress={() => copyMutation.mutate()}
          disabled={copyMutation.isPending}
          className="mt-3 items-center rounded-full bg-white py-3 dark:bg-ink-700">
          <Text className="font-medium text-ink-900 dark:text-ink-50">
            {copyMutation.isPending ? 'Copying…' : 'Copy last month'}
          </Text>
        </Pressable>
        {copied ? (
          <Text className="mt-3 text-sm text-peso dark:text-peso-dark">{copied}</Text>
        ) : null}
        {error ? <Text className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</Text> : null}

        {expenseCategories.length === 0 ? (
          <View className="mt-10 items-center">
            <Text className="text-lg font-semibold text-ink-900 dark:text-ink-50">
              No expense categories
            </Text>
            <Text className="mt-2 text-center text-ink-700 dark:text-ink-100">
              Add an expense category before setting a monthly budget.
            </Text>
          </View>
        ) : null}

        {expenseCategories.map((category) => {
          const existing = budgetByCategory.get(category.id);
          const row = progressByCategory.get(category.id);
          const spent = categorySpending(transactionsQuery.data ?? [], month, category.id);
          const draft =
            drafts[category.id] ?? (existing ? centavosToPesoInput(existing.amount) : '');
          return (
            <View key={category.id} className="mt-3 rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
              <Text className="text-base font-medium text-ink-900 dark:text-ink-50">
                {category.name}
              </Text>
              <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
                Spent {formatPhp(spent)}
                {existing ? ` of ${formatPhp(existing.amount)}` : ''}
              </Text>
              {row ? (
                <View className="mt-3">
                  <ProgressBar
                    percent={progressPercent(row.spent, row.budgetAmount)}
                    label={`${progressPercent(row.spent, row.budgetAmount)}% used`}
                  />
                  <Text className="mt-2 text-sm font-medium text-ink-900 dark:text-ink-50">
                    {budgetWarningIcon(row.warning)} {budgetWarningLabel(row.warning)}
                  </Text>
                </View>
              ) : (
                <Text className="mt-2 text-sm text-ink-700 dark:text-ink-100">No budget set</Text>
              )}
              <TextInput
                value={draft}
                onChangeText={(value) =>
                  setDrafts((current) => ({ ...current, [category.id]: value }))
                }
                placeholder="Monthly amount"
                placeholderTextColor="#5C6570"
                keyboardType="decimal-pad"
                className="mt-3 rounded-2xl bg-ink-50 px-4 py-3 text-base text-ink-900 dark:bg-ink-900 dark:text-ink-50"
              />
              <Pressable
                onPress={() => saveMutation.mutate(category.id)}
                className="mt-3 items-center rounded-full bg-peso py-3 dark:bg-peso-dark">
                <Text className="font-semibold text-white dark:text-ink-900">
                  {existing ? 'Update budget' : 'Save budget'}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}
