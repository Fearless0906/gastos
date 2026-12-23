import { useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { NestedHeader } from '@/components/app-header';
import { LoadingState, MessageState } from '@/components/screen-state';
import { ScreenBackground } from '@/components/screen-background';
import { StatusBanners } from '@/components/status-banners';
import { listAccounts, listCategories, listTransactions } from '@/db/repo';
import { exportTransactionsCsv } from '@/lib/csv-export';
import { formatMonthLabel, manilaToday, monthStart, shiftMonth } from '@/lib/manila';
import { queryKeys } from '@/lib/query-keys';
import { useGastos } from '@/theme/use-gastos';

export default function ExportScreen() {
  const db = useSQLiteContext();
  const { colors } = useGastos();
  const [month, setMonth] = useState(monthStart(manilaToday()));
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  if (transactionsQuery.isLoading || accountsQuery.isLoading || categoriesQuery.isLoading) {
    return <LoadingState label="Loading export" />;
  }
  if (transactionsQuery.isError || accountsQuery.isError || categoriesQuery.isError) {
    return (
      <MessageState
        title="Could not load export"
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

  return (
    <ScreenBackground>
      <NestedHeader title="CSV export" />
      <StatusBanners />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, paddingTop: 8 }}>
        <Text style={{ color: colors.muted }}>
          Export transactions for one Asia/Manila month. Amounts are pesos with two decimals. Deleted
          rows are left out.
        </Text>
        <View
          style={{
            marginTop: 16,
            backgroundColor: colors.card,
            borderRadius: 18,
            paddingHorizontal: 12,
            paddingVertical: 12,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
          <Pressable onPress={() => setMonth(shiftMonth(month, -1))} style={{ padding: 8 }}>
            <Text style={{ color: colors.ink, fontSize: 18 }}>‹</Text>
          </Pressable>
          <Text style={{ color: colors.ink, fontWeight: '700' }}>{formatMonthLabel(month)}</Text>
          <Pressable onPress={() => setMonth(shiftMonth(month, 1))} style={{ padding: 8 }}>
            <Text style={{ color: colors.ink, fontSize: 18 }}>›</Text>
          </Pressable>
        </View>
        {error ? <Text style={{ marginTop: 12, color: colors.danger }}>{error}</Text> : null}
        {message ? <Text style={{ marginTop: 12, color: colors.muted }}>{message}</Text> : null}
        <Pressable
          onPress={async () => {
            setBusy(true);
            setError(null);
            setMessage(null);
            try {
              await exportTransactionsCsv({
                transactions: transactionsQuery.data ?? [],
                accounts: accountsQuery.data ?? [],
                categories: categoriesQuery.data ?? [],
                month,
              });
              setMessage('CSV is ready.');
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : 'Could not export the CSV.');
            } finally {
              setBusy(false);
            }
          }}
          style={{
            marginTop: 20,
            backgroundColor: colors.black,
            borderRadius: 999,
            paddingVertical: 16,
            alignItems: 'center',
          }}>
          <Text style={{ color: colors.card, fontWeight: '700' }}>
            {busy ? 'Exporting…' : 'Export CSV'}
          </Text>
        </Pressable>
      </ScrollView>
    </ScreenBackground>
  );
}
