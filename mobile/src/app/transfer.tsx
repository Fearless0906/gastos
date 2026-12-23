import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { View } from 'react-native';

import { StatusBanners } from '@/components/status-banners';
import { TransactionForm } from '@/components/transaction-form';
import { saveTransaction, setLastAccountId } from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';

export default function AddTransferScreen() {
  const db = useSQLiteContext();
  const invalidate = useInvalidateLedger();

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-900">
      <StatusBanners />
      <TransactionForm
        type="transfer"
        submitLabel="Save transfer"
        onSubmit={async (input) => {
          await saveTransaction(db, { type: 'transfer', ...input });
          await setLastAccountId(db, input.account);
          await invalidate();
          router.back();
        }}
      />
    </View>
  );
}
