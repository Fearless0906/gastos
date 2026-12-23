const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1']);

function stripTrailingSlash(value: string): string {
  return value.replace(/\/$/, '');
}

function packagerHost(hostUri: string | null | undefined): string | null {
  if (!hostUri) {
    return null;
  }
  const host = hostUri.split(':')[0]?.trim();
  return host ? host : null;
}

export function resolveApiBaseUrl(
  configured: string | undefined,
  platform: string,
  hostUri: string | null | undefined,
): string {
  const fallback = stripTrailingSlash(configured ?? 'http://127.0.0.1:8000');
  if (platform === 'web') {
    return fallback;
  }

  let url: URL;
  try {
    url = new URL(fallback);
  } catch {
    return fallback;
  }

  if (!LOOPBACK_HOSTS.has(url.hostname)) {
    return fallback;
  }

  const host = packagerHost(hostUri);
  if (host && !LOOPBACK_HOSTS.has(host)) {
    url.hostname = host;
    return stripTrailingSlash(url.toString());
  }

  if (platform === 'android') {
    url.hostname = '10.0.2.2';
    return stripTrailingSlash(url.toString());
  }

  return fallback;
}
