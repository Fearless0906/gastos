import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { hashesMatch, isValidPin, pinDigestInput } from '@/lib/pin';

const ENABLED_KEY = 'gastos.lock.enabled';
const SALT_KEY = 'gastos.lock.pin_salt';
const HASH_KEY = 'gastos.lock.pin_hash';
const BIOMETRICS_KEY = 'gastos.lock.biometrics';

async function setItem(key: string, value: string | null): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage === 'undefined') {
      return;
    }
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
    return;
  }
  if (value === null) {
    await SecureStore.deleteItemAsync(key);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    return localStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function hashPin(pin: string, salt: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, pinDigestInput(salt, pin));
}

export type AppLockSettings = {
  enabled: boolean;
  biometrics: boolean;
  hasPin: boolean;
};

export async function getAppLockSettings(): Promise<AppLockSettings> {
  const enabled = (await getItem(ENABLED_KEY)) === '1';
  const hash = await getItem(HASH_KEY);
  const biometrics = (await getItem(BIOMETRICS_KEY)) === '1';
  return {
    enabled: enabled && Boolean(hash),
    biometrics,
    hasPin: Boolean(hash),
  };
}

export async function setAppLockPin(pin: string): Promise<void> {
  if (!isValidPin(pin)) {
    throw new Error('PIN must be 4 to 8 digits.');
  }
  const salt = Crypto.randomUUID();
  const hash = await hashPin(pin, salt);
  await setItem(SALT_KEY, salt);
  await setItem(HASH_KEY, hash);
  await setItem(ENABLED_KEY, '1');
}

export async function verifyAppLockPin(pin: string): Promise<boolean> {
  const salt = await getItem(SALT_KEY);
  const stored = await getItem(HASH_KEY);
  if (!salt || !stored || !isValidPin(pin)) {
    return false;
  }
  const hash = await hashPin(pin, salt);
  return hashesMatch(hash, stored);
}

export async function setAppLockBiometrics(enabled: boolean): Promise<void> {
  await setItem(BIOMETRICS_KEY, enabled ? '1' : '0');
}

export async function disableAppLock(): Promise<void> {
  await setItem(ENABLED_KEY, null);
  await setItem(SALT_KEY, null);
  await setItem(HASH_KEY, null);
  await setItem(BIOMETRICS_KEY, null);
}
