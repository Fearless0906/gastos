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
        <View className="flex-1 items-center justify-center bg-ink-50 px-6 dark:bg-ink-900">
          <Text className="text-2xl font-semibold text-ink-900 dark:text-ink-50">Gastos is locked</Text>
          <Text className="mt-2 text-center text-sm text-ink-700 dark:text-ink-100">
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
            className="mt-6 w-full rounded-2xl bg-white px-4 py-3 text-center text-lg text-ink-900 dark:bg-ink-700 dark:text-ink-50"
          />
          {error ? <Text className="mt-2 text-sm text-red-700">{error}</Text> : null}
          <Pressable
            onPress={() => {
              void unlockWithPin();
            }}
            className="mt-4 w-full items-center rounded-full bg-peso py-3 dark:bg-peso-dark">
            <Text className="font-semibold text-white dark:text-ink-900">Unlock</Text>
          </Pressable>
          {settings.biometrics && biometricsAvailable ? (
            <Pressable onPress={() => void unlockWithBiometrics()} className="mt-3">
              <Text className="text-sm font-medium text-peso dark:text-peso-dark">
                Use biometrics
              </Text>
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
