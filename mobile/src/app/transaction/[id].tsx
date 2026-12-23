import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, Text, View } from 'react-native';

import { LoadingState, MessageState, OfflineBanner } from '@/components/screen-state';
import { TransactionForm } from '@/components/transaction-form';
import { getTransaction, saveTransaction, softDeleteTransaction } from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import { useOffline } from '@/hooks/use-offline';

export default function EditTransactionScreen() {
  const db = useSQLiteContext();
  const offline = useOffline();
  const invalidate = useInvalidateLedger();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useQuery({
    queryKey: ['transaction', id],
    queryFn: () => getTransaction(db, id),
  });
  const deleteMutation = useMutation({
    mutationFn: () => softDeleteTransaction(db, id),
    onSuccess: async () => {
      await invalidate();
      router.replace('/transactions');
    },
  });

  if (query.isLoading) {
    return <LoadingState label="Loading transaction" />;
  }
  if (query.isError) {
    return (
      <MessageState
        title="Could not load transaction"
        message="Check the local database and try again."
        actionLabel="Retry"
        onAction={() => query.refetch()}
      />
    );
  }
  if (!query.data || query.data.deleted_at) {
    return (
      <MessageState
        title="Transaction not found"
        message="It may have been deleted."
        actionLabel="Back to transactions"
        onAction={() => router.replace('/transactions')}
      />
    );
  }

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-900">
      <OfflineBanner visible={offline} />
      <TransactionForm
        type={query.data.type}
        initial={query.data}
        submitLabel="Save changes"
        onSubmit={async (input) => {
          await saveTransaction(db, { id, type: query.data!.type, ...input });
          await invalidate();
          router.back();
        }}
      />
      <Pressable onPress={() => deleteMutation.mutate()} className="items-center py-4">
        <Text className="text-sm text-red-700 dark:text-red-300">Delete transaction</Text>
      </Pressable>
    </View>
  );
}
