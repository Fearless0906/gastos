import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { resolveApiBaseUrl } from '@/lib/api-url';
import { clearTokens, getAccessToken, getRefreshToken, saveTokens } from '@/lib/token-store';

export type AuthUser = {
  id: string;
  email: string;
};

export type AuthResponse = {
  user: AuthUser;
  access: string;
  refresh: string;
};

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function apiBaseUrl(): string {
  return resolveApiBaseUrl(
    process.env.EXPO_PUBLIC_API_URL,
    Platform.OS,
    Constants.expoConfig?.hostUri,
  );
}

async function parseError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as Record<string, unknown>;
    if (typeof body.detail === 'string') {
      return body.detail;
    }
    for (const value of Object.values(body)) {
      if (typeof value === 'string') {
        return value;
      }
      if (Array.isArray(value) && typeof value[0] === 'string') {
        return value[0];
      }
    }
  } catch {
    // Ignore parse failures. Do not include response bodies that may hold tokens.
  }
  return 'The server could not complete that request.';
}

async function refreshAccessToken(): Promise<string | null> {
  const refresh = await getRefreshToken();
  if (!refresh) {
    return null;
  }
  const response = await fetch(`${apiBaseUrl()}/api/auth/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  });
  if (!response.ok) {
    await clearTokens();
    return null;
  }
  const body = (await response.json()) as { access: string; refresh?: string };
  await saveTokens(body.access, body.refresh ?? refresh);
  return body.access;
}

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const auth = options.auth !== false;
  if (auth) {
    const access = await getAccessToken();
    if (access) {
      headers.Authorization = `Bearer ${access}`;
    }
  }

  const send = () =>
    fetch(`${apiBaseUrl()}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });

  let response = await send();
  if (auth && response.status === 401) {
    const nextAccess = await refreshAccessToken();
    if (nextAccess) {
      headers.Authorization = `Bearer ${nextAccess}`;
      response = await send();
    }
  }
  if (!response.ok) {
    throw new ApiError(response.status, await parseError(response));
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function registerAccount(email: string, password: string): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/register/', {
    method: 'POST',
    body: { email, password },
    auth: false,
  });
}

export async function loginAccount(email: string, password: string): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/login/', {
    method: 'POST',
    body: { email, password },
    auth: false,
  });
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  return apiRequest<AuthUser>('/api/auth/me/');
}
