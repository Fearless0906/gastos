import { useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, type ReactNode } from 'react';

import { listCategories, listRecurringTransactions } from '@/db/repo';
import { queryKeys } from '@/lib/query-keys';
import { rescheduleBillReminders } from '@/lib/reminders';

export function RemindersProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const billsQuery = useQuery({
    queryKey: queryKeys.recurring,
    queryFn: () => listRecurringTransactions(db),
  });
  const categoriesQuery = useQuery({
    queryKey: queryKeys.categoriesAll,
    queryFn: () => listCategories(db, true),
  });

  useEffect(() => {
    if (!billsQuery.data || !categoriesQuery.data) {
      return;
    }
    void rescheduleBillReminders(billsQuery.data, categoriesQuery.data).catch(() => undefined);
  }, [billsQuery.data, categoriesQuery.data]);

  return children;
}
