import { isIP } from 'node:net';

/**
 * Parse the CANVAS_ALLOWED_ORIGINS list (comma-separated). Entries that are not
 * http(s) origins are returned apart so the caller can warn about them.
 *
 * @example parseAllowedOrigins('https://draw.example.com/, x') // -> { allowed: Set{'https://draw.example.com'}, invalid: ['x'] }
 */
export function parseAllowedOrigins(list: string | undefined): { allowed: Set<string>; invalid: string[] } {
  const allowed = new Set<string>();
  const invalid: string[] = [];
  for (const entry of (list ?? '').split(',').map(item => item.trim()).filter(Boolean)) {
    const url = parseHttpUrl(entry);
    if (url) allowed.add(url.origin);
    else invalid.push(entry);
  }
  return { allowed, invalid };
}

/**
 * Decide whether a WebSocket upgrade may proceed (CSWSH). Browsers always send
 * Origin, so its absence means a script or MCP client. A page is trusted when it
 * was served by this same host:port under a name DNS rebinding cannot forge
 * (localhost, an IP literal or the configured HOST), or when it is listed.
 *
 * @example isAllowedWsOrigin('http://evil.test', '127.0.0.1:3000', '127.0.0.1', new Set()) // -> false
 */
export function isAllowedWsOrigin(
  origin: string | undefined,
  hostHeader: string | undefined,
  configuredHost: string,
  extraOrigins: ReadonlySet<string>
): boolean {
  if (origin === undefined) return true;
  const page = parseHttpUrl(origin);
  if (!page) return false;
  if (extraOrigins.has(page.origin)) return true;
  // Reparsed with the page's scheme so default ports and letter case match.
  const target = parseHttpUrl(`${page.protocol}//${hostHeader ?? ''}`);
  if (!target || target.host !== page.host) return false;
  const name = page.hostname.replace(/^\[|\]$/g, '');
  return name === 'localhost' || isIP(name) !== 0 || name === configuredHost.toLowerCase();
}

function parseHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}
