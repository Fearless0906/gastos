import { useMutation, useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';

import { AppHeader } from '@/components/app-header';
import { CategoryBadge } from '@/components/category-badge';
import { Icon } from '@/components/icon';
import { ScalePress } from '@/components/motion';
import { ProgressBar } from '@/components/progress-bar';
import { LoadingState, MessageState } from '@/components/screen-state';
import { ScreenBackground } from '@/components/screen-background';
import { StatusBanners } from '@/components/status-banners';
import { StatusChip } from '@/components/status-chip';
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
  categoryBudgetProgress,
  categorySpending,
  progressPercent,
  spentThisMonth,
  totalBudget,
} from '@/lib/budgets';
import { formatMonthLabel, manilaToday, monthStart } from '@/lib/manila';
import { centavosToPesoInput, formatPhpCompact, parsePesoInputToCentavos } from '@/lib/money';
import { queryKeys } from '@/lib/query-keys';
import { useSyncStatus } from '@/sync/sync-provider';
import { useGastos } from '@/theme/use-gastos';

export default function BudgetScreen() {
  const db = useSQLiteContext();
  const sync = useSyncStatus();
  const invalidate = useInvalidateLedger();
  const { colors } = useGastos();
  const today = manilaToday();
  const month = monthStart(today);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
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

  const budgets = budgetsQuery.data ?? [];
  const budgetByCategory = new Map(budgets.map((budget) => [budget.category, budget]));
  const expenseCategories = (categoriesQuery.data ?? [])
    .filter((category) => category.type === 'expense')
    .sort((left, right) => {
      const leftBudget = budgetByCategory.has(left.id) ? 0 : 1;
      const rightBudget = budgetByCategory.has(right.id) ? 0 : 1;
      if (leftBudget !== rightBudget) {
        return leftBudget - rightBudget;
      }
      return left.name.localeCompare(right.name);
    });
  const progress = categoryBudgetProgress(
    categoriesQuery.data ?? [],
    budgets,
    transactionsQuery.data ?? [],
    month,
  );
  const progressByCategory = new Map(progress.map((row) => [row.categoryId, row]));
  const spentTotal = spentThisMonth(transactionsQuery.data ?? [], month);
  const budgetTotal = totalBudget(budgets, month);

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
      setEditingId(null);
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

  const monthName = formatMonthLabel(month).split(' ')[0];

  return (
    <ScreenBackground>
      <StatusBanners />
      <AppHeader />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140, paddingTop: 8 }}
        refreshControl={
          <RefreshControl refreshing={sync.syncing} onRefresh={() => sync.syncNow()} />
        }>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
          }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.ink, fontSize: 26, fontWeight: '800' }}>
              {monthName} Budget
            </Text>
            <Text style={{ color: colors.muted, marginTop: 4 }}>
              {formatPhpCompact(spentTotal)} / {formatPhpCompact(budgetTotal)} spent
            </Text>
          </View>
          <ScalePress
            onPress={() => copyMutation.mutate()}
            disabled={copyMutation.isPending}
            style={{
              backgroundColor: colors.card,
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 10,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
            }}>
            <Icon name="copy" color={colors.ink} size={14} />
            <Text style={{ color: colors.ink, fontWeight: '600', fontSize: 13 }}>
              {copyMutation.isPending ? 'Copying…' : 'Copy last month'}
            </Text>
          </ScalePress>
        </View>
        {copied ? (
          <Text style={{ marginTop: 10, color: colors.success }}>{copied}</Text>
        ) : null}
        {error ? <Text style={{ marginTop: 10, color: colors.danger }}>{error}</Text> : null}

        {expenseCategories.length === 0 ? (
          <View style={{ marginTop: 40, alignItems: 'center' }}>
            <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>
              No expense categories
            </Text>
            <Text style={{ color: colors.muted, marginTop: 8, textAlign: 'center' }}>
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
          const percent = row ? progressPercent(row.spent, row.budgetAmount) : 0;
          const remaining = existing ? Math.max(0, existing.amount - spent) : 0;
          const editing = editingId === category.id;
          return (
            <Pressable
              key={category.id}
              onPress={() => setEditingId(category.id)}
              style={{
                marginTop: 12,
                backgroundColor: colors.card,
                borderRadius: 24,
                padding: 16,
              }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <CategoryBadge name={category.name} icon={category.icon} size={28} />
                <Text style={{ color: colors.ink, fontWeight: '700', flex: 1 }}>{category.name}</Text>
                {row ? <StatusChip warning={row.warning} percent={percent} /> : null}
              </View>
              {row ? (
                <View style={{ marginTop: 12 }}>
                  <ProgressBar percent={percent} warning={row.warning} />
                </View>
              ) : (
                <Text style={{ color: colors.muted, marginTop: 10 }}>No budget set</Text>
              )}
              <View
                style={{
                  marginTop: 10,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                }}>
                <Text style={{ color: colors.ink }}>
                  {formatPhpCompact(spent)}
                  {existing ? ` / ${formatPhpCompact(existing.amount)}` : ''}
                </Text>
                <Text style={{ color: colors.muted }}>
                  {existing ? `${formatPhpCompact(remaining)} left` : 'Tap to set'}
                </Text>
              </View>
              {editing ? (
                <View style={{ marginTop: 12 }}>
                  <TextInput
                    value={draft}
                    onChangeText={(value) =>
                      setDrafts((current) => ({ ...current, [category.id]: value }))
                    }
                    placeholder="Monthly amount"
                    placeholderTextColor={colors.muted}
                    keyboardType="decimal-pad"
                    style={{
                      backgroundColor: colors.cardMuted,
                      borderRadius: 16,
                      paddingHorizontal: 14,
                      paddingVertical: 12,
                      color: colors.ink,
                    }}
                  />
                  <ScalePress
                    onPress={() => saveMutation.mutate(category.id)}
                    style={{
                      marginTop: 10,
                      backgroundColor: colors.black,
                      borderRadius: 999,
                      paddingVertical: 12,
                      alignItems: 'center',
                    }}>
                    <Text style={{ color: colors.card, fontWeight: '700' }}>
                      {existing ? 'Update budget' : 'Save budget'}
                    </Text>
                  </ScalePress>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </ScreenBackground>
  );
}
