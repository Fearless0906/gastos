import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import type { ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, Switch, Text, View } from 'react-native';

import { NestedHeader } from '@/components/app-header';
import { Icon } from '@/components/icon';
import { LoadingState, MessageState } from '@/components/screen-state';
import { ScreenBackground } from '@/components/screen-background';
import { StatusBanners } from '@/components/status-banners';
import { listAccounts, listCategories } from '@/db/repo';
import { queryKeys } from '@/lib/query-keys';
import { useSession } from '@/auth/session-provider';
import { useAppLock } from '@/lock/lock-provider';
import { useSyncStatus } from '@/sync/sync-provider';
import { useThemePreference } from '@/theme/theme-provider';
import { useGastos } from '@/theme/use-gastos';

function SettingsRow({
  icon,
  iconBg,
  title,
  subtitle,
  onPress,
  trailing,
}: {
  icon: Parameters<typeof Icon>[0]['name'];
  iconBg: string;
  title: string;
  subtitle: string;
  onPress?: () => void;
  trailing?: ReactNode;
}) {
  const { colors } = useGastos();
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
      }}>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: iconBg,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name={icon} color={colors.ink} size={18} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.ink, fontWeight: '700' }}>{title}</Text>
        <Text style={{ color: colors.muted, marginTop: 2, fontSize: 13 }}>{subtitle}</Text>
      </View>
      {trailing ?? <Icon name="chevron" color={colors.muted} size={16} />}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const { resolved, setPreference } = useThemePreference();
  const { user, signOut } = useSession();
  const lock = useAppLock();
  const sync = useSyncStatus();
  const { colors } = useGastos();
  const accountsQuery = useQuery({
    queryKey: queryKeys.accounts,
    queryFn: () => listAccounts(db),
  });
  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories,
    queryFn: () => listCategories(db),
  });

  if (accountsQuery.isLoading || categoriesQuery.isLoading) {
    return <LoadingState label="Loading settings" />;
  }
  if (accountsQuery.isError || categoriesQuery.isError) {
    return (
      <MessageState
        title="Could not load settings"
        message="Check the local database and try again."
        actionLabel="Retry"
        onAction={() => {
          accountsQuery.refetch();
          categoriesQuery.refetch();
        }}
      />
    );
  }

  const accounts = accountsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];

  return (
    <ScreenBackground>
      <NestedHeader title="Settings" />
      <StatusBanners />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, paddingTop: 8 }}
        refreshControl={
          <RefreshControl refreshing={sync.syncing} onRefresh={() => sync.syncNow()} />
        }>
        <Text style={{ color: colors.muted, marginBottom: 8 }}>Accounts & data</Text>
        <View style={{ backgroundColor: colors.card, borderRadius: 24, overflow: 'hidden' }}>
          <SettingsRow
            icon="bank"
            iconBg={colors.infoSoft}
            title="Accounts"
            subtitle={
              accounts.length === 0 ? 'No accounts yet' : accounts.map((row) => row.name).join(', ')
            }
            onPress={() => router.push('/accounts')}
          />
          <View style={{ height: 1, backgroundColor: colors.line, marginLeft: 66 }} />
          <SettingsRow
            icon="other"
            iconBg={colors.goldSoft}
            title="Categories"
            subtitle={`${categories.length} active categories`}
            onPress={() => router.push('/categories')}
          />
          <View style={{ height: 1, backgroundColor: colors.line, marginLeft: 66 }} />
          <SettingsRow
            icon="download"
            iconBg={colors.infoSoft}
            title="CSV export"
            subtitle="Download all transactions"
            onPress={() => router.push('/export')}
            trailing={
              <View
                style={{
                  backgroundColor: colors.black,
                  borderRadius: 999,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                }}>
                <Text style={{ color: colors.card, fontWeight: '700', fontSize: 12 }}>Export</Text>
              </View>
            }
          />
        </View>

        <Text style={{ color: colors.muted, marginTop: 20, marginBottom: 8 }}>
          Security & appearance
        </Text>
        <View style={{ backgroundColor: colors.card, borderRadius: 24, overflow: 'hidden' }}>
          <SettingsRow
            icon="fingerprint"
            iconBg={colors.infoSoft}
            title="Biometric lock"
            subtitle="Unlock with Face ID or fingerprint"
            onPress={() => router.push('/lock')}
            trailing={
              lock.settings.biometrics ? (
                <Icon name="check" color={colors.ink} size={20} />
              ) : (
                <Icon name="chevron" color={colors.muted} size={16} />
              )
            }
          />
          <View style={{ height: 1, backgroundColor: colors.line, marginLeft: 66 }} />
          <SettingsRow
            icon="pin"
            iconBg={colors.infoSoft}
            title="PIN lock"
            subtitle="Fallback when biometrics unavailable"
            onPress={() => router.push('/lock')}
            trailing={
              lock.settings.enabled ? (
                <Icon name="check" color={colors.ink} size={20} />
              ) : (
                <Icon name="chevron" color={colors.muted} size={16} />
              )
            }
          />
          <View style={{ height: 1, backgroundColor: colors.line, marginLeft: 66 }} />
          <SettingsRow
            icon="moon"
            iconBg={colors.goldSoft}
            title="Dark mode"
            subtitle="Switch between light and dark theme"
            trailing={
              <Switch
                value={resolved === 'dark'}
                onValueChange={(value) => setPreference(value ? 'dark' : 'light')}
              />
            }
          />
        </View>

        {!user ? (
          <View style={{ marginTop: 16, gap: 10 }}>
            <Pressable
              onPress={() => router.push('/login')}
              style={{
                backgroundColor: colors.black,
                borderRadius: 999,
                paddingVertical: 14,
                alignItems: 'center',
              }}>
              <Text style={{ color: colors.card, fontWeight: '700' }}>Log in</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/register')}
              style={{
                backgroundColor: colors.card,
                borderRadius: 999,
                paddingVertical: 14,
                alignItems: 'center',
              }}>
              <Text style={{ color: colors.ink, fontWeight: '700' }}>Create account</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            onPress={async () => {
              await signOut();
            }}
            style={{
              marginTop: 20,
              backgroundColor: colors.dangerSoft,
              borderRadius: 999,
              paddingVertical: 14,
              alignItems: 'center',
              flexDirection: 'row',
              justifyContent: 'center',
              gap: 8,
            }}>
            <Icon name="logout" color={colors.danger} size={16} />
            <Text style={{ color: colors.danger, fontWeight: '700' }}>Log out</Text>
          </Pressable>
        )}
      </ScrollView>
    </ScreenBackground>
  );
}
