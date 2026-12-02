'use client';

import { useEffect } from 'react';
import { useReportWebVitals } from 'next/web-vitals';
import { reportError, sendTelemetry } from '@/lib/client-telemetry';

/**
 * Mounted once in the root layout. Reports Core Web Vitals (LCP, INP, CLS,
 * FCP, TTFB) and uncaught browser errors to /api/log.
 */
export default function WebVitals() {
  useReportWebVitals((metric) => {
    sendTelemetry({
      type: 'web-vital',
      name: metric.name,
      value: Math.round(metric.name === 'CLS' ? metric.value * 1000 : metric.value) / (metric.name === 'CLS' ? 1000 : 1),
      rating: metric.rating,
      id: metric.id,
      path: window.location.pathname,
    });
  });

  useEffect(() => {
    const onError = (event: ErrorEvent) => reportError(event.error ?? new Error(event.message), 'window.onerror');
    const onRejection = (event: PromiseRejectionEvent) =>
      reportError(event.reason instanceof Error ? event.reason : new Error(String(event.reason)), 'unhandledrejection');
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  return null;
}
