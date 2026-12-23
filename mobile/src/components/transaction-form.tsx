import { useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput } from 'react-native';

import { AmountKeypad } from '@/components/amount-keypad';
import { ChoiceRow } from '@/components/choice-row';
import { DateStepper } from '@/components/date-stepper';
import { LoadingState, MessageState } from '@/components/screen-state';
import { getLastAccountId, listAccounts, listCategories } from '@/db/repo';
import { manilaToday } from '@/lib/manila';
import { centavosToPesoInput, draftToCentavos } from '@/lib/money';
import { queryKeys } from '@/lib/query-keys';
import type { Transaction, TransactionType } from '@/lib/types';

type Props = {
  type: TransactionType;
  initial?: Transaction | null;
  submitLabel: string;
  onSubmit: (input: {
    amount: number;
    account: string;
    destination_account: string | null;
    category: string | null;
    date: string;
    note: string;
  }) => Promise<void>;
};

export function TransactionForm({ type, initial, submitLabel, onSubmit }: Props) {
  const db = useSQLiteContext();
  const accountsQuery = useQuery({
    queryKey: queryKeys.accounts,
    queryFn: () => listAccounts(db),
  });
  const allAccountsQuery = useQuery({
    queryKey: queryKeys.accountsAll,
    queryFn: () => listAccounts(db, true),
  });
  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => listCategories(db),
  });
  const lastAccountQuery = useQuery({
    queryKey: queryKeys.lastAccount,
    queryFn: () => getLastAccountId(db),
  });

  const [amountDraft, setAmountDraft] = useState(
    initial?.amount ? centavosToPesoInput(initial.amount) : '',
  );
  const centavos = draftToCentavos(amountDraft);
  const [accountId, setAccountId] = useState<string | null>(initial?.account ?? null);
  const [destinationId, setDestinationId] = useState<string | null>(
    initial?.destination_account ?? null,
  );
  const [categoryId, setCategoryId] = useState<string | null>(initial?.category ?? null);
  const [date, setDate] = useState(initial?.date ?? manilaToday());
  const [note, setNote] = useState(initial?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectableAccounts = useMemo(() => {
    const active = accountsQuery.data ?? [];
    if (!initial) {
      return active;
    }
    const extras = (allAccountsQuery.data ?? []).filter(
      (account) =>
        account.deleted_at &&
        (account.id === initial.account || account.id === initial.destination_account),
    );
    return [...active, ...extras];
  }, [accountsQuery.data, allAccountsQuery.data, initial]);

  const categories = useMemo(() => {
    const expected = type === 'income' ? 'income' : 'expense';
    return (categoriesQuery.data ?? []).filter((category) => category.type === expected);
  }, [categoriesQuery.data, type]);

  const rememberedAccount = selectableAccounts.find(
    (account) => account.id === lastAccountQuery.data,
  );
  const selectedAccountId = accountId ?? rememberedAccount?.id ?? selectableAccounts[0]?.id ?? null;

  if (
    accountsQuery.isLoading ||
    categoriesQuery.isLoading ||
    lastAccountQuery.isLoading ||
    allAccountsQuery.isLoading
  ) {
    return <LoadingState label="Loading form" />;
  }
  if (accountsQuery.isError || categoriesQuery.isError) {
    return (
      <MessageState
        title="Could not load the form"
        message="Check the local database and try again."
        actionLabel="Retry"
        onAction={() => {
          accountsQuery.refetch();
          categoriesQuery.refetch();
        }}
      />
    );
  }
  if (selectableAccounts.length === 0) {
    return (
      <MessageState
        title="Add an account first"
        message="Transactions need an account."
      />
    );
  }
  if (type !== 'transfer' && categories.length === 0) {
    return (
      <MessageState
        title={type === 'income' ? 'Add an income category first' : 'No expense categories'}
        message="Create a matching category before saving this transaction."
      />
    );
  }
  if (type === 'transfer' && selectableAccounts.length < 2) {
    return (
      <MessageState
        title="Two accounts needed"
        message="A transfer moves money from one account to another."
      />
    );
  }

  return (
    <ScrollView className="flex-1 px-4" contentContainerClassName="pb-8 pt-3">
      <AmountKeypad
        draft={amountDraft}
        onChange={(next) => {
          setAmountDraft(next);
          setError(null);
        }}
      />

      {type !== 'transfer' ? (
        <>
          <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">Category</Text>
          <ChoiceRow
            options={categories.map((category) => ({ id: category.id, label: category.name }))}
            selectedId={categoryId}
            onSelect={(id) => {
              setCategoryId(id);
              setError(null);
            }}
          />
        </>
      ) : null}

      <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">
        {type === 'transfer' ? 'From' : 'Account'}
      </Text>
      <ChoiceRow
        options={selectableAccounts.map((account) => ({ id: account.id, label: account.name }))}
        selectedId={selectedAccountId}
        onSelect={setAccountId}
      />

      {type === 'transfer' ? (
        <>
          <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">To</Text>
          <ChoiceRow
            options={selectableAccounts.map((account) => ({ id: account.id, label: account.name }))}
            selectedId={destinationId}
            onSelect={setDestinationId}
          />
        </>
      ) : null}

      <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">Date</Text>
      <DateStepper value={date} onChange={setDate} />

      <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">Note</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="Optional"
        placeholderTextColor="#5C6570"
        className="mt-2 rounded-2xl bg-white px-4 py-3 text-base text-ink-900 dark:bg-ink-700 dark:text-ink-50"
      />

      {error && !(error === 'Choose a category.' && categoryId) ? (
        <Text className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</Text>
      ) : null}

      <Pressable
        disabled={saving}
        onPress={async () => {
          try {
            setSaving(true);
            setError(null);
            if (!selectedAccountId) {
              throw new Error('Choose an account.');
            }
            await onSubmit({
              amount: centavos,
              account: selectedAccountId,
              destination_account: type === 'transfer' ? destinationId : null,
              category: type === 'transfer' ? null : categoryId,
              date,
              note,
            });
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not save.');
          } finally {
            setSaving(false);
          }
        }}
        className="mt-5 items-center rounded-full bg-peso py-4 dark:bg-peso-dark">
        <Text className="font-semibold text-white dark:text-ink-900">
          {saving ? 'Saving…' : submitLabel}
        </Text>
      </Pressable>
    </ScrollView>
  );
}
