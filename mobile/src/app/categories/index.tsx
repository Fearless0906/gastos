import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { NestedHeader } from '@/components/app-header';
import { CategoryBadge } from '@/components/category-badge';
import { LoadingState, MessageState } from '@/components/screen-state';
import { ScreenBackground } from '@/components/screen-background';
import { StatusBanners } from '@/components/status-banners';
import { listCategories, softDeleteCategory } from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import { queryKeys } from '@/lib/query-keys';
import { useGastos } from '@/theme/use-gastos';

export default function CategoriesScreen() {
  const db = useSQLiteContext();
  const invalidate = useInvalidateLedger();
  const { colors } = useGastos();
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
    <ScreenBackground>
      <NestedHeader title="Categories" />
      <StatusBanners />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, paddingTop: 8 }}>
        <Pressable
          onPress={() => router.push('/categories/form')}
          style={{
            backgroundColor: colors.black,
            borderRadius: 999,
            paddingVertical: 14,
            alignItems: 'center',
          }}>
          <Text style={{ color: colors.card, fontWeight: '700' }}>Add category</Text>
        </Pressable>

        {categories.length === 0 ? (
          <View style={{ marginTop: 40, alignItems: 'center' }}>
            <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700' }}>
              No categories yet
            </Text>
            <Text style={{ color: colors.muted, marginTop: 8, textAlign: 'center' }}>
              Add an expense or income category.
            </Text>
          </View>
        ) : null}

        {categories.map((category) => (
          <View
            key={category.id}
            style={{
              marginTop: 12,
              backgroundColor: colors.card,
              borderRadius: 24,
              padding: 16,
            }}>
            <Pressable
              onPress={() => router.push(`/categories/form?id=${category.id}`)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <CategoryBadge name={category.name} icon={category.icon} />
              <View>
                <Text style={{ color: colors.ink, fontWeight: '700' }}>{category.name}</Text>
                <Text style={{ color: colors.muted, marginTop: 2 }}>
                  {category.type === 'income' ? 'Income' : 'Expense'}
                </Text>
              </View>
            </Pressable>
            <Pressable onPress={() => deleteMutation.mutate(category.id)} style={{ marginTop: 12 }}>
              <Text style={{ color: colors.danger }}>Delete category</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </ScreenBackground>
  );
}
