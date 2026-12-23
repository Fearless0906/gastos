import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSQLiteContext } from 'expo-sqlite';

import { activateSignedInUser, signedInEmail } from '@/db/migrate';
import {
  fetchCurrentUser,
  loginAccount,
  registerAccount,
  type AuthUser,
} from '@/lib/api';
import { clearTokens, getAccessToken, saveTokens } from '@/lib/token-store';

type SessionContextValue = {
  user: AuthUser | null;
  ready: boolean;
  signIn: (email: string, password: string) => Promise<{ previousPending: number }>;
  signUp: (email: string, password: string) => Promise<{ previousPending: number }>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await getAccessToken();
        if (!token) {
          return;
        }
        const profile = await fetchCurrentUser();
        if (!cancelled) {
          await activateSignedInUser(db, profile.id, profile.email);
          setUser(profile);
        }
      } catch {
        const email = await signedInEmail(db);
        if (!cancelled && email) {
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [db]);

  const value = useMemo<SessionContextValue>(
    () => ({
      user,
      ready,
      signIn: async (email, password) => {
        const result = await loginAccount(email, password);
        await saveTokens(result.access, result.refresh);
        const assigned = await activateSignedInUser(db, result.user.id, result.user.email);
        setUser(result.user);
        return { previousPending: assigned.previousPending };
      },
      signUp: async (email, password) => {
        const result = await registerAccount(email, password);
        await saveTokens(result.access, result.refresh);
        const assigned = await activateSignedInUser(db, result.user.id, result.user.email);
        setUser(result.user);
        return { previousPending: assigned.previousPending };
      },
      signOut: async () => {
        await clearTokens();
        setUser(null);
      },
    }),
    [db, ready, user],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error('SessionProvider is missing.');
  }
  return value;
}
