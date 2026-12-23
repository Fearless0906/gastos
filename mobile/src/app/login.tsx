import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { NestedHeader } from '@/components/app-header';
import { ScreenBackground } from '@/components/screen-background';
import { useSession } from '@/auth/session-provider';
import { useSyncStatus } from '@/sync/sync-provider';
import { useGastos } from '@/theme/use-gastos';

export default function LoginScreen() {
  const { signIn } = useSession();
  const sync = useSyncStatus();
  const { colors } = useGastos();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <ScreenBackground>
      <NestedHeader title="Log in" />
      <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
        <Text style={{ color: colors.muted }}>
          Use the email and password for your Gastos account. Records stay on this device first, then
          sync.
        </Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="Email"
          placeholderTextColor={colors.muted}
          style={{
            marginTop: 20,
            backgroundColor: colors.card,
            borderRadius: 18,
            paddingHorizontal: 14,
            paddingVertical: 14,
            color: colors.ink,
          }}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="Password"
          placeholderTextColor={colors.muted}
          style={{
            marginTop: 12,
            backgroundColor: colors.card,
            borderRadius: 18,
            paddingHorizontal: 14,
            paddingVertical: 14,
            color: colors.ink,
          }}
        />
        {error ? <Text style={{ marginTop: 12, color: colors.danger }}>{error}</Text> : null}
        {pendingNotice ? (
          <Text style={{ marginTop: 12, color: colors.ink }}>{pendingNotice}</Text>
        ) : null}
        <Pressable
          disabled={busy}
          onPress={async () => {
            setBusy(true);
            setError(null);
            try {
              const result = await signIn(email.trim(), password);
              if (result.previousPending > 0) {
                setPendingNotice(
                  'Unsynced changes from the previous account are still stored on this device.',
                );
              }
              await sync.syncNow();
              router.replace('/');
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Could not log in.');
            } finally {
              setBusy(false);
            }
          }}
          style={{
            marginTop: 20,
            backgroundColor: colors.black,
            borderRadius: 999,
            paddingVertical: 14,
            alignItems: 'center',
          }}>
          <Text style={{ color: colors.card, fontWeight: '700' }}>
            {busy ? 'Logging in…' : 'Log in'}
          </Text>
        </Pressable>
        <Link href="/register" style={{ marginTop: 16, textAlign: 'center', color: colors.ink }}>
          Create an account
        </Link>
      </View>
    </ScreenBackground>
  );
}
