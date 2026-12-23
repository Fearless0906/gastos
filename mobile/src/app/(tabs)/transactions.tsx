import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';

import { AppHeader } from '@/components/app-header';
import { CategoryBadge } from '@/components/category-badge';
import { ChoiceRow } from '@/components/choice-row';
import { Icon } from '@/components/icon';
import { ScalePress } from '@/components/motion';
import { LoadingState, MessageState } from '@/components/screen-state';
import { ScreenBackground } from '@/components/screen-background';
import { StatusBanners } from '@/components/status-banners';
import {
  listAccounts,
  listCategories,
  listTransactions,
  restoreTransaction,
  softDeleteTransaction,
} from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import { formatDayGroupHeading, manilaToday } from '@/lib/manila';
import { formatPhp } from '@/lib/money';
import { queryKeys } from '@/lib/query-keys';
import { useSyncStatus } from '@/sync/sync-provider';
import { filterTransactions, groupTransactionsByDay, UNDO_WINDOW_MS } from '@/lib/transactions';
import type { TransactionFilters, TransactionType } from '@/lib/types';
import { useGastos } from '@/theme/use-gastos';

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
  const { colors } = useGastos();
  const today = manilaToday();
  const [filters, setFilters] = useState<TransactionFilters>(emptyFilters);
  const [pendingUndo, setPendingUndo] = useState<string | null>(null);
  const [showMoreFilters, setShowMoreFilters] = useState(false);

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
  const categoryById = useMemo(() => {
    return new Map((categoriesQuery.data ?? []).map((category) => [category.id, category]));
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
  const expenseCategories = (categoriesQuery.data ?? []).filter(
    (category) => !category.deleted_at && category.type === 'expense',
  );

  return (
    <ScreenBackground>
      <StatusBanners />
      <AppHeader title="Transactions" />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140, paddingTop: 4 }}
        refreshControl={
          <RefreshControl refreshing={sync.syncing} onRefresh={() => sync.syncNow()} />
        }>
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: 999,
            paddingHorizontal: 14,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          }}>
          <Icon name="search" color={colors.muted} size={16} />
          <TextInput
            value={filters.query}
            onChangeText={(query) => setFilters((current) => ({ ...current, query }))}
            placeholder="Search merchant or note"
            placeholderTextColor={colors.muted}
            style={{ flex: 1, paddingVertical: 12, color: colors.ink, fontSize: 15 }}
          />
        </View>

        <ChoiceRow
          options={[
            { id: 'all', label: 'All' },
            ...expenseCategories.map((category) => ({
              id: category.id,
              label: category.name,
            })),
          ]}
          selectedId={filters.categoryId}
          onSelect={(categoryId) => setFilters((current) => ({ ...current, categoryId }))}
        />

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <ScalePress
            onPress={() => router.push('/income')}
            style={{
              flex: 1,
              backgroundColor: colors.card,
              borderRadius: 999,
              paddingVertical: 10,
              alignItems: 'center',
            }}>
            <Text style={{ color: colors.ink, fontWeight: '600' }}>Add income</Text>
          </ScalePress>
          <ScalePress
            onPress={() => router.push('/transfer')}
            style={{
              flex: 1,
              backgroundColor: colors.card,
              borderRadius: 999,
              paddingVertical: 10,
              alignItems: 'center',
            }}>
            <Text style={{ color: colors.ink, fontWeight: '600' }}>Add transfer</Text>
          </ScalePress>
          <ScalePress
            onPress={() => setShowMoreFilters((open) => !open)}
            style={{
              backgroundColor: colors.card,
              borderRadius: 999,
              paddingHorizontal: 14,
              justifyContent: 'center',
            }}>
            <Text style={{ color: colors.ink, fontWeight: '600' }}>Filters</Text>
          </ScalePress>
        </View>

        {showMoreFilters ? (
          <View style={{ marginTop: 8 }}>
            <ChoiceRow
              options={[
                { id: 'all', label: 'All types' },
                { id: 'expense', label: 'Expense' },
                { id: 'income', label: 'Income' },
                { id: 'transfer', label: 'Transfer' },
              ]}
              selectedId={filters.type}
              onSelect={(id) =>
                setFilters((current) => ({ ...current, type: id as TransactionType | 'all' }))
              }
            />
            <ChoiceRow
              options={[
                { id: 'all', label: 'All accounts' },
                ...(accountsQuery.data ?? [])
                  .filter((account) => !account.deleted_at)
                  .map((account) => ({ id: account.id, label: account.name })),
              ]}
              selectedId={filters.accountId}
              onSelect={(accountId) => setFilters((current) => ({ ...current, accountId }))}
            />
            <TextInput
              value={filters.fromDate}
              onChangeText={(fromDate) => setFilters((current) => ({ ...current, fromDate }))}
              placeholder="From YYYY-MM-DD"
              placeholderTextColor={colors.muted}
              style={{
                marginTop: 8,
                backgroundColor: colors.card,
                borderRadius: 16,
                paddingHorizontal: 12,
                paddingVertical: 10,
                color: colors.ink,
              }}
            />
            <TextInput
              value={filters.toDate}
              onChangeText={(toDate) => setFilters((current) => ({ ...current, toDate }))}
              placeholder="To YYYY-MM-DD"
              placeholderTextColor={colors.muted}
              style={{
                marginTop: 8,
                backgroundColor: colors.card,
                borderRadius: 16,
                paddingHorizontal: 12,
                paddingVertical: 10,
                color: colors.ink,
              }}
            />
          </View>
        ) : null}

        {!hasAny ? (
          <View style={{ marginTop: 40, alignItems: 'center' }}>
            <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>
              No transactions yet
            </Text>
            <Text style={{ color: colors.muted, marginTop: 8, textAlign: 'center' }}>
              Add an expense from the + button. Income and transfers start here.
            </Text>
          </View>
        ) : null}

        {hasAny && groups.length === 0 ? (
          <View style={{ marginTop: 40, alignItems: 'center' }}>
            <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>
              No matching transactions
            </Text>
            <Text style={{ color: colors.muted, marginTop: 8, textAlign: 'center' }}>
              Try a different search or filter.
            </Text>
          </View>
        ) : null}

        {groups.map((group) => {
          const dayTotal = group.items
            .filter((row) => row.type === 'expense')
            .reduce((sum, row) => sum + row.amount, 0);
          return (
            <View key={group.date} style={{ marginTop: 20 }}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  marginBottom: 8,
                }}>
                <Text style={{ color: colors.muted, fontWeight: '600' }}>
                  {formatDayGroupHeading(group.date, today)}
                </Text>
                <Text style={{ color: colors.muted }}>{formatPhp(dayTotal)}</Text>
              </View>
              <View style={{ backgroundColor: colors.card, borderRadius: 24, overflow: 'hidden' }}>
                {group.items.map((row, index) => {
                  const category = row.category ? categoryById.get(row.category) : undefined;
                  const title =
                    row.note.trim() ||
                    (row.type === 'transfer'
                      ? `${accountName.get(row.account) ?? 'Account'} → ${
                          accountName.get(row.destination_account ?? '') ?? 'Account'
                        }`
                      : (category?.name ?? 'Transaction'));
                  const subtitle =
                    row.type === 'transfer'
                      ? `Transfer · ${accountName.get(row.account) ?? 'Account'}`
                      : `${category?.name ?? row.type} · ${accountName.get(row.account) ?? 'Account'}`;
                  const amountPrefix = row.type === 'expense' ? '-' : row.type === 'income' ? '+' : '';
                  return (
                    <View
                      key={row.id}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 12,
                        borderTopWidth: index === 0 ? 0 : 1,
                        borderTopColor: colors.line,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                      }}>
                      <CategoryBadge
                        name={category?.name ?? (row.type === 'income' ? 'Savings' : 'Other')}
                        icon={category?.icon}
                      />
                      <Pressable
                        onPress={() => router.push(`/transaction/${row.id}`)}
                        style={{ flex: 1 }}>
                        <Text style={{ color: colors.ink, fontWeight: '700' }}>{title}</Text>
                        <Text style={{ color: colors.muted, marginTop: 2, fontSize: 12 }}>
                          {subtitle}
                        </Text>
                      </Pressable>
                      <Text style={{ color: colors.ink, fontWeight: '700' }}>
                        {amountPrefix}
                        {formatPhp(row.amount)}
                      </Text>
                      <Pressable onPress={() => router.push(`/transaction/${row.id}`)} hitSlop={8}>
                        <Icon name="edit" color={colors.muted} size={16} />
                      </Pressable>
                      <Pressable onPress={() => deleteMutation.mutate(row.id)} hitSlop={8}>
                        <Icon name="trash" color={colors.muted} size={16} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>

      {pendingUndo ? (
        <View
          style={{
            position: 'absolute',
            left: 20,
            right: 20,
            bottom: 100,
            backgroundColor: colors.black,
            borderRadius: 18,
            paddingHorizontal: 16,
            paddingVertical: 12,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}>
          <Text style={{ color: colors.card }}>Transaction deleted</Text>
          <Pressable onPress={() => undoMutation.mutate(pendingUndo)}>
            <Text style={{ color: colors.cream, fontWeight: '700' }}>Undo</Text>
          </Pressable>
        </View>
      ) : null}
    </ScreenBackground>
  );
}
