import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { NestedHeader } from '@/components/app-header';
import { Icon } from '@/components/icon';
import { LoadingState, MessageState } from '@/components/screen-state';
import { ScreenBackground } from '@/components/screen-background';
import { StatusBanners } from '@/components/status-banners';
import {
  listAccounts,
  listCategories,
  listRecurringTransactions,
  listTransactions,
  recordBillPayment,
  softDeleteRecurringTransaction,
} from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import { FREQUENCY_LABELS } from '@/lib/labels';
import { daysUntil, formatShortMonthDay, manilaToday, monthStart, shiftIsoDate } from '@/lib/manila';
import { formatPhp } from '@/lib/money';
import { queryKeys } from '@/lib/query-keys';
import { useSyncStatus } from '@/sync/sync-provider';
import type { RecurringTransaction } from '@/lib/types';
import { useGastos } from '@/theme/use-gastos';

export default function BillsScreen() {
  const db = useSQLiteContext();
  const sync = useSyncStatus();
  const invalidate = useInvalidateLedger();
  const { colors } = useGastos();
  const today = manilaToday();
  const weekEnd = shiftIsoDate(today, 6);
  const month = monthStart(today);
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
  const transactionsQuery = useQuery({
    queryKey: queryKeys.transactions,
    queryFn: () => listTransactions(db),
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

  if (
    billsQuery.isLoading ||
    accountsQuery.isLoading ||
    categoriesQuery.isLoading ||
    transactionsQuery.isLoading
  ) {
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
  const dueSoon = bills
    .filter((bill) => bill.active === 1)
    .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date));
  const dueThisWeek = dueSoon.filter(
    (bill) => bill.next_due_date >= today && bill.next_due_date <= weekEnd,
  );
  const weekTotal = dueThisWeek.reduce((sum, bill) => sum + bill.amount, 0);
  const paidThisMonth = (transactionsQuery.data ?? []).filter(
    (row) =>
      row.type === 'expense' &&
      row.date >= month &&
      row.date <= today &&
      bills.some((bill) => bill.category === row.category && bill.account === row.account),
  );

  return (
    <ScreenBackground>
      <NestedHeader title="Recurring bills" />
      <StatusBanners />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, paddingTop: 8 }}
        refreshControl={
          <RefreshControl refreshing={sync.syncing} onRefresh={() => sync.syncNow()} />
        }>
        <View style={{ backgroundColor: colors.card, borderRadius: 28, padding: 20 }}>
          <Text style={{ textAlign: 'center', color: colors.muted }}>Due this week</Text>
          <Text
            style={{
              textAlign: 'center',
              color: colors.ink,
              fontSize: 36,
              fontWeight: '800',
              marginTop: 8,
            }}>
            {formatPhp(weekTotal)}
          </Text>
          <View
            style={{
              alignSelf: 'center',
              marginTop: 12,
              backgroundColor: colors.goldSoft,
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 6,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
            }}>
            <Icon name="bell" color={colors.brown} size={14} />
            <Text style={{ color: colors.brown, fontWeight: '600' }}>
              {dueThisWeek.length} {dueThisWeek.length === 1 ? 'bill' : 'bills'} upcoming
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => router.push('/bills/form')}
          style={{
            marginTop: 16,
            backgroundColor: colors.black,
            borderRadius: 999,
            paddingVertical: 14,
            alignItems: 'center',
          }}>
          <Text style={{ color: colors.card, fontWeight: '700' }}>Add bill</Text>
        </Pressable>

        <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700', marginTop: 24 }}>
          Due soon
        </Text>
        {dueSoon.length === 0 ? (
          <View
            style={{
              marginTop: 10,
              backgroundColor: colors.card,
              borderRadius: 24,
              padding: 16,
            }}>
            <Text style={{ color: colors.ink, fontWeight: '600' }}>No bills yet</Text>
            <Text style={{ color: colors.muted, marginTop: 4 }}>
              Add a weekly, monthly, or yearly bill. Gastos asks before recording each payment.
            </Text>
          </View>
        ) : null}

        {dueSoon.map((bill) => {
          const overdue = bill.next_due_date < today;
          const days = daysUntil(bill.next_due_date, today);
          const chipBg = overdue || days <= 3 ? colors.goldSoft : colors.infoSoft;
          const chipFg = overdue || days <= 3 ? colors.brown : '#2B5F8A';
          return (
            <View
              key={bill.id}
              style={{
                marginTop: 12,
                backgroundColor: colors.card,
                borderRadius: 24,
                padding: 16,
              }}>
              <Pressable onPress={() => router.push(`/bills/form?id=${bill.id}`)}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <View
                    style={{
                      backgroundColor: chipBg,
                      borderRadius: 999,
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                    }}>
                    <Icon name={overdue || days <= 3 ? 'bell' : 'clock'} color={chipFg} size={12} />
                    <Text style={{ color: chipFg, fontWeight: '600', fontSize: 12 }}>
                      {overdue
                        ? 'Overdue'
                        : days === 0
                          ? 'Due today'
                          : `Due in ${days} ${days === 1 ? 'day' : 'days'}`}
                    </Text>
                  </View>
                  <Text style={{ color: colors.ink, fontWeight: '700' }}>{formatPhp(bill.amount)}</Text>
                </View>
                <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700', marginTop: 10 }}>
                  {categoryName.get(bill.category) ?? 'Bill'}
                </Text>
                <Text style={{ color: colors.muted, marginTop: 4 }}>
                  Due {formatShortMonthDay(bill.next_due_date)} · {FREQUENCY_LABELS[bill.frequency]} ·{' '}
                  {accountName.get(bill.account) ?? 'Account'}
                </Text>
              </Pressable>
              <View style={{ alignItems: 'flex-end', marginTop: 12 }}>
                <Pressable
                  onPress={() => {
                    setError(null);
                    setConfirming(bill);
                  }}
                  style={{
                    backgroundColor: colors.black,
                    borderRadius: 999,
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                  }}>
                  <Text style={{ color: colors.card, fontWeight: '700' }}>Record payment</Text>
                </Pressable>
              </View>
              <Pressable onPress={() => deleteMutation.mutate(bill.id)} style={{ marginTop: 8 }}>
                <Text style={{ color: colors.danger, fontSize: 13 }}>Delete bill</Text>
              </Pressable>
            </View>
          );
        })}

        <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700', marginTop: 24 }}>
          Paid this month
        </Text>
        {paidThisMonth.length === 0 ? (
          <View
            style={{
              marginTop: 10,
              backgroundColor: colors.card,
              borderRadius: 24,
              padding: 16,
            }}>
            <Text style={{ color: colors.muted }}>No recorded bill payments this month.</Text>
          </View>
        ) : (
          paidThisMonth.map((row) => (
            <View
              key={row.id}
              style={{
                marginTop: 10,
                backgroundColor: colors.card,
                borderRadius: 24,
                padding: 16,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}>
              <View>
                <Text style={{ color: colors.ink, fontWeight: '700' }}>
                  {row.note.trim() || categoryName.get(row.category ?? '') || 'Bill'}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
                  <Icon name="check" color={colors.success} size={14} />
                  <Text style={{ color: colors.success }}>Paid {formatShortMonthDay(row.date)}</Text>
                </View>
              </View>
              <Text style={{ color: colors.ink, fontWeight: '700' }}>{formatPhp(row.amount)}</Text>
            </View>
          ))
        )}
      </ScrollView>

      {confirming ? (
        <View
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: 'rgba(0,0,0,0.4)',
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 24,
          }}>
          <View style={{ width: '100%', backgroundColor: colors.card, borderRadius: 24, padding: 16 }}>
            <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>
              Record this payment?
            </Text>
            <Text style={{ color: colors.muted, marginTop: 8 }}>
              {categoryName.get(confirming.category) ?? 'Bill'} · {formatPhp(confirming.amount)} from{' '}
              {accountName.get(confirming.account) ?? 'Account'} on {today}.
            </Text>
            <Text style={{ color: colors.muted, marginTop: 8 }}>
              Confirming writes an expense and moves the next due date forward.
            </Text>
            {error ? <Text style={{ color: colors.danger, marginTop: 8 }}>{error}</Text> : null}
            <Pressable
              onPress={() => payMutation.mutate(confirming.id)}
              style={{
                marginTop: 16,
                backgroundColor: colors.black,
                borderRadius: 999,
                paddingVertical: 12,
                alignItems: 'center',
              }}>
              <Text style={{ color: colors.card, fontWeight: '700' }}>Confirm payment</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setConfirming(null);
                setError(null);
              }}
              style={{ marginTop: 12, alignItems: 'center', paddingVertical: 8 }}>
              <Text style={{ color: colors.ink, fontWeight: '600' }}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </ScreenBackground>
  );
}
