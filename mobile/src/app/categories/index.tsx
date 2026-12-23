import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { LoadingState, MessageState, OfflineBanner } from '@/components/screen-state';
import { listCategories, softDeleteCategory } from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import { useOffline } from '@/hooks/use-offline';
import { queryKeys } from '@/lib/query-keys';

export default function CategoriesScreen() {
  const db = useSQLiteContext();
  const offline = useOffline();
  const invalidate = useInvalidateLedger();
  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => listCategories(db),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => softDeleteCategory(db, id),
    onSuccess: invalidate,
  });

  if (categoriesQuery.isLoading) {
    return <LoadingState label="Loading categories" />;
  }
  if (categoriesQuery.isError) {
    return (
      <MessageState
        title="Could not load categories"
        message="Check the local database and try again."
        actionLabel="Retry"
        onAction={() => categoriesQuery.refetch()}
      />
    );
  }

  const categories = categoriesQuery.data ?? [];

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-900">
      <OfflineBanner visible={offline} />
      <ScrollView className="flex-1 px-4" contentContainerClassName="pb-8 pt-3">
        <Pressable
          onPress={() => router.push('/categories/form')}
          className="items-center rounded-full bg-peso py-3 dark:bg-peso-dark">
          <Text className="font-semibold text-white dark:text-ink-900">Add category</Text>
        </Pressable>

        {categories.length === 0 ? (
          <View className="mt-10 items-center">
            <Text className="text-lg font-semibold text-ink-900 dark:text-ink-50">
              No categories yet
            </Text>
            <Text className="mt-2 text-center text-ink-700 dark:text-ink-100">
              Add an expense or income category.
            </Text>
          </View>
        ) : null}

        {categories.map((category) => (
          <View key={category.id} className="mt-3 rounded-2xl bg-white px-4 py-4 dark:bg-ink-700">
            <Pressable onPress={() => router.push(`/categories/form?id=${category.id}`)}>
              <Text className="text-base font-medium text-ink-900 dark:text-ink-50">
                {category.name}
              </Text>
              <Text className="mt-1 text-sm text-ink-700 dark:text-ink-100">
                {category.type === 'income' ? 'Income' : 'Expense'}
              </Text>
            </Pressable>
            <Pressable onPress={() => deleteMutation.mutate(category.id)} className="mt-3">
              <Text className="text-sm text-red-700 dark:text-red-300">Delete category</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
