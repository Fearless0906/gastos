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
import { getCategory, saveCategory } from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import { CATEGORY_COLORS } from '@/lib/seed';
import type { CategoryType } from '@/lib/types';

const schema = z.object({
  name: z.string().trim().min(1, 'Name is required.'),
  icon: z.string().trim().min(1, 'Icon is required.'),
  color: z.string().trim().min(1, 'Color is required.'),
  type: z.enum(['expense', 'income']),
});

type FormValues = z.infer<typeof schema>;

export default function CategoryFormScreen() {
  const db = useSQLiteContext();
  const invalidate = useInvalidateLedger();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const categoryQuery = useQuery({
    queryKey: ['category', id],
    queryFn: () => (id ? getCategory(db, id) : Promise.resolve(null)),
    enabled: Boolean(id),
  });
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', icon: 'ellipse', color: CATEGORY_COLORS[0], type: 'expense' },
  });

  useEffect(() => {
    if (categoryQuery.data) {
      form.reset({
        name: categoryQuery.data.name,
        icon: categoryQuery.data.icon,
        color: categoryQuery.data.color,
        type: categoryQuery.data.type,
      });
    }
  }, [categoryQuery.data, form]);

  const selectedType = useWatch({ control: form.control, name: 'type' });
  const selectedColor = useWatch({ control: form.control, name: 'color' });

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      saveCategory(db, {
        id,
        name: values.name,
        icon: values.icon,
        color: values.color,
        type: values.type,
      }),
    onSuccess: async () => {
      await invalidate();
      router.back();
    },
  });

  if (id && categoryQuery.isLoading) {
    return <LoadingState label="Loading category" />;
  }
  if (id && (categoryQuery.isError || categoryQuery.data === null)) {
    return (
      <MessageState
        title="Category not found"
        message="This category is missing or could not be loaded."
        actionLabel="Back"
        onAction={() => router.back()}
      />
    );
  }

  return (
    <ScreenBackground>
      <NestedHeader title="Category" />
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
            { id: 'expense', label: 'Expense' },
            { id: 'income', label: 'Income' },
          ]}
          selectedId={selectedType}
          onSelect={(next) => form.setValue('type', next as CategoryType)}
        />

        <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">Icon</Text>
        <Controller
          control={form.control}
          name="icon"
          render={({ field: { onChange, value } }) => (
            <TextInput
              value={value}
              onChangeText={onChange}
              className="mt-2 rounded-2xl bg-white px-4 py-3 text-base text-ink-900 dark:bg-ink-700 dark:text-ink-50"
            />
          )}
        />

        <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">Color</Text>
        <ChoiceRow
          options={CATEGORY_COLORS.map((color) => ({ id: color, label: color, color }))}
          selectedId={selectedColor}
          onSelect={(color) => form.setValue('color', color)}
        />

        {mutation.error ? (
          <Text className="mt-3 text-sm text-red-700">{(mutation.error as Error).message}</Text>
        ) : null}

        <Pressable
          onPress={() => {
            void form.handleSubmit((values) => mutation.mutate(values))();
          }}
          className="mt-6 items-center rounded-full bg-black py-4">
          <Text className="font-semibold text-white">Save category</Text>
        </Pressable>
      </ScrollView>
    </ScreenBackground>
  );
}
