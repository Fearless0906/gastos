import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, ScrollView, Text, TextInput } from 'react-native';
import { z } from 'zod';

import { NestedHeader } from '@/components/app-header';
import { ChoiceRow } from '@/components/choice-row';
import { DateStepper } from '@/components/date-stepper';
import { LoadingState, MessageState } from '@/components/screen-state';
import { ScreenBackground } from '@/components/screen-background';
import { StatusBanners } from '@/components/status-banners';
import { getRecurringTransaction, listAccounts, listCategories, saveRecurringTransaction } from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import { manilaToday } from '@/lib/manila';
import { centavosToPesoInput, parsePesoInputToCentavos } from '@/lib/money';
import type { RecurringFrequency } from '@/lib/types';

const schema = z.object({
  amount: z.string().min(1, 'Enter an amount.'),
  account: z.string().min(1, 'Choose an account.'),
  category: z.string().min(1, 'Choose a category.'),
  frequency: z.enum(['weekly', 'monthly', 'yearly']),
  nextDueDate: z.string(),
  active: z.enum(['yes', 'no']),
});

type FormValues = z.infer<typeof schema>;

export default function BillFormScreen() {
  const db = useSQLiteContext();
  const invalidate = useInvalidateLedger();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const billQuery = useQuery({
    queryKey: ['bill', id],
    queryFn: () => (id ? getRecurringTransaction(db, id) : Promise.resolve(null)),
    enabled: Boolean(id),
  });
  const accountsQuery = useQuery({
    queryKey: ['accounts'],
    queryFn: () => listAccounts(db),
  });
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => listCategories(db),
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      amount: '',
      account: '',
      category: '',
      frequency: 'monthly',
      nextDueDate: manilaToday(),
      active: 'yes',
    },
  });

  useEffect(() => {
    if (billQuery.data) {
      form.reset({
        amount: centavosToPesoInput(billQuery.data.amount),
        account: billQuery.data.account,
        category: billQuery.data.category,
        frequency: billQuery.data.frequency,
        nextDueDate: billQuery.data.next_due_date,
        active: billQuery.data.active === 1 ? 'yes' : 'no',
      });
    }
  }, [billQuery.data, form]);

  const frequency = useWatch({ control: form.control, name: 'frequency' });
  const account = useWatch({ control: form.control, name: 'account' });
  const category = useWatch({ control: form.control, name: 'category' });
  const nextDueDate = useWatch({ control: form.control, name: 'nextDueDate' });
  const active = useWatch({ control: form.control, name: 'active' });

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      await saveRecurringTransaction(db, {
        id,
        amount: parsePesoInputToCentavos(values.amount),
        account: values.account,
        category: values.category,
        frequency: values.frequency,
        next_due_date: values.nextDueDate,
        active: values.active === 'yes',
      });
    },
    onSuccess: async () => {
      await invalidate();
      router.back();
    },
  });

  if ((id && billQuery.isLoading) || accountsQuery.isLoading || categoriesQuery.isLoading) {
    return <LoadingState label="Loading bill" />;
  }
  if (id && (billQuery.isError || billQuery.data === null)) {
    return (
      <MessageState
        title="Bill not found"
        message="This bill is missing or could not be loaded."
        actionLabel="Back"
        onAction={() => router.back()}
      />
    );
  }

  const accounts = accountsQuery.data ?? [];
  const categories = (categoriesQuery.data ?? []).filter((row) => row.type === 'expense');

  return (
    <ScreenBackground>
      <NestedHeader title="Bill" />
      <StatusBanners />
      <ScrollView className="flex-1 px-4" contentContainerClassName="pb-8 pt-3">
        <Text className="text-sm font-medium text-ink-700 dark:text-ink-100">Amount</Text>
        <Controller
          control={form.control}
          name="amount"
          render={({ field: { onChange, value } }) => (
            <TextInput
              value={value}
              onChangeText={onChange}
              keyboardType="decimal-pad"
              className="mt-2 rounded-2xl bg-white px-4 py-3 text-base text-ink-900 dark:bg-ink-700 dark:text-ink-50"
            />
          )}
        />
        {form.formState.errors.amount ? (
          <Text className="mt-1 text-sm text-red-700">{form.formState.errors.amount.message}</Text>
        ) : null}

        <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">Account</Text>
        {accounts.length === 0 ? (
          <Text className="mt-2 text-sm text-ink-700 dark:text-ink-100">
            Create an account in Settings first.
          </Text>
        ) : (
          <ChoiceRow
            options={accounts.map((row) => ({ id: row.id, label: row.name }))}
            selectedId={account || null}
            onSelect={(next) => form.setValue('account', next)}
          />
        )}

        <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">Category</Text>
        <ChoiceRow
          options={categories.map((row) => ({ id: row.id, label: row.name, color: row.color }))}
          selectedId={category || null}
          onSelect={(next) => form.setValue('category', next)}
        />

        <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">Frequency</Text>
        <ChoiceRow
          options={[
            { id: 'weekly', label: 'Weekly' },
            { id: 'monthly', label: 'Monthly' },
            { id: 'yearly', label: 'Yearly' },
          ]}
          selectedId={frequency}
          onSelect={(next) => form.setValue('frequency', next as RecurringFrequency)}
        />

        <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">Next due date</Text>
        <DateStepper
          value={nextDueDate}
          onChange={(value) => form.setValue('nextDueDate', value)}
        />

        <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">Status</Text>
        <ChoiceRow
          options={[
            { id: 'yes', label: 'Active' },
            { id: 'no', label: 'Inactive' },
          ]}
          selectedId={active}
          onSelect={(next) => form.setValue('active', next as 'yes' | 'no')}
        />

        {mutation.error ? (
          <Text className="mt-3 text-sm text-red-700">{(mutation.error as Error).message}</Text>
        ) : null}

        <Pressable
          onPress={() => {
            void form.handleSubmit((values) => mutation.mutate(values))();
          }}
          className="mt-6 items-center rounded-full bg-black py-4">
          <Text className="font-semibold text-white">Save bill</Text>
        </Pressable>
      </ScrollView>
    </ScreenBackground>
  );
}
