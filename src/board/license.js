// Production license key for the tldraw SDK (domain-bound, client-checked).
// Leave empty until a Hobby (or other) key is obtained for
// tweakpele.vercel.app and hanxiaomax.github.io. Do not invent a key.
export const TLDRAW_LICENSE_KEY = '';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

/**
 * Pure gate deciding whether <Tldraw> may mount. Development builds and
 * loopback hosts run without a key; production HTTPS on a public host needs a
 * non-empty license key or the Board view shows a notice instead.
 */
export function shouldMountTldraw({ licenseKey, protocol, hostname, nodeEnv } = {}) {
  const key = typeof licenseKey === 'string' ? licenseKey.trim() : '';
  if (key) return true;
  if (nodeEnv !== 'production') return true;
  const host = String(hostname || '').replace(/^\[|\]$/g, '').toLowerCase();
  if (LOOPBACK_HOSTS.has(host)) return true;
  return protocol !== 'https:';
}
