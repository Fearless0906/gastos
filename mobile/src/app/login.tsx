import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useSession } from '@/auth/session-provider';
import { useSyncStatus } from '@/sync/sync-provider';

export default function LoginScreen() {
  const { signIn } = useSession();
  const sync = useSyncStatus();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <View className="flex-1 bg-ink-50 px-4 pt-6 dark:bg-ink-900">
      <Text className="text-2xl font-semibold text-ink-900 dark:text-ink-50">Log in</Text>
      <Text className="mt-2 text-sm text-ink-700 dark:text-ink-100">
        Use the email and password for your Gastos account. Records stay on this device first, then
        sync.
      </Text>
      <TextInput
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="Email"
        placeholderTextColor="#5C6570"
        className="mt-6 rounded-2xl bg-white px-4 py-3 text-base text-ink-900 dark:bg-ink-700 dark:text-ink-50"
      />
      <TextInput
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder="Password"
        placeholderTextColor="#5C6570"
        className="mt-3 rounded-2xl bg-white px-4 py-3 text-base text-ink-900 dark:bg-ink-700 dark:text-ink-50"
      />
      {error ? <Text className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</Text> : null}
      {pendingNotice ? (
        <Text className="mt-3 text-sm text-ink-900 dark:text-ink-50">{pendingNotice}</Text>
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
        className="mt-5 items-center rounded-full bg-peso py-3 dark:bg-peso-dark">
        <Text className="font-semibold text-white dark:text-ink-900">
          {busy ? 'Logging in…' : 'Log in'}
        </Text>
      </Pressable>
      <Link href="/register" className="mt-4 text-center text-sm text-peso dark:text-peso-dark">
        Create an account
      </Link>
    </View>
  );
}
