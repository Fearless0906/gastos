import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { LoadingState, MessageState, OfflineBanner } from '@/components/screen-state';
import { listAccounts, listAllTransactions, softDeleteAccount } from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import { useOffline } from '@/hooks/use-offline';
import { calculateAccountBalance } from '@/lib/balances';
import { ACCOUNT_TYPE_LABELS } from '@/lib/labels';
import { formatPhp } from '@/lib/money';
import { queryKeys } from '@/lib/query-keys';

export default function AccountsScreen() {
  const db = useSQLiteContext();
  const offline = useOffline();
  const invalidate = useInvalidateLedger();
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
    <View className="flex-1 bg-ink-50 dark:bg-ink-900">
      <OfflineBanner visible={offline} />
      <ScrollView className="flex-1 px-4" contentContainerClassName="pb-8 pt-3">
        <Pressable
          onPress={() => router.push('/accounts/form')}
          className="items-center rounded-full bg-peso py-3 dark:bg-peso-dark">
          <Text className="font-semibold text-white dark:text-ink-900">Add account</Text>
        </Pressable>

        {accounts.length === 0 ? (
          <View className="mt-10 items-center">
            <Text className="text-lg font-semibold text-ink-900 dark:text-ink-50">No accounts yet</Text>
            <Text className="mt-2 text-center text-ink-700 dark:text-ink-100">
              Add cash, bank, e-wallet, or a credit card. Balances are calculated from transactions.
            </Text>
          </View>
        ) : null}

        {accounts.map((account) => {
          const balance = calculateAccountBalance(account, transactions);
          return (
            <View key={account.id} className="mt-3 rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
              <Pressable onPress={() => router.push(`/accounts/form?id=${account.id}`)}>
                <Text className="text-base font-medium text-ink-900 dark:text-ink-50">
                  {account.name}
                </Text>
                <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
                  {ACCOUNT_TYPE_LABELS[account.type]}
                </Text>
                {account.type === 'credit_card' ? (
                  <View className="mt-2">
                    <Text className="text-xl font-semibold text-ink-900 dark:text-ink-50">
                      Owed {formatPhp(balance.amount)}
                    </Text>
                    <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
                      Limit {formatPhp(balance.creditLimit ?? 0)} · Available{' '}
                      {formatPhp(balance.availableCredit ?? 0)}
                    </Text>
                  </View>
                ) : (
                  <Text className="mt-2 text-xl font-semibold text-ink-900 dark:text-ink-50">
                    {formatPhp(balance.amount)}
                  </Text>
                )}
              </Pressable>
              <Pressable onPress={() => deleteMutation.mutate(account.id)} className="mt-3">
                <Text className="text-sm text-red-700 dark:text-red-300">Delete account</Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}
