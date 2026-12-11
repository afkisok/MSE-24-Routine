import { useEffect, useRef } from 'react';

export type OverlayId =
  | 'export-dialog'
  | 'pin-dialog'
  | 'event'
  | 'assignments'
  | 'cr-contact'
  | 'admin-config';

interface OverlayHistoryState {
  overlayOpen?: boolean;
  overlaySessionId?: string;
  overlayId?: OverlayId;
  [key: string]: unknown;
}

interface UseOverlayHistoryBackOptions {
  activeOverlayId: OverlayId | null;
  onCloseTopmost: () => void;
}

function readNonOverlayHistoryState(): Record<string, unknown> {
  const current = window.history.state;
  if (!current || typeof current !== 'object' || Array.isArray(current)) {
    return {};
  }
  const { overlayOpen: _open, overlaySessionId: _sid, overlayId: _oid, ...rest } =
    current as OverlayHistoryState;
  return rest;
}

function pushOverlayHistoryEntry(sessionId: string, overlayId: OverlayId): void {
  const baseState = readNonOverlayHistoryState();
  const nextState: OverlayHistoryState = {
    ...baseState,
    overlayOpen: true,
    overlaySessionId: sessionId,
    overlayId,
  };
  window.history.pushState(nextState, '');
}

function replaceOverlayHistoryEntry(sessionId: string, overlayId: OverlayId): void {
  const baseState = readNonOverlayHistoryState();
  const nextState: OverlayHistoryState = {
    ...baseState,
    overlayOpen: true,
    overlaySessionId: sessionId,
    overlayId,
  };
  window.history.replaceState(nextState, '');
}

/**
 * Synchronizes active modal/sheet/dialog overlays with browser history so hardware
 * or browser Back closes the topmost overlay instead of exiting the PWA.
 */
export function useOverlayHistoryBack({
  activeOverlayId,
  onCloseTopmost,
}: UseOverlayHistoryBackOptions): void {
  const sessionIdRef = useRef<string>(
    `overlay-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
  const hasPushedEntryRef = useRef(false);
  const lastPushedOverlayIdRef = useRef<OverlayId | null>(null);
  const pendingBackCountRef = useRef(0);

  const activeOverlayIdRef = useRef<OverlayId | null>(activeOverlayId);
  activeOverlayIdRef.current = activeOverlayId;

  const onCloseTopmostRef = useRef(onCloseTopmost);
  onCloseTopmostRef.current = onCloseTopmost;

  // Guard against stale overlay history state left over across a page reload
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const state = window.history.state as OverlayHistoryState | null;
    if (
      state &&
      typeof state === 'object' &&
      state.overlayOpen === true &&
      state.overlaySessionId !== sessionIdRef.current
    ) {
      const cleaned = readNonOverlayHistoryState();
      window.history.replaceState(Object.keys(cleaned).length > 0 ? cleaned : null, '');
    }
  }, []);

  // Intercept browser/hardware Back gestures & buttons
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = () => {
      // Ignore popstate triggered by our own programmatic window.history.back() on UI close
      if (pendingBackCountRef.current > 0) {
        pendingBackCountRef.current -= 1;

        // If the user re-opened an overlay while the previous history.back() was still in flight,
        // push a fresh overlay entry now that the previous stack entry has settled.
        if (
          pendingBackCountRef.current === 0 &&
          activeOverlayIdRef.current !== null &&
          !hasPushedEntryRef.current
        ) {
          hasPushedEntryRef.current = true;
          lastPushedOverlayIdRef.current = activeOverlayIdRef.current;
          pushOverlayHistoryEntry(sessionIdRef.current, activeOverlayIdRef.current);
        }
        return;
      }

      // Real browser/device Back event: mark our pushed entry as popped before closing state
      hasPushedEntryRef.current = false;
      lastPushedOverlayIdRef.current = null;

      if (activeOverlayIdRef.current !== null) {
        onCloseTopmostRef.current();
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  // Keep the browser history stack aligned with open/switch/close state transitions
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (activeOverlayId !== null) {
      if (!hasPushedEntryRef.current) {
        // Defer pushing until any in-flight programmatic history.back() completes
        if (pendingBackCountRef.current > 0) return;
        hasPushedEntryRef.current = true;
        lastPushedOverlayIdRef.current = activeOverlayId;
        pushOverlayHistoryEntry(sessionIdRef.current, activeOverlayId);
      } else if (lastPushedOverlayIdRef.current !== activeOverlayId) {
        // Direct overlay-to-overlay transition (e.g. PIN dialog -> Admin panel)
        lastPushedOverlayIdRef.current = activeOverlayId;
        replaceOverlayHistoryEntry(sessionIdRef.current, activeOverlayId);
      }
      return;
    }

    // All overlays closed programmatically (drag dismiss, backdrop, close button, Escape)
    if (hasPushedEntryRef.current) {
      hasPushedEntryRef.current = false;
      lastPushedOverlayIdRef.current = null;
      pendingBackCountRef.current += 1;
      window.history.back();
    }
  }, [activeOverlayId]);
}
