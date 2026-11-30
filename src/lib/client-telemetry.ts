/**
 * Browser-side telemetry (INT257 Unit V: performance monitoring, error logging).
 * Sends small JSON reports to /api/log with sendBeacon, which survives page
 * unloads and never blocks rendering.
 */

export type TelemetryEvent =
  | { type: 'web-vital'; name: string; value: number; rating?: string; id: string; path: string }
  | { type: 'client-error'; message: string; digest?: string; source?: string; path: string };

const MAX_ERRORS_PER_PAGE = 5;
let errorsSent = 0;

export function sendTelemetry(event: TelemetryEvent) {
  if (typeof window === 'undefined') return;
  if (event.type === 'client-error') {
    if (errorsSent >= MAX_ERRORS_PER_PAGE) return; // avoid flooding from an error loop
    errorsSent += 1;
  }
  const body = JSON.stringify(event);
  if (process.env.NODE_ENV !== 'production') {
    console.debug('[telemetry]', event);
    return;
  }
  const sent = navigator.sendBeacon?.('/api/log', new Blob([body], { type: 'application/json' }));
  if (!sent) {
    fetch('/api/log', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => {});
  }
}

/** Called from error.tsx boundaries. */
export function reportError(error: Error & { digest?: string }, source: string) {
  sendTelemetry({
    type: 'client-error',
    message: (error?.message || 'Unknown error').slice(0, 500),
    digest: error?.digest,
    source,
    path: typeof window === 'undefined' ? '' : window.location.pathname,
  });
}
