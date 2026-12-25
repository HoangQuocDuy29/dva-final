import { useEffect, useRef } from 'react';
import { clearAllInflightSwrPromises } from './swrCache';

const CHUNK_RELOAD_GUARD_KEY = 'dva_chunk_reload_ts';
const CHUNK_RELOAD_COOLDOWN_MS = 15_000;

export function isChunkLoadError(err: unknown): boolean {
  if (!err) return false;
  const name = typeof err === 'object' && 'name' in err ? String((err as { name?: unknown }).name || '') : '';
  const msg = typeof err === 'object' && 'message' in err
    ? String((err as { message?: unknown }).message || '')
    : String(err);
  return (
    name === 'ChunkLoadError' ||
    /ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(
      msg
    )
  );
}

/**
 * Triggers a single hard reload when a stale Safari tab hits a deleted Vite chunk hash after deploy.
 * Guarded by a 15s sessionStorage timestamp to guarantee zero infinite reload loops.
 */
export function triggerOneTimeChunkReload(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const last = Number(window.sessionStorage.getItem(CHUNK_RELOAD_GUARD_KEY) || '0');
    if (Number.isFinite(last) && Date.now() - last < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage.setItem(CHUNK_RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    // Private browsing or storage blocked — still attempt one reload
  }
  window.location.reload();
  return true;
}

/** Installs global Vite preload / dynamic import recovery once at app startup. */
export function installChunkErrorRecovery(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    triggerOneTimeChunkReload();
  });
}

export interface SafariResumeOptions {
  /** Minimum hidden duration (ms) before visibilitychange triggers refresh (default: 30s). */
  minHiddenMs?: number;
  /** When true, refreshes immediately on wake even if hidden briefly (e.g. data currently empty or errored). */
  isEmpty?: boolean;
  /** Disable hook temporarily (e.g. unauthenticated). */
  enabled?: boolean;
}

/**
 * React hook for iOS Safari lifecycle recovery:
 * Listens to `pageshow` (bfcache restore), `visibilitychange` (tab wake from background),
 * and `online` (network reconnect) with deduplicated debounce so stale tabs automatically
 * clear hung sockets and refetch fresh data.
 */
export function useSafariResumeRefresh(
  onRefresh: () => void,
  options: SafariResumeOptions = {}
): void {
  const { minHiddenMs = 30_000, isEmpty = false, enabled = true } = options;
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;
  const isEmptyRef = useRef(isEmpty);
  isEmptyRef.current = isEmpty;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof document === 'undefined') return;

    let hiddenAt = document.visibilityState === 'hidden' ? Date.now() : 0;
    let lastTriggeredAt = 0;

    const trigger = (forceClearInflight: boolean) => {
      const now = Date.now();
      if (now - lastTriggeredAt < 1_500) return;
      lastTriggeredAt = now;
      if (forceClearInflight) {
        clearAllInflightSwrPromises();
      }
      onRefreshRef.current();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        return;
      }
      if (document.visibilityState === 'visible') {
        const hiddenDuration = hiddenAt > 0 ? Date.now() - hiddenAt : 0;
        hiddenAt = 0;
        if (isEmptyRef.current || hiddenDuration >= minHiddenMs) {
          trigger(true);
        }
      }
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted || isEmptyRef.current) {
        trigger(true);
      }
    };

    const handleOnline = () => {
      if (document.visibilityState === 'visible') {
        trigger(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('online', handleOnline);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('online', handleOnline);
    };
  }, [enabled, minHiddenMs]);
}
