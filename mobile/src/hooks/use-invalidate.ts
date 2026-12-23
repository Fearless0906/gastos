import { useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/lib/query-keys';

export function useInvalidateLedger() {
  const client = useQueryClient();
  return async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: queryKeys.accounts }),
      client.invalidateQueries({ queryKey: queryKeys.accountsAll }),
      client.invalidateQueries({ queryKey: queryKeys.categories }),
      client.invalidateQueries({ queryKey: queryKeys.categoriesAll }),
      client.invalidateQueries({ queryKey: queryKeys.transactions }),
      client.invalidateQueries({ queryKey: queryKeys.transactionsAll }),
      client.invalidateQueries({ queryKey: queryKeys.budgets }),
      client.invalidateQueries({ queryKey: queryKeys.budgetsAll }),
      client.invalidateQueries({ queryKey: queryKeys.lastAccount }),
      client.invalidateQueries({ queryKey: queryKeys.syncStatus }),
      client.invalidateQueries({ queryKey: queryKeys.recurring }),
      client.invalidateQueries({ queryKey: queryKeys.recurringAll }),
      client.invalidateQueries({ queryKey: queryKeys.appLock }),
    ]);
  };
}
