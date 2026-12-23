import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';

import { ChoiceRow } from '@/components/choice-row';
import { LoadingState, MessageState } from '@/components/screen-state';
import { StatusBanners } from '@/components/status-banners';
import {
  listAccounts,
  listCategories,
  listTransactions,
  restoreTransaction,
  softDeleteTransaction,
} from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import { formatDayHeading, manilaToday } from '@/lib/manila';
import { formatPhp } from '@/lib/money';
import { queryKeys } from '@/lib/query-keys';
import { useSyncStatus } from '@/sync/sync-provider';
import { filterTransactions, groupTransactionsByDay, UNDO_WINDOW_MS } from '@/lib/transactions';
import type { TransactionFilters, TransactionType } from '@/lib/types';

const emptyFilters: TransactionFilters = {
  query: '',
  type: 'all',
  accountId: 'all',
  categoryId: 'all',
  fromDate: '',
  toDate: '',
};

export default function TransactionsScreen() {
  const db = useSQLiteContext();
  const sync = useSyncStatus();
  const invalidate = useInvalidateLedger();
  const today = manilaToday();
  const [filters, setFilters] = useState<TransactionFilters>(emptyFilters);
  const [pendingUndo, setPendingUndo] = useState<string | null>(null);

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

  useFocusEffect(
    useCallback(() => {
      return () => {
        setPendingUndo(null);
      };
    }, []),
  );

  const deleteMutation = useMutation({
    mutationFn: (id: string) => softDeleteTransaction(db, id),
    onSuccess: async (_result, id) => {
      setPendingUndo(id);
      await invalidate();
      setTimeout(() => {
        setPendingUndo((current) => (current === id ? null : current));
      }, UNDO_WINDOW_MS);
    },
  });

  const undoMutation = useMutation({
    mutationFn: (id: string) => restoreTransaction(db, id),
    onSuccess: async () => {
      setPendingUndo(null);
      await invalidate();
    },
  });

  const accountName = useMemo(() => {
    return new Map((accountsQuery.data ?? []).map((account) => [account.id, account.name]));
  }, [accountsQuery.data]);
  const categoryName = useMemo(() => {
    return new Map((categoriesQuery.data ?? []).map((category) => [category.id, category.name]));
  }, [categoriesQuery.data]);

  if (transactionsQuery.isLoading || accountsQuery.isLoading || categoriesQuery.isLoading) {
    return <LoadingState label="Loading transactions" />;
  }
  if (transactionsQuery.isError || accountsQuery.isError || categoriesQuery.isError) {
    return (
      <MessageState
        title="Could not load transactions"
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

  const visible = filterTransactions(
    transactionsQuery.data ?? [],
    categoriesQuery.data ?? [],
    filters,
  );
  const groups = groupTransactionsByDay(visible);
  const hasAny = (transactionsQuery.data ?? []).length > 0;

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-900">
      <StatusBanners />
      <ScrollView
        className="flex-1 px-4"
        contentContainerClassName="pb-24 pt-3"
        refreshControl={
          <RefreshControl refreshing={sync.syncing} onRefresh={() => sync.syncNow()} />
        }>
        <View className="flex-row gap-2">
          <Pressable
            onPress={() => router.push('/income')}
            className="flex-1 items-center rounded-full bg-white py-3 dark:bg-ink-700">
            <Text className="font-medium text-ink-900 dark:text-ink-50">Add income</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/transfer')}
            className="flex-1 items-center rounded-full bg-white py-3 dark:bg-ink-700">
            <Text className="font-medium text-ink-900 dark:text-ink-50">Add transfer</Text>
          </Pressable>
        </View>

        <TextInput
          value={filters.query}
          onChangeText={(query) => setFilters((current) => ({ ...current, query }))}
          placeholder="Search note or category"
          placeholderTextColor="#5C6570"
          className="mt-3 rounded-2xl bg-white px-4 py-3 text-base text-ink-900 dark:bg-ink-700 dark:text-ink-50"
        />

        <Text className="mt-3 text-sm font-medium text-ink-700 dark:text-ink-100">Type</Text>
        <ChoiceRow
          options={[
            { id: 'all', label: 'All' },
            { id: 'expense', label: 'Expense' },
            { id: 'income', label: 'Income' },
            { id: 'transfer', label: 'Transfer' },
          ]}
          selectedId={filters.type}
          onSelect={(id) =>
            setFilters((current) => ({ ...current, type: id as TransactionType | 'all' }))
          }
        />

        <Text className="mt-3 text-sm font-medium text-ink-700 dark:text-ink-100">Account</Text>
        <ChoiceRow
          options={[
            { id: 'all', label: 'All' },
            ...(accountsQuery.data ?? [])
              .filter((account) => !account.deleted_at)
              .map((account) => ({ id: account.id, label: account.name })),
          ]}
          selectedId={filters.accountId}
          onSelect={(accountId) => setFilters((current) => ({ ...current, accountId }))}
        />

        <Text className="mt-3 text-sm font-medium text-ink-700 dark:text-ink-100">Category</Text>
        <ChoiceRow
          options={[
            { id: 'all', label: 'All' },
            ...(categoriesQuery.data ?? [])
              .filter((category) => !category.deleted_at)
              .map((category) => ({ id: category.id, label: category.name })),
          ]}
          selectedId={filters.categoryId}
          onSelect={(categoryId) => setFilters((current) => ({ ...current, categoryId }))}
        />

        <View className="mt-3 gap-2">
          <TextInput
            value={filters.fromDate}
            onChangeText={(fromDate) => setFilters((current) => ({ ...current, fromDate }))}
            placeholder="From YYYY-MM-DD"
            placeholderTextColor="#5C6570"
            className="flex-1 rounded-2xl bg-white px-3 py-3 text-sm text-ink-900 dark:bg-ink-700 dark:text-ink-50"
          />
          <TextInput
            value={filters.toDate}
            onChangeText={(toDate) => setFilters((current) => ({ ...current, toDate }))}
            placeholder="To YYYY-MM-DD"
            placeholderTextColor="#5C6570"
            className="flex-1 rounded-2xl bg-white px-3 py-3 text-sm text-ink-900 dark:bg-ink-700 dark:text-ink-50"
          />
        </View>

        {!hasAny ? (
          <View className="mt-10 items-center">
            <Text className="text-lg font-semibold text-ink-900 dark:text-ink-50">
              No transactions yet
            </Text>
            <Text className="mt-2 text-center text-ink-700 dark:text-ink-100">
              Add an expense from the Add tab. Income and transfers start here.
            </Text>
          </View>
        ) : null}

        {hasAny && groups.length === 0 ? (
          <View className="mt-10 items-center">
            <Text className="text-lg font-semibold text-ink-900 dark:text-ink-50">
              No matching transactions
            </Text>
            <Text className="mt-2 text-center text-ink-700 dark:text-ink-100">
              Try a different search or filter.
            </Text>
          </View>
        ) : null}

        {groups.map((group) => (
          <View key={group.date} className="mt-5">
            <Text className="mb-2 text-sm font-semibold text-ink-700 dark:text-ink-100">
              {formatDayHeading(group.date, today)}
            </Text>
            {group.items.map((row) => {
              const title =
                row.type === 'transfer'
                  ? `${accountName.get(row.account) ?? 'Account'} → ${
                      accountName.get(row.destination_account ?? '') ?? 'Account'
                    }`
                  : (categoryName.get(row.category ?? '') ?? 'Category');
              const amountPrefix = row.type === 'expense' ? '-' : row.type === 'income' ? '+' : '';
              return (
                <View
                  key={row.id}
                  className="mb-2 rounded-2xl bg-white px-4 py-3 dark:bg-ink-700">
                  <Pressable onPress={() => router.push(`/transaction/${row.id}`)}>
                    <View className="flex-row items-start justify-between">
                      <View className="flex-1 pr-3">
                        <Text className="text-base font-medium text-ink-900 dark:text-ink-50">
                          {title}
                        </Text>
                        <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
                          {row.type} · {accountName.get(row.account) ?? 'Account'}
                          {row.note ? ` · ${row.note}` : ''}
                        </Text>
                      </View>
                      <Text className="text-base font-semibold text-ink-900 dark:text-ink-50">
                        {amountPrefix}
                        {formatPhp(row.amount)}
                      </Text>
                    </View>
                  </Pressable>
                  <Pressable onPress={() => deleteMutation.mutate(row.id)} className="mt-2">
                    <Text className="text-sm text-red-700 dark:text-red-300">Delete</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        ))}
      </ScrollView>

      {pendingUndo ? (
        <View className="absolute bottom-4 left-4 right-4 flex-row items-center justify-between rounded-2xl bg-ink-900 px-4 py-3 dark:bg-ink-50">
          <Text className="text-ink-50 dark:text-ink-900">Transaction deleted</Text>
          <Pressable onPress={() => undoMutation.mutate(pendingUndo)}>
            <Text className="font-semibold text-peso-dark dark:text-peso">Undo</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
