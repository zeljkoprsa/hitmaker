import { useCallback, useEffect, useRef, useState } from 'react';

const PULL_THRESHOLD = 80; // px to trigger reload
const isTouchDevice = () => 'ontouchstart' in window;

/** Whether a touch may become a pull-to-refresh. Not when it starts on a control
 *  that is dragged, in a sheet, or in a list that is itself scrolled down. */
export const canStartPull = (event: TouchEvent): boolean => {
  if (event.defaultPrevented || event.touches.length !== 1) return false;
  if ((document.scrollingElement?.scrollTop ?? 0) > 0) return false;
  let element = event.target instanceof Element ? event.target : null;
  if (element?.closest('[role="slider"], [role="dialog"], input, textarea, select')) return false;
  for (; element; element = element.parentElement) {
    if (element.scrollTop > 0) return false;
  }
  return true;
};

/** An update found while the page opens can install itself: nothing has been
 *  started yet. A link with a query or hash is left alone, as reloading would
 *  lose what it asks for, such as a password reset. */
export const canInstallOnOpen = ({ search, hash }: Pick<Location, 'search' | 'hash'>): boolean =>
  search === '' && hash === '';

/**
 * Finds new versions of the app and installs them. Installing reloads the page,
 * which would stop the click, so nothing is offered or pulled while `isBusy`.
 */
export function useAppUpdate(isBusy: boolean) {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isPutAway, setIsPutAway] = useState(false);
  const [pullProgress, setPullProgress] = useState(0); // 0–1
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const pullProgressRef = useRef(0);
  const isBusyRef = useRef(isBusy);
  isBusyRef.current = isBusy;

  const applyUpdate = useCallback(() => {
    const waiting = registrationRef.current?.waiting;
    if (waiting) {
      // Wait for the new SW to take control before reloading — reloading
      // immediately after SKIP_WAITING causes a blank screen because the
      // new SW hasn't finished activating yet.
      navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
        once: true,
      });
      waiting.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  }, []);

  // Listen for SW update events dispatched by index.tsx
  useEffect(() => {
    const handler = (event: Event) => {
      const reg = (event as CustomEvent<ServiceWorkerRegistration>).detail;
      registrationRef.current = reg;
      setUpdateAvailable(true);
    };
    window.addEventListener('swUpdateAvailable', handler);

    // That event fires only once, when the update finishes downloading. If the
    // user left without applying it, it is still waiting: install it now.
    let cancelled = false;
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistration()
        .then(reg => {
          if (cancelled || !reg?.waiting || !navigator.serviceWorker.controller) return;
          registrationRef.current = reg;
          if (canInstallOnOpen(window.location) && !isBusyRef.current) applyUpdate();
          else setUpdateAvailable(true);
        })
        .catch(() => undefined);
    }

    return () => {
      cancelled = true;
      window.removeEventListener('swUpdateAvailable', handler);
    };
  }, [applyUpdate]);

  // Browsers look for an update when a page opens, but an installed app can stay
  // open for days. Look again on every return to it, and offer again what was
  // put away.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      setIsPutAway(false);
      if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
      navigator.serviceWorker
        .getRegistration()
        .then(reg => reg?.update())
        .catch(() => undefined); // Offline: the next return tries again
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  // Pull-to-refresh gesture (touch devices only)
  useEffect(() => {
    if (!isTouchDevice()) return;

    const onTouchStart = (e: TouchEvent) => {
      touchStartYRef.current = !isBusyRef.current && canStartPull(e) ? e.touches[0].clientY : null;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touchStartYRef.current === null) return;
      const delta = e.touches[0].clientY - touchStartYRef.current;
      // Moving back up cancels the pull
      const next = Math.min(Math.max(delta / PULL_THRESHOLD, 0), 1);
      if (next === pullProgressRef.current) return;
      pullProgressRef.current = next;
      setPullProgress(next);
    };

    const onTouchEnd = () => {
      if (touchStartYRef.current === null) return;
      const progress = pullProgressRef.current;
      touchStartYRef.current = null;
      pullProgressRef.current = 0;
      setPullProgress(0);
      if (progress >= 1) {
        applyUpdate();
      }
    };

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: true });
    document.addEventListener('touchend', onTouchEnd);

    return () => {
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
    };
  }, [applyUpdate]);

  return {
    isUpdateOffered: updateAvailable && !isPutAway && !isBusy,
    putAwayUpdate: useCallback(() => setIsPutAway(true), []),
    applyUpdate,
    pullProgress,
  };
}
