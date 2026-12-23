import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';

import { NestedHeader } from '@/components/app-header';
import { AmountKeypad } from '@/components/amount-keypad';
import { ChoiceRow } from '@/components/choice-row';
import { Icon } from '@/components/icon';
import { ScalePress } from '@/components/motion';
import { LoadingState, MessageState } from '@/components/screen-state';
import { ScreenBackground } from '@/components/screen-background';
import { StatusBanners } from '@/components/status-banners';
import {
  getLastAccountId,
  listAccounts,
  listAllBudgets,
  listCategories,
  listTransactions,
  saveTransaction,
  setLastAccountId,
} from '@/db/repo';
import { useInvalidateLedger } from '@/hooks/use-invalidate';
import { calculateSafeToSpend } from '@/lib/budgets';
import { formatNumericDate, manilaToday } from '@/lib/manila';
import { draftToCentavos, formatPhp } from '@/lib/money';
import { queryKeys } from '@/lib/query-keys';
import { useGastos } from '@/theme/use-gastos';

const QUICK_AMOUNTS = ['50', '100', '250', '500'];

export default function AddExpenseScreen() {
  const db = useSQLiteContext();
  const invalidate = useInvalidateLedger();
  const { colors } = useGastos();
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
  const budgetsQuery = useQuery({
    queryKey: queryKeys.budgetsAll,
    queryFn: () => listAllBudgets(db),
  });
  const transactionsQuery = useQuery({
    queryKey: queryKeys.transactions,
    queryFn: () => listTransactions(db),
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
  const [accountOpen, setAccountOpen] = useState(false);

  const accounts = accountsQuery.data ?? [];
  const rememberedAccount = accounts.find((account) => account.id === lastAccountQuery.data);
  const selectedAccountId = accountId ?? rememberedAccount?.id ?? accounts[0]?.id ?? null;
  const selectedAccount = accounts.find((account) => account.id === selectedAccountId);
  const figures = calculateSafeToSpend(
    transactionsQuery.data ?? [],
    budgetsQuery.data ?? [],
    manilaToday(),
  );
  const budgetCaption =
    figures.kind === 'no-budget'
      ? 'Set a budget to track what is left'
      : `Budget left ${formatPhp(figures.budgetLeft < 0 ? 0 : figures.budgetLeft)}`;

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
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/');
      }
    },
    onError: (err: Error) => {
      setSaved(false);
      setError(err.message);
    },
  });

  if (
    accountsQuery.isLoading ||
    categoriesQuery.isLoading ||
    lastAccountQuery.isLoading ||
    budgetsQuery.isLoading ||
    transactionsQuery.isLoading
  ) {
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
      <ScreenBackground>
        <NestedHeader title="Add expense" />
        <StatusBanners />
        <MessageState
          title="Add an account first"
          message="Expenses need an account. Create cash, bank, e-wallet, or a credit card."
          actionLabel="Manage accounts"
          onAction={() => router.push('/accounts')}
        />
      </ScreenBackground>
    );
  }
  if (expenseCategories.length === 0) {
    return (
      <ScreenBackground>
        <NestedHeader title="Add expense" />
        <StatusBanners />
        <MessageState
          title="No expense categories"
          message="Create an expense category before adding an expense."
          actionLabel="Manage categories"
          onAction={() => router.push('/categories')}
        />
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground>
      <NestedHeader title="Add expense" />
      <StatusBanners />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20, paddingTop: 8 }}>
        <AmountKeypad
          draft={amountDraft}
          onChange={(next) => {
            setAmountDraft(next);
            setError(null);
            setSaved(false);
          }}
          caption={budgetCaption}
          showKeys={false}
        />

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          {QUICK_AMOUNTS.map((amount) => {
            const selected = amountDraft === amount;
            return (
              <ScalePress
                key={amount}
                onPress={() => {
                  setAmountDraft(amount);
                  setError(null);
                  setSaved(false);
                }}
                style={{
                  flex: 1,
                  backgroundColor: selected ? colors.cream : colors.card,
                  borderRadius: 999,
                  paddingVertical: 10,
                  alignItems: 'center',
                }}>
                <Text style={{ color: colors.ink, fontWeight: selected ? '700' : '500' }}>
                  ₱{amount}
                </Text>
              </ScalePress>
            );
          })}
        </View>

        <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 6 }}>
              Account (last used)
            </Text>
            <ScalePress
              onPress={() => setAccountOpen((open) => !open)}
              style={{
                backgroundColor: colors.card,
                borderRadius: 18,
                paddingHorizontal: 14,
                paddingVertical: 12,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}>
              <Text style={{ color: colors.ink, fontWeight: '600' }}>
                {selectedAccount?.name ?? 'Account'}
              </Text>
              <Text style={{ color: colors.muted }}>▾</Text>
            </ScalePress>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 6 }}>Date</Text>
            <View
              style={{
                backgroundColor: colors.card,
                borderRadius: 18,
                paddingHorizontal: 14,
                paddingVertical: 12,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}>
              <Text style={{ color: colors.ink, fontWeight: '600' }}>{formatNumericDate(date)}</Text>
              <Icon name="calendar" color={colors.muted} size={16} />
            </View>
          </View>
        </View>
        {accountOpen ? (
          <View style={{ marginTop: 8 }}>
            <ChoiceRow
              options={accounts.map((account) => ({ id: account.id, label: account.name }))}
              selectedId={selectedAccountId}
              onSelect={(id) => {
                setAccountId(id);
                setAccountOpen(false);
              }}
            />
          </View>
        ) : null}

        <View
          style={{
            marginTop: 12,
            backgroundColor: colors.card,
            borderRadius: 18,
            paddingHorizontal: 14,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          }}>
          <Icon name="note" color={colors.muted} size={16} />
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Add a note (optional)"
            placeholderTextColor={colors.muted}
            style={{ flex: 1, paddingVertical: 12, color: colors.ink, fontSize: 15 }}
          />
        </View>

        <Text style={{ color: colors.muted, fontSize: 13, marginTop: 12 }}>Category</Text>
        <ChoiceRow
          wrap
          options={expenseCategories.map((category) => ({
            id: category.id,
            label: category.name,
            color: category.color,
            icon: category.icon,
          }))}
          selectedId={categoryId}
          onSelect={(id) => {
            setCategoryId(id);
            setError(null);
          }}
        />

        {error && !(error === 'Choose a category.' && categoryId) ? (
          <Text style={{ marginTop: 12, color: colors.danger }}>{error}</Text>
        ) : null}
        {saved ? (
          <Text style={{ marginTop: 12, color: colors.success }}>Expense saved.</Text>
        ) : null}

      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
        <AmountKeypad
          draft={amountDraft}
          onChange={(next) => {
            setAmountDraft(next);
            setError(null);
            setSaved(false);
          }}
          showDisplay={false}
        />
      </View>
      <View style={{ paddingHorizontal: 20, paddingBottom: 16, paddingTop: 8 }}>
        <ScalePress
          onPress={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          style={{
            backgroundColor: colors.black,
            borderRadius: 999,
            paddingVertical: 16,
            alignItems: 'center',
          }}>
          <Text style={{ color: colors.card, fontWeight: '700', fontSize: 16 }}>
            {saveMutation.isPending ? 'Saving…' : `Save ${formatPhp(centavos)}`}
          </Text>
        </ScalePress>
      </View>
    </ScreenBackground>
  );
}
