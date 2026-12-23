import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { NestedHeader } from '@/components/app-header';
import { ScreenBackground } from '@/components/screen-background';
import { StatusBanners } from '@/components/status-banners';
import { isValidPin } from '@/lib/pin';
import { useAppLock } from '@/lock/lock-provider';
import { useGastos } from '@/theme/use-gastos';

export default function LockSettingsScreen() {
  const lock = useAppLock();
  const { colors } = useGastos();
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const inputStyle = {
    marginTop: 8,
    backgroundColor: colors.card,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.ink,
    fontSize: 16,
  } as const;

  return (
    <ScreenBackground>
      <NestedHeader title="App lock" />
      <StatusBanners />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, paddingTop: 8 }}>
        <Text style={{ color: colors.muted }}>
          App lock stays on this device. The PIN hash is stored with expo-secure-store and is never
          synced.
        </Text>
        <Text style={{ color: colors.ink, fontWeight: '700', marginTop: 16 }}>
          {lock.settings.enabled ? 'App lock is on' : 'App lock is off'}
        </Text>

        {lock.settings.enabled ? (
          <>
            <Text style={{ color: colors.muted, marginTop: 16 }}>Current PIN</Text>
            <TextInput
              value={currentPin}
              onChangeText={setCurrentPin}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={8}
              style={inputStyle}
            />
          </>
        ) : null}

        <Text style={{ color: colors.muted, marginTop: 16 }}>
          {lock.settings.enabled ? 'New PIN' : 'PIN'}
        </Text>
        <TextInput
          value={pin}
          onChangeText={setPin}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={8}
          style={inputStyle}
        />
        <Text style={{ color: colors.muted, marginTop: 16 }}>Confirm PIN</Text>
        <TextInput
          value={confirm}
          onChangeText={setConfirm}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={8}
          style={inputStyle}
        />

        {error ? <Text style={{ marginTop: 12, color: colors.danger }}>{error}</Text> : null}
        {message ? <Text style={{ marginTop: 12, color: colors.muted }}>{message}</Text> : null}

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
          style={{
            marginTop: 24,
            backgroundColor: colors.black,
            borderRadius: 999,
            paddingVertical: 16,
            alignItems: 'center',
          }}>
          <Text style={{ color: colors.card, fontWeight: '700' }}>
            {lock.settings.enabled ? 'Change PIN' : 'Turn on app lock'}
          </Text>
        </Pressable>

        {lock.settings.enabled ? (
          <View>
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
              style={{
                marginTop: 12,
                backgroundColor: colors.card,
                borderRadius: 999,
                paddingVertical: 12,
                alignItems: 'center',
              }}>
              <Text style={{ color: colors.ink, fontWeight: '600' }}>
                {lock.settings.biometrics ? 'Turn off biometrics' : 'Use biometrics'}
              </Text>
            </Pressable>
            {!lock.biometricsAvailable ? (
              <Text style={{ marginTop: 8, color: colors.muted }}>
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
              style={{ marginTop: 12, alignItems: 'center', paddingVertical: 12 }}>
              <Text style={{ color: colors.danger }}>Turn off app lock</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </ScreenBackground>
  );
}
