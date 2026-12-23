import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { StatusBanners } from '@/components/status-banners';
import { isValidPin } from '@/lib/pin';
import { useAppLock } from '@/lock/lock-provider';

export default function LockSettingsScreen() {
  const lock = useAppLock();
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-900">
      <StatusBanners />
      <ScrollView className="flex-1 px-4" contentContainerClassName="pb-8 pt-3">
        <Pressable onPress={() => router.replace('/settings')} className="mb-3">
          <Text className="text-sm font-medium text-peso dark:text-peso-dark">Back to Settings</Text>
        </Pressable>
        <Text className="text-sm text-ink-700 dark:text-ink-100">
          App lock stays on this device. The PIN hash is stored with expo-secure-store and is never
          synced.
        </Text>
        <Text className="mt-4 text-base font-medium text-ink-900 dark:text-ink-50">
          {lock.settings.enabled ? 'App lock is on' : 'App lock is off'}
        </Text>

        {lock.settings.enabled ? (
          <>
            <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">
              Current PIN
            </Text>
            <TextInput
              value={currentPin}
              onChangeText={setCurrentPin}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={8}
              className="mt-2 rounded-2xl bg-white px-4 py-3 text-base text-ink-900 dark:bg-ink-700 dark:text-ink-50"
            />
          </>
        ) : null}

        <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">
          {lock.settings.enabled ? 'New PIN' : 'PIN'}
        </Text>
        <TextInput
          value={pin}
          onChangeText={setPin}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={8}
          className="mt-2 rounded-2xl bg-white px-4 py-3 text-base text-ink-900 dark:bg-ink-700 dark:text-ink-50"
        />
        <Text className="mt-4 text-sm font-medium text-ink-700 dark:text-ink-100">Confirm PIN</Text>
        <TextInput
          value={confirm}
          onChangeText={setConfirm}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={8}
          className="mt-2 rounded-2xl bg-white px-4 py-3 text-base text-ink-900 dark:bg-ink-700 dark:text-ink-50"
        />

        {error ? <Text className="mt-3 text-sm text-red-700">{error}</Text> : null}
        {message ? (
          <Text className="mt-3 text-sm text-ink-700 dark:text-ink-100">{message}</Text>
        ) : null}

        <Pressable
          onPress={async () => {
            setError(null);
            setMessage(null);
            try {
              if (!isValidPin(pin) || pin !== confirm) {
                throw new Error('Enter the same 4 to 8 digit PIN twice.');
              }
              if (lock.settings.enabled) {
                await lock.changePin(currentPin, pin);
                setMessage('PIN updated.');
              } else {
                await lock.enableWithPin(pin);
                setMessage('App lock is on.');
              }
              setPin('');
              setConfirm('');
              setCurrentPin('');
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : 'Could not save the PIN.');
            }
          }}
          className="mt-6 items-center rounded-full bg-peso py-4 dark:bg-peso-dark">
          <Text className="font-semibold text-white dark:text-ink-900">
            {lock.settings.enabled ? 'Change PIN' : 'Turn on app lock'}
          </Text>
        </Pressable>

        {lock.settings.enabled ? (
          <>
            <Pressable
              onPress={async () => {
                setError(null);
                setMessage(null);
                try {
                  const next = !lock.settings.biometrics;
                  await lock.setBiometrics(next);
                  setMessage(next ? 'Biometrics turned on.' : 'Biometrics turned off.');
                } catch (caught) {
                  setError(
                    caught instanceof Error ? caught.message : 'Could not update biometrics.',
                  );
                }
              }}
              className="mt-3 items-center rounded-full bg-white py-3 dark:bg-ink-700">
              <Text className="font-medium text-ink-900 dark:text-ink-50">
                {lock.settings.biometrics ? 'Turn off biometrics' : 'Use biometrics'}
              </Text>
            </Pressable>
            {!lock.biometricsAvailable ? (
              <Text className="mt-2 text-sm text-ink-700 dark:text-ink-100">
                Biometrics are not available here. Unlock with the PIN.
              </Text>
            ) : null}
            <Pressable
              onPress={async () => {
                setError(null);
                setMessage(null);
                try {
                  await lock.disable(currentPin);
                  setMessage('App lock is off.');
                  setCurrentPin('');
                } catch (caught) {
                  setError(caught instanceof Error ? caught.message : 'Could not turn off app lock.');
                }
              }}
              className="mt-3 items-center py-3">
              <Text className="text-sm text-red-700 dark:text-red-300">Turn off app lock</Text>
            </Pressable>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}
