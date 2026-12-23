import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, Text } from 'react-native';

import { NestedHeader } from '@/components/app-header';
import { LoadingState, MessageState } from '@/components/screen-state';
import { ScreenBackground } from '@/components/screen-background';
import { StatusBanners } from '@/components/status-banners';
import { TransactionForm } from '@/components/transaction-form';
import { getTransaction, saveTransaction, softDeleteTransaction } from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import { useGastos } from '@/theme/use-gastos';

export default function EditTransactionScreen() {
  const db = useSQLiteContext();
  const invalidate = useInvalidateLedger();
  const { colors } = useGastos();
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
    <ScreenBackground>
      <NestedHeader title="Edit transaction" />
      <StatusBanners />
      <TransactionForm
        type={query.data.type}
        initial={query.data}
        submitLabel="Save"
        onSubmit={async (input) => {
          await saveTransaction(db, { id, type: query.data!.type, ...input });
          await invalidate();
          router.back();
        }}
      />
      <Pressable onPress={() => deleteMutation.mutate()} style={{ alignItems: 'center', padding: 16 }}>
        <Text style={{ color: colors.danger }}>Delete transaction</Text>
      </Pressable>
    </ScreenBackground>
  );
}
