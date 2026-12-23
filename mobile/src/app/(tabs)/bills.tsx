import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { LoadingState, MessageState } from '@/components/screen-state';
import { StatusBanners } from '@/components/status-banners';
import {
  listAccounts,
  listCategories,
  listRecurringTransactions,
  recordBillPayment,
  softDeleteRecurringTransaction,
} from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import { FREQUENCY_LABELS } from '@/lib/labels';
import { formatDayHeading, manilaToday } from '@/lib/manila';
import { formatPhp } from '@/lib/money';
import { queryKeys } from '@/lib/query-keys';
import { useSyncStatus } from '@/sync/sync-provider';
import type { RecurringTransaction } from '@/lib/types';

export default function BillsScreen() {
  const db = useSQLiteContext();
  const sync = useSyncStatus();
  const invalidate = useInvalidateLedger();
  const today = manilaToday();
  const [confirming, setConfirming] = useState<RecurringTransaction | null>(null);
  const [error, setError] = useState<string | null>(null);

  const billsQuery = useQuery({
    queryKey: queryKeys.recurring,
    queryFn: () => listRecurringTransactions(db),
  });
  const accountsQuery = useQuery({
    queryKey: queryKeys.accountsAll,
    queryFn: () => listAccounts(db, true),
  });
  const categoriesQuery = useQuery({
    queryKey: queryKeys.categoriesAll,
    queryFn: () => listCategories(db, true),
  });

  const payMutation = useMutation({
    mutationFn: (billId: string) => recordBillPayment(db, billId, today),
    onSuccess: async () => {
      setConfirming(null);
      setError(null);
      await invalidate();
    },
    onError: (caught) => {
      setError(caught instanceof Error ? caught.message : 'Could not record the payment.');
    },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => softDeleteRecurringTransaction(db, id),
    onSuccess: invalidate,
  });

  if (billsQuery.isLoading || accountsQuery.isLoading || categoriesQuery.isLoading) {
    return <LoadingState label="Loading bills" />;
  }
  if (billsQuery.isError || accountsQuery.isError || categoriesQuery.isError) {
    return (
      <MessageState
        title="Could not load bills"
        message="Check the local database and try again."
        actionLabel="Retry"
        onAction={() => {
          billsQuery.refetch();
          accountsQuery.refetch();
          categoriesQuery.refetch();
        }}
      />
    );
  }

  const bills = billsQuery.data ?? [];
  const accountName = new Map((accountsQuery.data ?? []).map((row) => [row.id, row.name]));
  const categoryName = new Map((categoriesQuery.data ?? []).map((row) => [row.id, row.name]));

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-900">
      <StatusBanners />
      <ScrollView
        className="flex-1 px-4"
        contentContainerClassName="pb-8 pt-3"
        refreshControl={
          <RefreshControl refreshing={sync.syncing} onRefresh={() => sync.syncNow()} />
        }>
        <Pressable
          onPress={() => router.push('/bills/form')}
          className="items-center rounded-full bg-peso py-3 dark:bg-peso-dark">
          <Text className="font-semibold text-white dark:text-ink-900">Add bill</Text>
        </Pressable>

        {bills.length === 0 ? (
          <View className="mt-10 items-center">
            <Text className="text-lg font-semibold text-ink-900 dark:text-ink-50">No bills yet</Text>
            <Text className="mt-2 text-center text-ink-700 dark:text-ink-100">
              Add a weekly, monthly, or yearly bill. Gastos asks before recording each payment.
            </Text>
          </View>
        ) : null}

        {bills.map((bill) => {
          const overdue = bill.active === 1 && bill.next_due_date < today;
          return (
            <View key={bill.id} className="mt-3 rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
              <Pressable onPress={() => router.push(`/bills/form?id=${bill.id}`)}>
                <Text className="text-base font-medium text-ink-900 dark:text-ink-50">
                  {categoryName.get(bill.category) ?? 'Bill'}
                </Text>
                <Text className="mt-1 text-xl font-semibold text-ink-900 dark:text-ink-50">
                  {formatPhp(bill.amount)}
                </Text>
                <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
                  {FREQUENCY_LABELS[bill.frequency]} · {accountName.get(bill.account) ?? 'Account'}
                </Text>
                <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
                  {bill.active === 1
                    ? `${overdue ? 'Overdue' : 'Due'} ${formatDayHeading(bill.next_due_date, today)}`
                    : 'Inactive'}
                </Text>
              </Pressable>
              {bill.active === 1 ? (
                <Pressable
                  onPress={() => {
                    setError(null);
                    setConfirming(bill);
                  }}
                  className="mt-3 items-center rounded-full bg-peso py-3 dark:bg-peso-dark">
                  <Text className="font-semibold text-white dark:text-ink-900">Record payment</Text>
                </Pressable>
              ) : null}
              <Pressable onPress={() => deleteMutation.mutate(bill.id)} className="mt-3">
                <Text className="text-sm text-red-700 dark:text-red-300">Delete bill</Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>

      {confirming ? (
        <View className="absolute inset-0 items-center justify-center bg-black/40 px-6">
          <View className="w-full rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
            <Text className="text-lg font-semibold text-ink-900 dark:text-ink-50">
              Record this payment?
            </Text>
            <Text className="mt-2 text-sm text-ink-700 dark:text-ink-100">
              {categoryName.get(confirming.category) ?? 'Bill'} · {formatPhp(confirming.amount)} from{' '}
              {accountName.get(confirming.account) ?? 'Account'} on {today}.
            </Text>
            <Text className="mt-2 text-sm text-ink-700 dark:text-ink-100">
              Confirming writes an expense and moves the next due date forward.
            </Text>
            {error ? <Text className="mt-2 text-sm text-red-700">{error}</Text> : null}
            <Pressable
              onPress={() => payMutation.mutate(confirming.id)}
              className="mt-4 items-center rounded-full bg-peso py-3 dark:bg-peso-dark">
              <Text className="font-semibold text-white dark:text-ink-900">Confirm payment</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setConfirming(null);
                setError(null);
              }}
              className="mt-3 items-center py-2">
              <Text className="text-sm font-medium text-ink-900 dark:text-ink-50">Cancel</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}
