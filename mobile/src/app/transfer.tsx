import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { View } from 'react-native';

import { OfflineBanner } from '@/components/screen-state';
import { TransactionForm } from '@/components/transaction-form';
import { saveTransaction, setLastAccountId } from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import { useOffline } from '@/hooks/use-offline';

export default function AddTransferScreen() {
  const db = useSQLiteContext();
  const offline = useOffline();
  const invalidate = useInvalidateLedger();

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-900">
      <OfflineBanner visible={offline} />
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
