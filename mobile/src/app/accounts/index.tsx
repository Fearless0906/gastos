import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { NestedHeader } from '@/components/app-header';
import { LoadingState, MessageState } from '@/components/screen-state';
import { ScreenBackground } from '@/components/screen-background';
import { StatusBanners } from '@/components/status-banners';
import { listAccounts, listAllTransactions, softDeleteAccount } from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import { calculateAccountBalance } from '@/lib/balances';
import { ACCOUNT_TYPE_LABELS } from '@/lib/labels';
import { formatPhp } from '@/lib/money';
import { queryKeys } from '@/lib/query-keys';
import { useGastos } from '@/theme/use-gastos';

export default function AccountsScreen() {
  const db = useSQLiteContext();
  const invalidate = useInvalidateLedger();
  const { colors } = useGastos();
  const accountsQuery = useQuery({
    queryKey: queryKeys.accounts,
    queryFn: () => listAccounts(db),
  });
  const transactionsQuery = useQuery({
    queryKey: queryKeys.transactionsAll,
    queryFn: () => listAllTransactions(db),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => softDeleteAccount(db, id),
    onSuccess: invalidate,
  });

  if (accountsQuery.isLoading || transactionsQuery.isLoading) {
    return <LoadingState label="Loading accounts" />;
  }
  if (accountsQuery.isError || transactionsQuery.isError) {
    return (
      <MessageState
        title="Could not load accounts"
        message="Check the local database and try again."
        actionLabel="Retry"
        onAction={() => {
          accountsQuery.refetch();
          transactionsQuery.refetch();
        }}
      />
    );
  }

  const accounts = accountsQuery.data ?? [];
  const transactions = transactionsQuery.data ?? [];

  return (
    <ScreenBackground>
      <NestedHeader title="Accounts" />
      <StatusBanners />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, paddingTop: 8 }}>
        <Pressable
          onPress={() => router.push('/accounts/form')}
          style={{
            backgroundColor: colors.black,
            borderRadius: 999,
            paddingVertical: 14,
            alignItems: 'center',
          }}>
          <Text style={{ color: colors.card, fontWeight: '700' }}>Add account</Text>
        </Pressable>

        {accounts.length === 0 ? (
          <View style={{ marginTop: 40, alignItems: 'center' }}>
            <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>No accounts yet</Text>
            <Text style={{ color: colors.muted, marginTop: 8, textAlign: 'center' }}>
              Add cash, bank, e-wallet, or a credit card. Balances are calculated from transactions.
            </Text>
          </View>
        ) : null}

        {accounts.map((account) => {
          const balance = calculateAccountBalance(account, transactions);
          return (
            <View
              key={account.id}
              style={{
                marginTop: 12,
                backgroundColor: colors.card,
                borderRadius: 24,
                padding: 16,
              }}>
              <Pressable onPress={() => router.push(`/accounts/form?id=${account.id}`)}>
                <Text style={{ color: colors.ink, fontWeight: '700' }}>{account.name}</Text>
                <Text style={{ color: colors.muted, marginTop: 4 }}>
                  {ACCOUNT_TYPE_LABELS[account.type]}
                </Text>
                {account.type === 'credit_card' ? (
                  <View style={{ marginTop: 8 }}>
                    <Text style={{ color: colors.ink, fontSize: 22, fontWeight: '800' }}>
                      Owed {formatPhp(balance.amount)}
                    </Text>
                    <Text style={{ color: colors.muted, marginTop: 4 }}>
                      Limit {formatPhp(balance.creditLimit ?? 0)} · Available{' '}
                      {formatPhp(balance.availableCredit ?? 0)}
                    </Text>
                  </View>
                ) : (
                  <Text style={{ color: colors.ink, fontSize: 22, fontWeight: '800', marginTop: 8 }}>
                    {formatPhp(balance.amount)}
                  </Text>
                )}
              </Pressable>
              <Pressable onPress={() => deleteMutation.mutate(account.id)} style={{ marginTop: 12 }}>
                <Text style={{ color: colors.danger }}>Delete account</Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </ScreenBackground>
  );
}
