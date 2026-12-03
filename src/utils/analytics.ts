/**
 * Lightweight, silent fail-safe analytics SDK for TREND Customer App (and web /partner shell).
 * Batches behavioral events in memory and flushes every 10s or on background/pagehide
 * to POST /api/analytics/batch without ever blocking UI or throwing errors.
 */
import { AppState, Platform } from 'react-native';
import { API_BASE_URL, getAuthToken } from '../api/trendApi';

export interface AnalyticsEventItem {
  event_name: string;
  screen?: string;
  properties?: Record<string, unknown>;
}

const FLUSH_INTERVAL_MS = 10_000;
const MAX_BATCH_SIZE = 25;

let sessionId = '';
let sessionStartedAt = Date.now();
let currentScreen = '';
let currentCity = '';
let currentRole: 'guest' | 'client' | 'business' | 'staff' = 'guest';
let queue: AnalyticsEventItem[] = [];
let flushTimer: ReturnType<typeof setInterval> | null = null;
let initialized = false;
let flushing = false;

function generateSessionId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `sess_${Date.now().toString(36)}_${rand}`;
}

function getPlatformName(): 'web' | 'android' | 'ios' {
  if (Platform.OS === 'android') return 'android';
  if (Platform.OS === 'ios') return 'ios';
  return 'web';
}

function inferRoleFromScreen(screen: string): 'guest' | 'client' | 'business' | 'staff' {
  if (screen.startsWith('/partner/staff-') || screen.startsWith('/staff-')) return 'staff';
  if (screen.startsWith('/partner')) return 'business';
  return currentRole === 'guest' ? 'guest' : currentRole;
}

export function setAnalyticsContext(ctx: {
  role?: 'guest' | 'client' | 'business' | 'staff';
  city?: string;
}): void {
  if (ctx.role) currentRole = ctx.role;
  if (ctx.city !== undefined) currentCity = String(ctx.city || '').slice(0, 80);
}

export function initAnalytics(): void {
  if (initialized) return;
  initialized = true;
  sessionId = generateSessionId();
  sessionStartedAt = Date.now();

  trackEvent('app_open', {
    platform: getPlatformName(),
  });

  if (!flushTimer) {
    flushTimer = setInterval(() => {
      void flushAnalytics();
    }, FLUSH_INTERVAL_MS);
  }

  // Native background flush
  try {
    AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') {
        void flushAnalytics(true);
      }
    });
  } catch {
    // Ignore on unsupported runtimes
  }

  // Web visibility/pagehide flush
  if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined') {
    const onHidden = () => {
      if (document.visibilityState === 'hidden') {
        void flushAnalytics(true);
      }
    };
    const onPageHide = () => {
      void flushAnalytics(true);
    };
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', onPageHide);

    // Global web crash / unhandled promise capture -> feeds System Health client_errors
    window.addEventListener('error', (ev) => {
      const msg = ev?.error?.name
        ? `${ev.error.name}: ${ev.message || ''}`
        : ev?.message || 'UncaughtError';
      trackEvent('client_error', { message: String(msg).slice(0, 140), source: 'window.onerror' });
    });
    window.addEventListener('unhandledrejection', (ev) => {
      const reason = ev?.reason;
      const msg = reason instanceof Error ? `${reason.name}: ${reason.message}` : String(reason || 'UnhandledRejection');
      trackEvent('client_error', { message: msg.slice(0, 140), source: 'unhandledrejection' });
    });
  } else {
    // Global React Native crash capture
    try {
      const errUtils = (globalThis as unknown as { ErrorUtils?: { getGlobalHandler?: () => (e: unknown, isFatal?: boolean) => void; setGlobalHandler?: (fn: (e: unknown, isFatal?: boolean) => void) => void } }).ErrorUtils;
      if (errUtils?.getGlobalHandler && errUtils?.setGlobalHandler) {
        const prev = errUtils.getGlobalHandler();
        errUtils.setGlobalHandler((error: unknown, isFatal?: boolean) => {
          const msg = error instanceof Error ? `${error.name}: ${error.message}` : String(error || 'NativeError');
          trackEvent('client_error', { message: msg.slice(0, 140), fatal: Boolean(isFatal), source: 'ErrorUtils' });
          void flushAnalytics(true);
          if (typeof prev === 'function') prev(error, isFatal);
        });
      }
    } catch {
      // Ignore if ErrorUtils unavailable
    }
  }
}

export function trackEvent(
  event_name: string,
  properties?: Record<string, unknown>,
  screen?: string
): void {
  try {
    if (!sessionId) {
      sessionId = generateSessionId();
      sessionStartedAt = Date.now();
    }
    queue.push({
      event_name,
      screen: screen ?? currentScreen,
      properties: properties || {},
    });
    if (queue.length >= MAX_BATCH_SIZE) {
      void flushAnalytics();
    }
  } catch {
    // Never throw from analytics
  }
}

export function trackScreenView(pathname: string): void {
  try {
    const normalized = String(pathname || '/').trim() || '/';
    if (normalized === currentScreen) return;
    currentScreen = normalized;
    const roleHint = inferRoleFromScreen(normalized);
    if (roleHint !== 'guest') currentRole = roleHint;

    trackEvent('screen_view', { path: normalized }, normalized);

    if (normalized === '/sign-up' || normalized === '/partner/sign-up') {
      trackEvent(
        'signup_started',
        { source: normalized.startsWith('/partner') ? 'business' : 'client' },
        normalized
      );
    }
  } catch {
    // Silent fail-safe
  }
}

export function trackSearch(query: string, resultsCount: number, city?: string): void {
  const cleaned = String(query || '').trim();
  if (cleaned.length < 2) return;
  const searchCity = city || currentCity || '';
  trackEvent(
    'search_performed',
    { query: cleaned, results_count: resultsCount, city: searchCity },
    '/search'
  );
  if (resultsCount === 0) {
    trackEvent(
      'search_zero_results',
      { query: cleaned, city: searchCity },
      '/search'
    );
  }
}

export async function flushAnalytics(forceHeartbeat = false): Promise<void> {
  if (flushing) return;
  if (queue.length === 0 && !forceHeartbeat) return;

  flushing = true;
  const batch = queue.splice(0, 50);

  try {
    const token = await getAuthToken();
    const durationSec = Math.max(0, Math.round((Date.now() - sessionStartedAt) / 1000));
    const role = token && currentRole === 'guest' ? 'client' : currentRole;

    const payload = {
      session_id: sessionId || generateSessionId(),
      platform: getPlatformName(),
      role,
      city: currentCity,
      session_duration_sec: durationSec,
      events: batch,
    };

    const headers: Record<string, string> = {
      'content-type': 'application/json',
    };
    if (token) {
      headers.authorization = `Bearer ${token}`;
    }

    await fetch(`${API_BASE_URL}/api/analytics/batch`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      ...(Platform.OS === 'web' ? { keepalive: true } : {}),
    });
  } catch {
    // Silent fail-safe: drop on network failure rather than leaking memory
  } finally {
    flushing = false;
  }
}
