import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { AmountKeypad } from '@/components/amount-keypad';
import { ChoiceRow } from '@/components/choice-row';
import { DateStepper } from '@/components/date-stepper';
import { LoadingState, MessageState, OfflineBanner } from '@/components/screen-state';
import {
  getLastAccountId,
  listAccounts,
  listCategories,
  saveTransaction,
  setLastAccountId,
} from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import { useOffline } from '@/hooks/use-offline';
import { manilaToday } from '@/lib/manila';
import { draftToCentavos } from '@/lib/money';
import { queryKeys } from '@/lib/query-keys';

export default function AddExpenseScreen() {
  const db = useSQLiteContext();
  const offline = useOffline();
  const invalidate = useInvalidateLedger();
  const accountsQuery = useQuery({
    queryKey: queryKeys.accounts,
    queryFn: () => listAccounts(db),
  });
  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => listCategories(db),
  });
  const lastAccountQuery = useQuery({
    queryKey: queryKeys.lastAccount,
    queryFn: () => getLastAccountId(db),
  });

  const expenseCategories = useMemo(
    () => (categoriesQuery.data ?? []).filter((category) => category.type === 'expense'),
    [categoriesQuery.data],
  );

  const [amountDraft, setAmountDraft] = useState('');
  const centavos = draftToCentavos(amountDraft);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [date, setDate] = useState(manilaToday());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const accounts = accountsQuery.data ?? [];
  const rememberedAccount = accounts.find((account) => account.id === lastAccountQuery.data);
  const selectedAccountId = accountId ?? rememberedAccount?.id ?? accounts[0]?.id ?? null;

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!categoryId) {
        throw new Error('Choose a category.');
      }
      if (!selectedAccountId) {
        throw new Error('Choose an account.');
      }
      if (centavos <= 0) {
        throw new Error('Enter an amount.');
      }
      await saveTransaction(db, {
        type: 'expense',
        amount: centavos,
        account: selectedAccountId,
        destination_account: null,
        category: categoryId,
        date,
        note,
      });
      await setLastAccountId(db, selectedAccountId);
    },
    onSuccess: async () => {
      setAmountDraft('');
      setNote('');
      setDate(manilaToday());
      setError(null);
      setSaved(true);
      await invalidate();
    },
    onError: (err: Error) => {
      setSaved(false);
      setError(err.message);
    },
  });

  if (accountsQuery.isLoading || categoriesQuery.isLoading || lastAccountQuery.isLoading) {
    return <LoadingState label="Loading add expense" />;
  }
  if (accountsQuery.isError || categoriesQuery.isError || lastAccountQuery.isError) {
    return (
      <MessageState
        title="Could not load add expense"
        message="Check the local database and try again."
        actionLabel="Retry"
        onAction={() => {
          accountsQuery.refetch();
          categoriesQuery.refetch();
          lastAccountQuery.refetch();
        }}
      />
    );
  }
  if ((accountsQuery.data ?? []).length === 0) {
    return (
      <View className="flex-1 bg-ink-50 dark:bg-ink-900">
        <OfflineBanner visible={offline} />
        <MessageState
          title="Add an account first"
          message="Expenses need an account. Create cash, bank, e-wallet, or a credit card."
          actionLabel="Manage accounts"
          onAction={() => router.push('/accounts')}
        />
      </View>
    );
  }
  if (expenseCategories.length === 0) {
    return (
      <View className="flex-1 bg-ink-50 dark:bg-ink-900">
        <OfflineBanner visible={offline} />
        <MessageState
          title="No expense categories"
          message="Create an expense category before adding an expense."
          actionLabel="Manage categories"
          onAction={() => router.push('/categories')}
        />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-900">
      <OfflineBanner visible={offline} />
      <ScrollView className="flex-1 px-4" contentContainerClassName="pb-8 pt-3">
        <AmountKeypad
          draft={amountDraft}
          onChange={(next) => {
            setAmountDraft(next);
            setError(null);
            setSaved(false);
          }}
        />

        <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">Category</Text>
        <ChoiceRow
          options={expenseCategories.map((category) => ({
            id: category.id,
            label: category.name,
            color: category.color,
          }))}
          selectedId={categoryId}
          onSelect={(id) => {
            setCategoryId(id);
            setError(null);
          }}
        />

        <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">Account</Text>
        <ChoiceRow
          options={(accountsQuery.data ?? []).map((account) => ({
            id: account.id,
            label: account.name,
          }))}
          selectedId={selectedAccountId}
          onSelect={setAccountId}
        />

        <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">Date</Text>
        <DateStepper value={date} onChange={setDate} />

        <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">Note</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Optional"
          placeholderTextColor="#5C6570"
          className="mt-2 rounded-2xl bg-white px-4 py-3 text-base text-ink-900 dark:bg-ink-900 dark:text-ink-50"
        />

        {error && !(error === 'Choose a category.' && categoryId) ? (
          <Text className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</Text>
        ) : null}
        {saved ? (
          <Text className="mt-3 text-sm text-peso dark:text-peso-dark">Expense saved.</Text>
        ) : null}

        <Pressable
          onPress={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          className="mt-5 items-center rounded-full bg-peso py-4 dark:bg-peso-dark">
          <Text className="text-base font-semibold text-white dark:text-ink-900">
            {saveMutation.isPending ? 'Saving…' : 'Save expense'}
          </Text>
        </Pressable>

        <Link href="/transactions" className="mt-4 text-center text-sm text-ink-700 dark:text-ink-100">
          View transactions
        </Link>
      </ScrollView>
    </View>
  );
}
