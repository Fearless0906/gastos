import * as LocalAuthentication from 'expo-local-authentication';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AppState, Platform, Pressable, Text, TextInput, View } from 'react-native';

import { LoadingState } from '@/components/screen-state';
import {
  disableAppLock,
  getAppLockSettings,
  setAppLockBiometrics,
  setAppLockPin,
  verifyAppLockPin,
  type AppLockSettings,
} from '@/lib/pin-store';

type LockContextValue = {
  settings: AppLockSettings;
  ready: boolean;
  refresh: () => Promise<void>;
  enableWithPin: (pin: string) => Promise<void>;
  changePin: (currentPin: string, nextPin: string) => Promise<void>;
  disable: (pin: string) => Promise<void>;
  setBiometrics: (enabled: boolean) => Promise<void>;
  biometricsAvailable: boolean;
};

const LockContext = createContext<LockContextValue | null>(null);

async function biometricsReady(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return false;
  }
  const hardware = await LocalAuthentication.hasHardwareAsync();
  const enrolled = await LocalAuthentication.isEnrolledAsync();
  return hardware && enrolled;
}

export function LockProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppLockSettings>({
    enabled: false,
    biometrics: false,
    hasPin: false,
  });
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [biometricsAvailable, setBiometricsAvailable] = useState(false);

  const refresh = useCallback(async () => {
    const next = await getAppLockSettings();
    setSettings(next);
    setBiometricsAvailable(await biometricsReady());
    return;
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const next = await getAppLockSettings();
      if (cancelled) {
        return;
      }
      setSettings(next);
      setLocked(next.enabled);
      setBiometricsAvailable(await biometricsReady());
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && settings.enabled) {
        setLocked(true);
        setPin('');
        setError(null);
      }
    });
    return () => subscription.remove();
  }, [settings.enabled]);

  const unlockWithPin = useCallback(async () => {
    const ok = await verifyAppLockPin(pin);
    if (!ok) {
      setError('PIN is incorrect.');
      return;
    }
    setLocked(false);
    setPin('');
    setError(null);
  }, [pin]);

  const unlockWithBiometrics = useCallback(async () => {
    if (!settings.enabled || !settings.biometrics || !biometricsAvailable) {
      return;
    }
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock Gastos',
      cancelLabel: 'Use PIN',
      disableDeviceFallback: true,
    });
    if (result.success) {
      setLocked(false);
      setPin('');
      setError(null);
    }
  }, [biometricsAvailable, settings.biometrics, settings.enabled]);

  useEffect(() => {
    if (!(ready && locked && settings.biometrics)) {
      return;
    }
    const timer = setTimeout(() => {
      void unlockWithBiometrics();
    }, 0);
    return () => clearTimeout(timer);
  }, [locked, ready, settings.biometrics, unlockWithBiometrics]);

  const value = useMemo<LockContextValue>(
    () => ({
      settings,
      ready,
      refresh,
      biometricsAvailable,
      enableWithPin: async (nextPin) => {
        await setAppLockPin(nextPin);
        await refresh();
        setLocked(false);
      },
      changePin: async (currentPin, nextPin) => {
        const ok = await verifyAppLockPin(currentPin);
        if (!ok) {
          throw new Error('Current PIN is incorrect.');
        }
        await setAppLockPin(nextPin);
        await refresh();
      },
      disable: async (currentPin) => {
        const ok = await verifyAppLockPin(currentPin);
        if (!ok) {
          throw new Error('Current PIN is incorrect.');
        }
        await disableAppLock();
        await refresh();
        setLocked(false);
      },
      setBiometrics: async (enabled) => {
        if (enabled && !(await biometricsReady())) {
          throw new Error('Biometrics are not available on this device.');
        }
        await setAppLockBiometrics(enabled);
        await refresh();
      },
    }),
    [biometricsAvailable, ready, refresh, settings],
  );

  if (!ready) {
    return <LoadingState label="Opening Gastos" />;
  }

  return (
    <LockContext.Provider value={value}>
      {locked ? (
        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 24,
            backgroundColor: '#D5E3F4',
          }}>
          <Text style={{ color: '#161616', fontSize: 24, fontWeight: '800' }}>Gastos is locked</Text>
          <Text style={{ marginTop: 8, textAlign: 'center', color: '#6F6A62' }}>
            Unlock with biometrics or your PIN.
          </Text>
          <TextInput
            value={pin}
            onChangeText={setPin}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={8}
            placeholder="PIN"
            onSubmitEditing={() => {
              void unlockWithPin();
            }}
            style={{
              marginTop: 24,
              width: '100%',
              backgroundColor: '#FFFFFF',
              borderRadius: 18,
              paddingHorizontal: 16,
              paddingVertical: 12,
              textAlign: 'center',
              fontSize: 18,
              color: '#161616',
            }}
          />
          {error ? <Text style={{ marginTop: 8, color: '#C0392B' }}>{error}</Text> : null}
          <Pressable
            onPress={() => {
              void unlockWithPin();
            }}
            style={{
              marginTop: 16,
              width: '100%',
              alignItems: 'center',
              backgroundColor: '#111111',
              borderRadius: 999,
              paddingVertical: 12,
            }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Unlock</Text>
          </Pressable>
          {settings.biometrics && biometricsAvailable ? (
            <Pressable onPress={() => void unlockWithBiometrics()} style={{ marginTop: 12 }}>
              <Text style={{ color: '#161616', fontWeight: '600' }}>Use biometrics</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        children
      )}
    </LockContext.Provider>
  );
}

export function useAppLock(): LockContextValue {
  const value = useContext(LockContext);
  if (!value) {
    throw new Error('LockProvider is missing.');
  }
  return value;
}
