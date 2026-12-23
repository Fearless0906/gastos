import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { NestedHeader } from '@/components/app-header';
import { ScreenBackground } from '@/components/screen-background';
import { StatusBanners } from '@/components/status-banners';
import { TransactionForm } from '@/components/transaction-form';
import { saveTransaction, setLastAccountId } from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';

export default function AddTransferScreen() {
  const db = useSQLiteContext();
  const invalidate = useInvalidateLedger();

  return (
    <ScreenBackground>
      <NestedHeader title="Add transfer" />
      <StatusBanners />
      <TransactionForm
        type="transfer"
        submitLabel="Save"
        onSubmit={async (input) => {
          await saveTransaction(db, { type: 'transfer', ...input });
          await setLastAccountId(db, input.account);
          await invalidate();
          router.back();
        }}
      />
    </ScreenBackground>
  );
}
