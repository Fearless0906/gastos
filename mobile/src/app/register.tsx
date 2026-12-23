import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { NestedHeader } from '@/components/app-header';
import { ScreenBackground } from '@/components/screen-background';
import { useSession } from '@/auth/session-provider';
import { useSyncStatus } from '@/sync/sync-provider';
import { useGastos } from '@/theme/use-gastos';

export default function RegisterScreen() {
  const { signUp } = useSession();
  const sync = useSyncStatus();
  const { colors } = useGastos();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <ScreenBackground>
      <NestedHeader title="Create account" />
      <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
        <Text style={{ color: colors.muted }}>
          Register with email and password. Local records on this device will be assigned to you and
          synced.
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
        <Pressable
          disabled={busy}
          onPress={async () => {
            setBusy(true);
            setError(null);
            try {
              await signUp(email.trim(), password);
              await sync.syncNow();
              router.replace('/');
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Could not create the account.');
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
            {busy ? 'Creating…' : 'Create account'}
          </Text>
        </Pressable>
        <Link href="/login" style={{ marginTop: 16, textAlign: 'center', color: colors.ink }}>
          Already have an account? Log in
        </Link>
      </View>
    </ScreenBackground>
  );
}
