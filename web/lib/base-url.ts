/**
 * The canonical public origin.
 *
 * Redirects and magic links must never be built from the request URL: behind
 * Traefik the app sees its internal bind address (10.0.0.1:3100), which is what
 * produced "10.0.0.1 took too long to respond" when a login link was clicked.
 */

export function publicBaseUrl(): string {
  const configured = process.env.PUBLIC_BASE_URL;
  if (configured && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, '');
  }
  return 'https://marketlens.getajira.online';
}
