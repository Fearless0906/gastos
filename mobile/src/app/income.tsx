import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { NestedHeader } from '@/components/app-header';
import { ScreenBackground } from '@/components/screen-background';
import { StatusBanners } from '@/components/status-banners';
import { TransactionForm } from '@/components/transaction-form';
import { saveTransaction, setLastAccountId } from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';

export default function AddIncomeScreen() {
  const db = useSQLiteContext();
  const invalidate = useInvalidateLedger();

  return (
    <ScreenBackground>
      <NestedHeader title="Add income" />
      <StatusBanners />
      <TransactionForm
        type="income"
        submitLabel="Save"
        onSubmit={async (input) => {
          await saveTransaction(db, { type: 'income', ...input });
          await setLastAccountId(db, input.account);
          await invalidate();
          router.back();
        }}
      />
    </ScreenBackground>
  );
}
