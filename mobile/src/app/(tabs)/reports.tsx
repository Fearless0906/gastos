import { useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { RefreshControl, ScrollView, Text, View } from 'react-native';

import { AppHeader } from '@/components/app-header';
import { ProgressBar } from '@/components/progress-bar';
import { LoadingState, MessageState } from '@/components/screen-state';
import { ScreenBackground } from '@/components/screen-background';
import { StatusBanners } from '@/components/status-banners';
import { listCategories, listTransactions } from '@/db/repo';
import { spendingByCategory } from '@/lib/budgets';
import { formatMonthLabel, manilaToday, monthStart, parseIsoDate } from '@/lib/manila';
import { formatPhp, formatPhpCompact, formatPhpThousands } from '@/lib/money';
import { queryKeys } from '@/lib/query-keys';
import { useSyncStatus } from '@/sync/sync-provider';
import { compareWithLastMonth, sixMonthTrend } from '@/lib/reports';
import { useKubo } from '@/theme/use-kubo';

const BAR_COLORS = ['#111111', '#8B5A2B', '#2B5F8A', '#C4A15A', '#6B4C9A'];

export default function ReportsScreen() {
  const db = useSQLiteContext();
  const sync = useSyncStatus();
  const { colors } = useKubo();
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
  const average =
    trend.length === 0
      ? 0
      : Math.round(trend.reduce((sum, row) => sum + row.amount, 0) / trend.length);
  const monthName = formatMonthLabel(month).split(' ')[0];
  const previousName = formatMonthLabel(comparison.previousMonth).split(' ')[0];
  const spentTotal = byCategory.reduce((sum, row) => sum + row.amount, 0);
  const percentChange =
    comparison.previousSpent === 0
      ? null
      : Math.round((Math.abs(comparison.difference) * 1000) / comparison.previousSpent) / 10;
  const saved = comparison.previousSpent - comparison.currentSpent;

  return (
    <ScreenBackground>
      <StatusBanners />
      <AppHeader title="Reports" />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140, paddingTop: 4 }}
        refreshControl={
          <RefreshControl refreshing={sync.syncing} onRefresh={() => sync.syncNow()} />
        }>
        <View style={{ backgroundColor: colors.card, borderRadius: 28, padding: 20 }}>
          <Text style={{ textAlign: 'center', color: colors.muted }}>{monthName} spending</Text>
          <Text
            style={{
              textAlign: 'center',
              color: colors.ink,
              fontSize: 36,
              fontWeight: '800',
              marginTop: 8,
            }}>
            {formatPhp(comparison.currentSpent)}
          </Text>
          <View
            style={{
              alignSelf: 'center',
              marginTop: 12,
              backgroundColor: comparison.difference <= 0 ? colors.successSoft : colors.dangerSoft,
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 6,
            }}>
            <Text
              style={{
                color: comparison.difference <= 0 ? colors.success : colors.danger,
                fontWeight: '600',
              }}>
              {comparison.difference === 0
                ? `Same as ${previousName}`
                : comparison.previousSpent === 0
                  ? `${formatPhp(comparison.currentSpent)} more than ${previousName}`
                  : comparison.difference < 0
                    ? `${percentChange ?? 0}% less than ${previousName}`
                    : `${percentChange ?? 0}% more than ${previousName}`}
            </Text>
          </View>
          <Text style={{ textAlign: 'center', color: colors.muted, marginTop: 10 }}>
            {saved >= 0
              ? `${formatPhp(saved)} saved vs. last month (${formatPhp(comparison.previousSpent)})`
              : `${formatPhp(-saved)} more vs. last month (${formatPhp(comparison.previousSpent)})`}
          </Text>
        </View>

        <View
          style={{
            marginTop: 16,
            backgroundColor: colors.card,
            borderRadius: 28,
            padding: 20,
          }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>6-month trend</Text>
            <View
              style={{
                backgroundColor: colors.goldSoft,
                borderRadius: 999,
                paddingHorizontal: 10,
                paddingVertical: 4,
              }}>
              <Text style={{ color: colors.brown, fontWeight: '600', fontSize: 12 }}>
                Avg {formatPhpThousands(average)}
              </Text>
            </View>
          </View>
          <View
            style={{
              marginTop: 18,
              height: 160,
              flexDirection: 'row',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: 8,
            }}>
            {trend.map((row, index) => {
              const height = maxTrend === 0 ? 8 : Math.max(8, Math.round((row.amount * 120) / maxTrend));
              const current = index === trend.length - 1;
              const { month: monthNumber } = parseIsoDate(row.month);
              const label = new Date(Date.UTC(2026, monthNumber - 1, 1)).toLocaleDateString('en-PH', {
                month: 'short',
                timeZone: 'UTC',
              });
              return (
                <View key={row.month} style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 6 }}>
                    {formatPhpThousands(row.amount).replace('₱', '')}
                  </Text>
                  <View
                    style={{
                      width: '100%',
                      height,
                      borderRadius: 10,
                      backgroundColor: current ? colors.gold : colors.goldSoft,
                    }}
                  />
                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>{label}</Text>
                </View>
              );
            })}
          </View>
        </View>

        <View
          style={{
            marginTop: 16,
            backgroundColor: colors.card,
            borderRadius: 28,
            padding: 20,
          }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>
              Spending by category
            </Text>
            <Text style={{ color: colors.muted }}>
              {byCategory.length} {byCategory.length === 1 ? 'category' : 'categories'}
            </Text>
          </View>
          {byCategory.length === 0 ? (
            <Text style={{ color: colors.muted, marginTop: 12 }}>
              No spending this month. Transfers are left out of spending.
            </Text>
          ) : (
            byCategory.map((row, index) => {
              const percent = spentTotal === 0 ? 0 : Math.round((row.amount * 100) / spentTotal);
              return (
                <View key={row.categoryId} style={{ marginTop: 14 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: colors.ink, fontWeight: '600' }}>
                      {row.name} · {percent}%
                    </Text>
                    <Text style={{ color: colors.ink, fontWeight: '700' }}>
                      {formatPhpCompact(row.amount)}
                    </Text>
                  </View>
                  <View style={{ marginTop: 8 }}>
                    <ProgressBar percent={percent} color={BAR_COLORS[index % BAR_COLORS.length]} />
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}
