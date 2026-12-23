import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { colorScheme } from 'nativewind';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useColorScheme as useSystemScheme } from 'react-native';

import { getThemePreference, setThemePreference } from '@/db/repo';
import { queryKeys } from '@/lib/query-keys';
import type { ThemePreference } from '@/lib/types';

type ThemeContextValue = {
  preference: ThemePreference;
  resolved: 'light' | 'dark';
  setPreference: (value: ThemePreference) => Promise<void>;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const client = useQueryClient();
  const system = useSystemScheme();
  const themeQuery = useQuery({
    queryKey: queryKeys.theme,
    queryFn: () => getThemePreference(db),
  });
  const preference = themeQuery.data ?? 'system';

  const resolved: 'light' | 'dark' =
    preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;

  useEffect(() => {
    colorScheme.set(preference === 'system' ? 'system' : preference);
  }, [preference]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      resolved,
      setPreference: async (next) => {
        await setThemePreference(db, next);
        await client.invalidateQueries({ queryKey: queryKeys.theme });
      },
    }),
    [client, db, preference, resolved],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useThemePreference(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error('ThemeProvider is missing.');
  }
  return value;
}
