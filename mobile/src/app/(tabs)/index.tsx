import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { AppHeader } from '@/components/app-header';
import { CategoryBadge } from '@/components/category-badge';
import { ScalePress } from '@/components/motion';
import { ProgressBar } from '@/components/progress-bar';
import { LoadingState, MessageState } from '@/components/screen-state';
import { ScreenBackground } from '@/components/screen-background';
import { StatusBanners } from '@/components/status-banners';
import { StatusChip } from '@/components/status-chip';
import {
  listAccounts,
  listAllBudgets,
  listCategories,
  listRecurringTransactions,
  listTransactions,
} from '@/db/repo';
import { upcomingBills } from '@/lib/bills';
import {
  budgetWarning,
  calculateSafeToSpend,
  categorySpending,
  progressPercent,
  topCategories,
} from '@/lib/budgets';
import { formatDayHeading, manilaToday, monthStart } from '@/lib/manila';
import { formatPhp, formatPhpCompact } from '@/lib/money';
import { queryKeys } from '@/lib/query-keys';
import { useSyncStatus } from '@/sync/sync-provider';
import { useGastos } from '@/theme/use-gastos';

export default function HomeScreen() {
  const db = useSQLiteContext();
  const sync = useSyncStatus();
  const { colors } = useGastos();
  const today = manilaToday();
  const month = monthStart(today);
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
  const billsQuery = useQuery({
    queryKey: queryKeys.recurring,
    queryFn: () => listRecurringTransactions(db),
  });
  const accountsQuery = useQuery({
    queryKey: queryKeys.accountsAll,
    queryFn: () => listAccounts(db, true),
  });

  if (
    transactionsQuery.isLoading ||
    categoriesQuery.isLoading ||
    budgetsQuery.isLoading ||
    billsQuery.isLoading ||
    accountsQuery.isLoading
  ) {
    return <LoadingState label="Loading home" />;
  }
  if (
    transactionsQuery.isError ||
    categoriesQuery.isError ||
    budgetsQuery.isError ||
    billsQuery.isError ||
    accountsQuery.isError
  ) {
    return (
      <MessageState
        title="Could not load home"
        message="Check the local database and try again."
        actionLabel="Retry"
        onAction={() => {
          transactionsQuery.refetch();
          categoriesQuery.refetch();
          budgetsQuery.refetch();
          billsQuery.refetch();
          accountsQuery.refetch();
        }}
      />
    );
  }

  const transactions = transactionsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const budgets = budgetsQuery.data ?? [];
  const figures = calculateSafeToSpend(transactions, budgets, today);
  const top = topCategories(transactions, categories, today, 3);
  const upcoming = upcomingBills(billsQuery.data ?? [], today);
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const monthBudgets = budgets.filter((row) => row.deleted_at === null && row.month === month);
  const budgetByCategory = new Map(monthBudgets.map((row) => [row.category, row]));
  const accountName = new Map((accountsQuery.data ?? []).map((account) => [account.id, account.name]));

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
            backgroundColor: colors.card,
            borderRadius: 28,
            padding: 20,
          }}>
          {figures.kind === 'no-budget' ? (
            <>
              <Text style={{ textAlign: 'center', color: colors.muted }}>Spent this month</Text>
              <Text
                style={{
                  textAlign: 'center',
                  color: colors.ink,
                  fontSize: 36,
                  fontWeight: '800',
                  marginTop: 8,
                }}>
                {formatPhp(figures.spentThisMonth)}
              </Text>
              <Text style={{ textAlign: 'center', color: colors.muted, marginTop: 10 }}>
                Set a budget to see what is safe to spend
              </Text>
            </>
          ) : figures.kind === 'overspent' ? (
            <>
              <Text style={{ textAlign: 'center', color: colors.muted }}>Overspent</Text>
              <Text
                style={{
                  textAlign: 'center',
                  color: colors.danger,
                  fontSize: 36,
                  fontWeight: '800',
                  marginTop: 8,
                }}>
                {formatPhp(figures.overspentAmount)}
              </Text>
              <View
                style={{
                  alignSelf: 'center',
                  marginTop: 12,
                  backgroundColor: colors.dangerSoft,
                  borderRadius: 999,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                }}>
                <Text style={{ color: colors.danger, fontWeight: '600', fontSize: 13 }}>
                  Budgeted categories are over this month
                </Text>
              </View>
            </>
          ) : (
            <>
              <Text style={{ textAlign: 'center', color: colors.muted }}>Safe to spend per day</Text>
              <Text
                style={{
                  textAlign: 'center',
                  color: colors.ink,
                  fontSize: 36,
                  fontWeight: '800',
                  marginTop: 8,
                }}>
                {formatPhp(figures.dailyAmount)}
              </Text>
              <View
                style={{
                  alignSelf: 'center',
                  marginTop: 12,
                  backgroundColor: colors.goldSoft,
                  borderRadius: 999,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                }}>
                <Text style={{ color: colors.brown, fontWeight: '600', fontSize: 13 }}>
                  On track · {figures.daysLeft} {figures.daysLeft === 1 ? 'day' : 'days'} left
                </Text>
              </View>
            </>
          )}

          <View
            style={{
              marginTop: 18,
              paddingTop: 16,
              borderTopWidth: 1,
              borderTopColor: colors.line,
              flexDirection: 'row',
            }}>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={{ color: colors.muted, fontSize: 13 }}>Spent this month</Text>
              <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700', marginTop: 4 }}>
                {formatPhp(figures.spentThisMonth)}
              </Text>
            </View>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={{ color: colors.muted, fontSize: 13 }}>Budget left</Text>
              <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700', marginTop: 4 }}>
                {figures.kind === 'no-budget'
                  ? '—'
                  : formatPhp(figures.budgetLeft < 0 ? 0 : figures.budgetLeft)}
              </Text>
            </View>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
          <ScalePress
            onPress={() => router.push('/add')}
            style={{
              flex: 1,
              backgroundColor: colors.black,
              borderRadius: 999,
              paddingVertical: 14,
              alignItems: 'center',
            }}>
            <Text style={{ color: colors.card, fontWeight: '700' }}>Add expense</Text>
          </ScalePress>
          <ScalePress
            onPress={() => router.push('/budget')}
            style={{
              flex: 1,
              backgroundColor: colors.card,
              borderRadius: 999,
              paddingVertical: 14,
              alignItems: 'center',
            }}>
            <Text style={{ color: colors.ink, fontWeight: '700' }}>View budget</Text>
          </ScalePress>
        </View>

        <View
          style={{
            marginTop: 24,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}>
          <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>Top categories</Text>
          <Pressable onPress={() => router.push('/budget')}>
            <Text style={{ color: colors.muted, fontSize: 13 }}>All budgets</Text>
          </Pressable>
        </View>

        <View
          style={{
            marginTop: 10,
            backgroundColor: colors.card,
            borderRadius: 24,
            overflow: 'hidden',
          }}>
          {top.length === 0 ? (
            <View style={{ padding: 16 }}>
              <Text style={{ color: colors.ink, fontWeight: '600' }}>No spending this month</Text>
              <Text style={{ color: colors.muted, marginTop: 4 }}>
                Expenses will show here after you add them.
              </Text>
            </View>
          ) : (
            top.map((row, index) => {
              const category = categoryById.get(row.categoryId);
              const budget = budgetByCategory.get(row.categoryId);
              const spent = categorySpending(transactions, month, row.categoryId);
              const percent = budget ? progressPercent(spent, budget.amount) : 0;
              const warning = budget ? budgetWarning(spent, budget.amount) : 'ok';
              return (
                <View
                  key={row.categoryId}
                  style={{
                    padding: 16,
                    borderTopWidth: index === 0 ? 0 : 1,
                    borderTopColor: colors.line,
                  }}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                    <CategoryBadge name={row.name} icon={category?.icon} />
                    <View style={{ flex: 1 }}>
                      <View
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: 8,
                        }}>
                        <Text style={{ color: colors.ink, fontWeight: '700', flex: 1 }}>
                          {row.name}
                        </Text>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={{ color: colors.ink, fontWeight: '700' }}>
                            {formatPhpCompact(row.amount)}
                          </Text>
                          {budget ? (
                            <Text style={{ color: colors.muted, fontSize: 12 }}>
                              of {formatPhpCompact(budget.amount)}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                      {budget ? (
                        <View style={{ marginTop: 6, alignSelf: 'flex-start' }}>
                          <StatusChip warning={warning} percent={percent} />
                        </View>
                      ) : (
                        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>
                          No budget set
                        </Text>
                      )}
                    </View>
                  </View>
                  {budget ? (
                    <View style={{ marginTop: 10 }}>
                      <ProgressBar percent={percent} warning={warning} />
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </View>

        <View
          style={{
            marginTop: 24,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}>
          <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>Upcoming bills</Text>
          <Pressable onPress={() => router.push('/bills')}>
            <Text style={{ color: colors.muted, fontSize: 13 }}>View all</Text>
          </Pressable>
        </View>
        {upcoming.length === 0 ? (
          <View
            style={{
              marginTop: 10,
              backgroundColor: colors.card,
              borderRadius: 24,
              padding: 16,
            }}>
            <Text style={{ color: colors.ink, fontWeight: '600' }}>No upcoming bills</Text>
            <Text style={{ color: colors.muted, marginTop: 4 }}>
              Active bills due in the next 14 days will show here.
            </Text>
          </View>
        ) : (
          upcoming.map((bill) => (
            <ScalePress
              key={bill.id}
              onPress={() => router.push('/bills')}
              style={{
                marginTop: 10,
                backgroundColor: colors.card,
                borderRadius: 24,
                padding: 16,
              }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={{ color: colors.ink, fontWeight: '700' }}>
                    {categoryById.get(bill.category)?.name ?? 'Bill'}
                  </Text>
                  <Text style={{ color: colors.muted, marginTop: 4 }}>
                    Due {formatDayHeading(bill.next_due_date, today)}
                    {accountName.get(bill.account) ? ` · ${accountName.get(bill.account)}` : ''}
                  </Text>
                </View>
                <Text style={{ color: colors.ink, fontWeight: '700' }}>{formatPhp(bill.amount)}</Text>
              </View>
            </ScalePress>
          ))
        )}
      </ScrollView>
    </ScreenBackground>
  );
}
