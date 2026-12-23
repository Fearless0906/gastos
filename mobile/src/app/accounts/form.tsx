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
import { LoadingState, MessageState } from '@/components/screen-state';
import { ScreenBackground } from '@/components/screen-background';
import { StatusBanners } from '@/components/status-banners';
import { getAccount, saveAccount } from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import {
  centavosToPesoInput,
  parseNonNegativePesosToCentavos,
  parseOpeningPesosToCentavos,
} from '@/lib/money';
import type { AccountType } from '@/lib/types';

const schema = z.object({
  name: z.string().trim().min(1, 'Name is required.'),
  type: z.enum(['cash', 'bank', 'e-wallet', 'credit_card']),
  opening: z.string(),
  creditLimit: z.string(),
});

type FormValues = z.infer<typeof schema>;

export default function AccountFormScreen() {
  const db = useSQLiteContext();
  const invalidate = useInvalidateLedger();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const accountQuery = useQuery({
    queryKey: ['account', id],
    queryFn: () => (id ? getAccount(db, id) : Promise.resolve(null)),
    enabled: Boolean(id),
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', type: 'cash', opening: '0.00', creditLimit: '' },
  });

  useEffect(() => {
    if (accountQuery.data) {
      form.reset({
        name: accountQuery.data.name,
        type: accountQuery.data.type,
        opening: centavosToPesoInput(accountQuery.data.opening_balance),
        creditLimit:
          accountQuery.data.credit_limit === null
            ? ''
            : centavosToPesoInput(accountQuery.data.credit_limit),
      });
    }
  }, [accountQuery.data, form]);

  const type = useWatch({ control: form.control, name: 'type' });

  const mutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const opening = parseOpeningPesosToCentavos(values.opening);
      const credit =
        values.type === 'credit_card' ? parseNonNegativePesosToCentavos(values.creditLimit) : null;
      await saveAccount(db, {
        id,
        name: values.name,
        type: values.type,
        opening_balance: opening,
        credit_limit: credit,
      });
    },
    onSuccess: async () => {
      await invalidate();
      router.back();
    },
  });

  if (id && accountQuery.isLoading) {
    return <LoadingState label="Loading account" />;
  }
  if (id && (accountQuery.isError || accountQuery.data === null)) {
    return (
      <MessageState
        title="Account not found"
        message="This account is missing or could not be loaded."
        actionLabel="Back"
        onAction={() => router.back()}
      />
    );
  }

  return (
    <ScreenBackground>
      <NestedHeader title="Account" />
      <StatusBanners />
      <ScrollView className="flex-1 px-4" contentContainerClassName="pb-8 pt-3">
        <Text className="text-sm font-medium text-ink-700 dark:text-ink-100">Name</Text>
        <Controller
          control={form.control}
          name="name"
          render={({ field: { onChange, value } }) => (
            <TextInput
              value={value}
              onChangeText={onChange}
              className="mt-2 rounded-2xl bg-white px-4 py-3 text-base text-ink-900 dark:bg-ink-700 dark:text-ink-50"
            />
          )}
        />
        {form.formState.errors.name ? (
          <Text className="mt-1 text-sm text-red-700">{form.formState.errors.name.message}</Text>
        ) : null}

        <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">Type</Text>
        <ChoiceRow
          options={[
            { id: 'cash', label: 'Cash' },
            { id: 'bank', label: 'Bank' },
            { id: 'e-wallet', label: 'E-wallet' },
            { id: 'credit_card', label: 'Credit card' },
          ]}
          selectedId={type}
          onSelect={(next) => form.setValue('type', next as AccountType)}
        />

        <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">
          {type === 'credit_card' ? 'Amount already owed' : 'Opening balance'}
        </Text>
        <Controller
          control={form.control}
          name="opening"
          render={({ field: { onChange, value } }) => (
            <TextInput
              value={value}
              onChangeText={onChange}
              keyboardType="decimal-pad"
              className="mt-2 rounded-2xl bg-white px-4 py-3 text-base text-ink-900 dark:bg-ink-700 dark:text-ink-50"
            />
          )}
        />

        {type === 'credit_card' ? (
          <>
            <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">
              Credit limit
            </Text>
            <Controller
              control={form.control}
              name="creditLimit"
              render={({ field: { onChange, value } }) => (
                <TextInput
                  value={value}
                  onChangeText={onChange}
                  keyboardType="decimal-pad"
                  className="mt-2 rounded-2xl bg-white px-4 py-3 text-base text-ink-900 dark:bg-ink-700 dark:text-ink-50"
                />
              )}
            />
          </>
        ) : null}

        {mutation.error ? (
          <Text className="mt-3 text-sm text-red-700">{(mutation.error as Error).message}</Text>
        ) : null}

        <Pressable
          onPress={() => {
            void form.handleSubmit((values) => mutation.mutate(values))();
          }}
          className="mt-6 items-center rounded-full bg-black py-4">
          <Text className="font-semibold text-white">Save account</Text>
        </Pressable>
      </ScrollView>
    </ScreenBackground>
  );
}
