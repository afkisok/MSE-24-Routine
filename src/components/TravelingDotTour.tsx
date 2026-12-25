import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  type Transition,
} from 'motion/react';

export const ONBOARDING_SEEN_STORAGE_KEY = 'mse24_onboarding_seen';

export function hasSeenOnboardingTour(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(ONBOARDING_SEEN_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markOnboardingTourSeen(): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ONBOARDING_SEEN_STORAGE_KEY, 'true');
    }
  } catch {
    // Ignore storage write errors in restricted browsing modes
  }
}

export interface HomeDotViewportRect {
  x: number;
  y: number;
  bottom: number;
  size?: number;
}

interface TravelingDotTourProps {
  active: boolean;
  isDark: boolean;
  isClassModalOpen: boolean;
  getHomeDotViewport: () => HomeDotViewportRect | null;
  onComplete: (options?: { immediate?: boolean }) => void;
}

interface StopPlacement {
  mode: 'bottom-right' | 'center' | 'home';
  left?: number;
  right?: number;
  top: number;
  maxWidth: number;
  dotX: number;
  dotY: number;
  transformOrigin: string;
}

interface TouchdownRipple {
  id: number;
  x: number;
  y: number;
}

const TOUR_STOPS = [
  {
    id: 'hero-tile',
    primarySelector: '[data-tour-target="upcoming-row-2"]',
    fallbackSelector: '[data-tour-target="hero-tile"]',
    tertiarySelector: '[data-tour-target="at-a-glance"]',
    lead: 'Tap',
    rest: ' any class for room & faculty',
    text: 'Tap any class for room & faculty',
  },
  {
    id: 'routine-grid',
    primarySelector: '[data-tour-target="routine-grid"]',
    fallbackSelector: '[data-tour-target="schedule-section"]',
    tertiarySelector: null,
    lead: 'Swipe',
    rest: ' grid to view the full week',
    text: 'Swipe grid to view the full week',
  },
  {
    id: 'home-dot',
    primarySelector: null,
    fallbackSelector: null,
    tertiarySelector: null,
    lead: 'Hold',
    rest: ' this dot anytime to reach your CRs',
    text: 'Hold this dot anytime to reach your CRs',
  },
] as const;

const PILL_TAP_SPRING: Transition = { type: 'spring', stiffness: 460, damping: 26, mass: 0.65 };

export const TravelingDotTour: React.FC<TravelingDotTourProps> = ({
  active,
  isDark,
  isClassModalOpen,
  getHomeDotViewport,
  onComplete,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const pillRef = useRef<HTMLButtonElement | null>(null);

  const [stepIndex, setStepIndex] = useState<0 | 1 | 2>(0);
  const [isPillVisible, setIsPillVisible] = useState(false);
  const [placement, setPlacement] = useState<StopPlacement | null>(null);
  const [ripples, setRipples] = useState<TouchdownRipple[]>([]);
  const [dotSize, setDotSize] = useState<number>(5.6);

  const stepIndexRef = useRef<0 | 1 | 2>(0);
  const isPillVisibleRef = useRef(false);
  const isReturningRef = useRef(false);
  const pausedForClassModalRef = useRef(false);
  const hasTriggeredGridSwipeRef = useRef(false);
  const isMountedRef = useRef(true);
  const tourRunIdRef = useRef(0);
  const placementRef = useRef<StopPlacement | null>(null);
  const animControlsRef = useRef<Array<{ stop: () => void }>>([]);
  const timersRef = useRef<Set<number>>(new Set());
  const rippleIdRef = useRef(0);

  const getHomeDotRef = useRef(getHomeDotViewport);
  getHomeDotRef.current = getHomeDotViewport;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Live fixed-viewport coordinates for the traveling red dot
  const dotX = useMotionValue(0);
  const dotY = useMotionValue(0);
  const dotScaleX = useMotionValue(1);
  const dotScaleY = useMotionValue(1);
  const dotRotate = useMotionValue(0);
  const dotOpacity = useMotionValue(0);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
    return id;
  }, []);

  const stopAllAnimations = useCallback(() => {
    animControlsRef.current.forEach((ctrl) => ctrl.stop());
    animControlsRef.current = [];
  }, []);

  const clearPendingTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current.clear();
  }, []);

  const spawnTouchdownRipple = useCallback(
    (x: number, y: number) => {
      if (shouldReduceMotion) return;
      const id = ++rippleIdRef.current;
      setRipples((prev) => [...prev.slice(-3), { id, x, y }]);
      scheduleTimeout(() => {
        if (!isMountedRef.current) return;
        setRipples((prev) => prev.filter((item) => item.id !== id));
      }, 620);
    },
    [scheduleTimeout, shouldReduceMotion]
  );

  // Always check primarySelector FIRST so an ancestor fallback never shadows the inner target
  const findStopElement = useCallback((idx: 0 | 1 | 2): HTMLElement | null => {
    const stop = TOUR_STOPS[idx];
    if (!stop.primarySelector) return null;
    const primary = document.querySelector<HTMLElement>(stop.primarySelector);
    if (primary) return primary;
    if (stop.fallbackSelector) {
      const fallback = document.querySelector<HTMLElement>(stop.fallbackSelector);
      if (fallback) return fallback;
    }
    return stop.tertiarySelector
      ? document.querySelector<HTMLElement>(stop.tertiarySelector)
      : null;
  }, []);

  const computeDesiredScrollY = useCallback(
    (idx: 0 | 1 | 2): number => {
      const currentScrollY = window.scrollY || 0;
      const vh = window.innerHeight || 720;
      const maxScrollY = Math.max(0, document.documentElement.scrollHeight - vh);

      if (idx === 2) {
        return 0;
      }

      const targetEl = findStopElement(idx);
      if (!targetEl) return currentScrollY;

      const rect = targetEl.getBoundingClientRect();
      const docTop = rect.top + currentScrollY;
      const docBottom = rect.bottom + currentScrollY;

      if (idx === 0) {
        // Keep the 2nd upcoming item row (below the At-a-Glance hero card) comfortably on-screen
        if (rect.top >= 48 && rect.bottom <= vh - 64) {
          return currentScrollY;
        }
        const desired = docBottom - Math.min(vh - 96, Math.max(200, vh * 0.58));
        return Math.max(0, Math.min(maxScrollY, Math.round(desired)));
      }

      // Step 2: Frame the Weekly Routine grid's top time header row comfortably in the upper-middle viewport
      const headerCenterViewportY = rect.top + 22;
      if (headerCenterViewportY >= 84 && headerCenterViewportY <= vh - 190) {
        return currentScrollY;
      }
      const docHeaderCenter = docTop + 22;
      const desired = docHeaderCenter - Math.round(vh * 0.3);
      return Math.max(0, Math.min(maxScrollY, Math.round(desired)));
    },
    [findStopElement]
  );

  const computePlacementForStop = useCallback(
    (idx: 0 | 1 | 2, plannedScrollY: number): StopPlacement | null => {
      const currentScrollY = window.scrollY || 0;
      const scrollDelta = plannedScrollY - currentScrollY;
      const vw = window.innerWidth || 390;
      const vh = window.innerHeight || 720;
      const sideMargin = vw < 420 ? 12 : 16;
      const maxWidth = Math.max(180, vw - sideMargin * 2);

      if (idx === 2) {
        const home = getHomeDotRef.current();
        if (!home) return null;
        const homeX = home.x;
        const homeY = home.y - scrollDelta;
        const homeBottom = home.bottom - scrollDelta;
        const estWidth = Math.min(maxWidth, 248);
        const pillLeft = Math.max(
          sideMargin,
          Math.min(Math.round(homeX - estWidth + 24), vw - estWidth - sideMargin)
        );
        const pillTop = Math.max(16, Math.min(Math.round(homeBottom + 10), vh - 60));
        const originX = Math.max(16, Math.min(estWidth - 16, Math.round(homeX - pillLeft)));
        const originY = Math.round(homeY - pillTop);
        return {
          mode: 'home',
          left: pillLeft,
          top: pillTop,
          maxWidth,
          dotX: homeX,
          dotY: homeY,
          transformOrigin: `${originX}px ${originY}px`,
        };
      }

      const targetEl = findStopElement(idx);
      if (!targetEl) {
        const home = getHomeDotRef.current();
        if (!home) return null;
        const fallbackLeft = Math.max(sideMargin, Math.min(home.x - 18, vw - 240 - sideMargin));
        const fallbackTop = Math.max(16, Math.min(home.bottom + 12, vh - 60));
        return {
          mode: 'home',
          left: fallbackLeft,
          top: fallbackTop,
          maxWidth,
          dotX: fallbackLeft + 18,
          dotY: fallbackTop + 17,
          transformOrigin: '18px 17px',
        };
      }

      const rect = targetEl.getBoundingClientRect();
      const finalTop = rect.top - scrollDelta;
      const finalBottom = rect.bottom - scrollDelta;

      if (idx === 0) {
        // Step 1: Center horizontally over the 2nd upcoming item row (on the warm background surface
        // below the white At-a-Glance card), or cleanly below the hero card if no 2nd row exists
        const isSecondUpcomingRow = targetEl.dataset.tourTarget === 'upcoming-row-2';
        const rowCenterX = Math.max(
          sideMargin + 90,
          Math.min(vw - sideMargin - 90, Math.round(rect.left + rect.width / 2))
        );
        const rawCenterY = isSecondUpcomingRow
          ? finalTop + rect.height / 2
          : finalBottom + 24;
        const rowCenterY = Math.max(56, Math.min(vh - 56, Math.round(rawCenterY)));
        return {
          mode: 'center',
          left: rowCenterX,
          top: rowCenterY - 17,
          maxWidth,
          dotX: rowCenterX,
          dotY: rowCenterY,
          transformOrigin: '50% 50%',
        };
      }

      // Step 2: Center horizontally over the grid's top 44px (h-11) time header row
      const gridCenterX = Math.max(
        sideMargin + 90,
        Math.min(vw - sideMargin - 90, Math.round(rect.left + rect.width / 2))
      );
      const headerCenterY = Math.max(
        56,
        Math.min(vh - 56, Math.round(finalTop + 22))
      );
      return {
        mode: 'center',
        left: gridCenterX,
        top: headerCenterY - 17,
        maxWidth,
        dotX: gridCenterX,
        dotY: headerCenterY,
        transformOrigin: '50% 50%',
      };
    },
    [findStopElement]
  );

  // Smooth curved quadratic-Bezier flight synchronized with optional vertical page auto-scroll
  const flyDotTo = useCallback(
    (
      from: { x: number; y: number },
      to: { x: number; y: number },
      targetScrollY: number,
      runId: number,
      onArrived: () => void,
      options?: { brisk?: boolean }
    ) => {
      stopAllAnimations();

      const startScrollY = window.scrollY || 0;
      const needsScroll = Math.abs(targetScrollY - startScrollY) > 2;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const dist = Math.hypot(dx, dy);

      if (shouldReduceMotion) {
        if (needsScroll) {
          window.scrollTo(0, targetScrollY);
        }
        dotX.jump(to.x);
        dotY.jump(to.y);
        dotScaleX.jump(1);
        dotScaleY.jump(1);
        dotRotate.jump(0);
        dotOpacity.jump(1);
        onArrived();
        return;
      }

      const baseDuration = options?.brisk
        ? Math.min(0.48, Math.max(0.32, 0.28 + dist * 0.00045))
        : Math.min(0.62, Math.max(0.42, 0.36 + dist * 0.00058));
      const flightDuration = needsScroll ? Math.max(baseDuration, 0.48) : baseDuration;

      // Graceful curved control point so even vertical flights arc organically
      const vw = window.innerWidth || 390;
      const isMostlyVertical = Math.abs(dx) < 90;
      const lateralBow = isMostlyVertical
        ? from.x > vw * 0.5
          ? -40
          : 44
        : Math.sign(dx) * Math.min(38, Math.abs(dx) * 0.16);
      const verticalLift = dy < 0 ? -30 : -18;

      const ctrlX = (from.x + to.x) / 2 + lateralBow;
      const ctrlY = (from.y + to.y) / 2 + verticalLift;

      dotX.jump(from.x);
      dotY.jump(from.y);
      dotOpacity.jump(1);
      dotScaleX.jump(1);
      dotScaleY.jump(1);
      dotRotate.jump(0);

      const controls: Array<{ stop: () => void }> = [];

      if (needsScroll) {
        controls.push(
          animate(startScrollY, targetScrollY, {
            duration: flightDuration,
            ease: [0.22, 1, 0.36, 1],
            onUpdate: (val) => {
              if (tourRunIdRef.current !== runId) return;
              window.scrollTo(0, val);
            },
          })
        );
      }

      const progressCtrl = animate(0, 1, {
        duration: flightDuration,
        ease: [0.24, 0.9, 0.32, 1],
        onUpdate: (t) => {
          if (tourRunIdRef.current !== runId) return;
          const inv = 1 - t;
          const x = inv * inv * from.x + 2 * inv * t * ctrlX + t * t * to.x;
          const y = inv * inv * from.y + 2 * inv * t * ctrlY + t * t * to.y;
          dotX.set(x);
          dotY.set(y);

          const vx = 2 * inv * (ctrlX - from.x) + 2 * t * (to.x - ctrlX);
          const vy = 2 * inv * (ctrlY - from.y) + 2 * t * (to.y - ctrlY);
          const speedCurve = Math.sin(t * Math.PI);
          const stretch = 1 + speedCurve * (dist > 40 ? 0.3 : 0.12);
          const squash = 1 - speedCurve * (dist > 40 ? 0.18 : 0.08);
          dotScaleX.set(stretch);
          dotScaleY.set(squash);
          if (Math.hypot(vx, vy) > 1) {
            dotRotate.set((Math.atan2(vy, vx) * 180) / Math.PI);
          }
        },
        onComplete: () => {
          if (tourRunIdRef.current !== runId || !isMountedRef.current) return;
          dotX.jump(to.x);
          dotY.jump(to.y);
          dotScaleX.jump(1);
          dotScaleY.jump(1);
          dotRotate.jump(0);
          onArrived();
        },
      });

      controls.push(progressCtrl);
      animControlsRef.current = controls;
    },
    [
      dotOpacity,
      dotRotate,
      dotScaleX,
      dotScaleY,
      dotX,
      dotY,
      shouldReduceMotion,
      stopAllAnimations,
    ]
  );

  const launchToStop = useCallback(
    (nextStep: 0 | 1 | 2, fromPoint: { x: number; y: number }, runId: number) => {
      const targetScrollY = computeDesiredScrollY(nextStep);
      const nextPlacement = computePlacementForStop(nextStep, targetScrollY);
      if (!nextPlacement) {
        onCompleteRef.current({ immediate: true });
        return;
      }

      stepIndexRef.current = nextStep;
      setStepIndex(nextStep);
      placementRef.current = nextPlacement;
      setPlacement(nextPlacement);
      isPillVisibleRef.current = false;
      setIsPillVisible(false);

      flyDotTo(
        fromPoint,
        { x: nextPlacement.dotX, y: nextPlacement.dotY },
        targetScrollY,
        runId,
        () => {
          if (tourRunIdRef.current !== runId || !isMountedRef.current) return;

          const freshPlacement = computePlacementForStop(nextStep, window.scrollY || 0);
          const resolved = freshPlacement ?? nextPlacement;
          placementRef.current = resolved;
          setPlacement(resolved);
          dotX.jump(resolved.dotX);
          dotY.jump(resolved.dotY);

          spawnTouchdownRipple(resolved.dotX, resolved.dotY);

          const openPillNow = () => {
            if (tourRunIdRef.current !== runId || !isMountedRef.current) return;
            isPillVisibleRef.current = true;
            setIsPillVisible(true);

            if (shouldReduceMotion) {
              dotOpacity.jump(0);
              return;
            }

            animControlsRef.current = [
              animate(dotScaleX, [1, 1.12, 0.25], {
                duration: 0.18,
                times: [0, 0.38, 1],
                ease: 'easeInOut',
              }),
              animate(dotScaleY, [1, 0.88, 0.25], {
                duration: 0.18,
                times: [0, 0.38, 1],
                ease: 'easeInOut',
              }),
              animate(dotOpacity, [1, 1, 0], {
                duration: 0.16,
                times: [0, 0.5, 1],
                ease: 'easeOut',
              }),
            ];
          };

          // On Step 3 (back home), pause a crisp beat so the user clearly sees the dot land at the headline
          if (nextStep === 2 && !shouldReduceMotion) {
            const latestHome = getHomeDotRef.current();
            if (latestHome?.size) {
              setDotSize(latestHome.size);
            }
            animControlsRef.current = [
              animate(dotScaleX, [1, 1.1, 0.96, 1], { duration: 0.16, ease: 'easeOut' }),
              animate(dotScaleY, [1, 0.9, 1.05, 1], { duration: 0.16, ease: 'easeOut' }),
            ];
            scheduleTimeout(openPillNow, 125);
          } else {
            openPillNow();
          }
        }
      );
    },
    [
      computeDesiredScrollY,
      computePlacementForStop,
      dotOpacity,
      dotScaleX,
      dotScaleY,
      dotX,
      dotY,
      flyDotTo,
      scheduleTimeout,
      shouldReduceMotion,
      spawnTouchdownRipple,
    ]
  );

  // Collapse current pill back into the traveling dot, then fly to the target step
  const collapseAndAdvanceTo = useCallback(
    (nextStep: 1 | 2) => {
      if (isReturningRef.current) return;

      const currentPlacement = placementRef.current;
      const fromPoint = currentPlacement
        ? { x: currentPlacement.dotX, y: currentPlacement.dotY }
        : { x: dotX.get(), y: dotY.get() };

      const runId = ++tourRunIdRef.current;
      clearPendingTimers();
      stopAllAnimations();
      isPillVisibleRef.current = false;
      setIsPillVisible(false);

      if (shouldReduceMotion) {
        launchToStop(nextStep, fromPoint, runId);
        return;
      }

      dotX.jump(fromPoint.x);
      dotY.jump(fromPoint.y);
      dotOpacity.jump(0);
      scheduleTimeout(() => {
        if (tourRunIdRef.current !== runId || !isMountedRef.current) return;
        dotOpacity.jump(1);
        dotScaleX.jump(1);
        dotScaleY.jump(1);
        launchToStop(nextStep, fromPoint, runId);
      }, 155);
    },
    [
      clearPendingTimers,
      dotOpacity,
      dotScaleX,
      dotScaleY,
      dotX,
      dotY,
      launchToStop,
      scheduleTimeout,
      shouldReduceMotion,
      stopAllAnimations,
    ]
  );

  // Dismiss cleanly: persist seen flag immediately, collapse pill, and fly dot back home
  const dismissAndFlyHome = useCallback(
    (options?: { fromStep3Complete?: boolean }) => {
      if (isReturningRef.current) return;
      isReturningRef.current = true;
      pausedForClassModalRef.current = false;
      markOnboardingTourSeen();
      const runId = ++tourRunIdRef.current;
      clearPendingTimers();
      stopAllAnimations();

      const wasPillOpen = isPillVisibleRef.current;
      const currentStep = stepIndexRef.current;
      const currentPlacement = placementRef.current;

      isPillVisibleRef.current = false;
      setIsPillVisible(false);

      // Already sitting right at home on Step 3 -> simply collapse pill back into the headline dot
      if (currentStep === 2 && (window.scrollY || 0) <= 6) {
        if (shouldReduceMotion) {
          dotOpacity.jump(0);
          onCompleteRef.current({ immediate: true });
          return;
        }
        scheduleTimeout(() => {
          if (tourRunIdRef.current !== runId || !isMountedRef.current) return;
          dotOpacity.jump(0);
          onCompleteRef.current({ immediate: false });
        }, options?.fromStep3Complete || wasPillOpen ? 195 : 0);
        return;
      }

      const startPoint =
        wasPillOpen && currentPlacement
          ? { x: currentPlacement.dotX, y: currentPlacement.dotY }
          : { x: dotX.get(), y: dotY.get() };

      const startReturnFlight = () => {
        if (tourRunIdRef.current !== runId || !isMountedRef.current) return;
        const home = getHomeDotRef.current();
        if (!home) {
          onCompleteRef.current({ immediate: true });
          return;
        }

        const currentScrollY = window.scrollY || 0;
        const targetScrollY = currentScrollY > 8 ? 0 : currentScrollY;
        const scrollDelta = targetScrollY - currentScrollY;
        const targetHome = {
          x: home.x,
          y: home.y - scrollDelta,
        };

        flyDotTo(
          startPoint,
          targetHome,
          targetScrollY,
          runId,
          () => {
            if (tourRunIdRef.current !== runId || !isMountedRef.current) return;
            dotOpacity.jump(0);
            onCompleteRef.current({ immediate: false });
          },
          { brisk: true }
        );
      };

      if (wasPillOpen && !shouldReduceMotion) {
        dotX.jump(startPoint.x);
        dotY.jump(startPoint.y);
        dotScaleX.jump(0.5);
        dotScaleY.jump(0.5);
        dotOpacity.jump(0);
        scheduleTimeout(() => {
          if (tourRunIdRef.current !== runId || !isMountedRef.current) return;
          dotOpacity.jump(1);
          dotScaleX.jump(1);
          dotScaleY.jump(1);
          startReturnFlight();
        }, 150);
      } else {
        startReturnFlight();
      }
    },
    [
      clearPendingTimers,
      dotOpacity,
      dotScaleX,
      dotScaleY,
      dotX,
      dotY,
      flyDotTo,
      scheduleTimeout,
      shouldReduceMotion,
      stopAllAnimations,
    ]
  );

  // Start tour whenever `active` flips to true
  useEffect(() => {
    if (!active) {
      tourRunIdRef.current += 1;
      isReturningRef.current = false;
      pausedForClassModalRef.current = false;
      hasTriggeredGridSwipeRef.current = false;
      isPillVisibleRef.current = false;
      setIsPillVisible(false);
      clearPendingTimers();
      stopAllAnimations();
      dotOpacity.jump(0);
      return;
    }

    isReturningRef.current = false;
    pausedForClassModalRef.current = false;
    hasTriggeredGridSwipeRef.current = false;
    const runId = ++tourRunIdRef.current;
    const home = getHomeDotRef.current();
    if (!home) {
      onCompleteRef.current({ immediate: true });
      return;
    }

    if (home.size) {
      setDotSize(home.size);
    }

    dotX.jump(home.x);
    dotY.jump(home.y);
    dotOpacity.jump(1);
    spawnTouchdownRipple(home.x, home.y);

    launchToStop(0, { x: home.x, y: home.y }, runId);

    return () => {
      tourRunIdRef.current += 1;
      clearPendingTimers();
      stopAllAnimations();
    };
  }, [
    active,
    clearPendingTimers,
    dotOpacity,
    dotX,
    dotY,
    launchToStop,
    spawnTouchdownRipple,
    stopAllAnimations,
  ]);

  // Smart Action Completion — Step 1:
  // If the user taps a class card during Step 1, pause/hide the pill while the class detail modal is open,
  // then automatically fly the dot to Step 2 as soon as they close the modal.
  useEffect(() => {
    if (!active) return;

    if (isClassModalOpen) {
      if (stepIndexRef.current === 0 && !isReturningRef.current) {
        pausedForClassModalRef.current = true;
        tourRunIdRef.current += 1;
        clearPendingTimers();
        stopAllAnimations();
        isPillVisibleRef.current = false;
        setIsPillVisible(false);
        dotOpacity.jump(0);
      } else if (!isReturningRef.current) {
        // Opening a modal during Step 2/3 cleanly ends the tour and marks onboarding as seen
        isReturningRef.current = true;
        markOnboardingTourSeen();
        clearPendingTimers();
        stopAllAnimations();
        isPillVisibleRef.current = false;
        setIsPillVisible(false);
        dotOpacity.jump(0);
        onCompleteRef.current({ immediate: true });
      }
      return;
    }

    if (pausedForClassModalRef.current && !isReturningRef.current) {
      pausedForClassModalRef.current = false;
      const runId = ++tourRunIdRef.current;
      clearPendingTimers();
      stopAllAnimations();

      scheduleTimeout(() => {
        if (tourRunIdRef.current !== runId || !isMountedRef.current || isReturningRef.current) {
          return;
        }
        const liveStep1 = computePlacementForStop(0, window.scrollY || 0) ?? placementRef.current;
        const fromPoint = liveStep1
          ? { x: liveStep1.dotX, y: liveStep1.dotY }
          : { x: dotX.get(), y: dotY.get() };

        dotX.jump(fromPoint.x);
        dotY.jump(fromPoint.y);
        dotOpacity.jump(1);
        dotScaleX.jump(1);
        dotScaleY.jump(1);
        spawnTouchdownRipple(fromPoint.x, fromPoint.y);
        launchToStop(1, fromPoint, runId);
      }, shouldReduceMotion ? 40 : 230);
    }
  }, [
    active,
    clearPendingTimers,
    computePlacementForStop,
    dotOpacity,
    dotScaleX,
    dotScaleY,
    dotX,
    dotY,
    isClassModalOpen,
    launchToStop,
    scheduleTimeout,
    shouldReduceMotion,
    spawnTouchdownRipple,
    stopAllAnimations,
  ]);

  // Smart Action Completion — Step 2:
  // If the user horizontally scrolls/swipes the Weekly Routine grid during Step 2,
  // wait 400ms and automatically fly the dot back home to Step 3.
  useEffect(() => {
    if (!active || stepIndex !== 1 || !isPillVisible) return;
    const scroller = document.querySelector<HTMLElement>('[data-tour-grid-scroller="true"]');
    if (!scroller) return;

    hasTriggeredGridSwipeRef.current = false;
    const initialScrollLeft = scroller.scrollLeft;

    const handleGridHorizontalScroll = () => {
      if (
        hasTriggeredGridSwipeRef.current ||
        isReturningRef.current ||
        stepIndexRef.current !== 1
      ) {
        return;
      }
      if (Math.abs(scroller.scrollLeft - initialScrollLeft) < 12) {
        return;
      }

      hasTriggeredGridSwipeRef.current = true;
      scroller.removeEventListener('scroll', handleGridHorizontalScroll);

      const expectedRunId = tourRunIdRef.current;
      scheduleTimeout(() => {
        if (
          tourRunIdRef.current !== expectedRunId ||
          !isMountedRef.current ||
          isReturningRef.current ||
          stepIndexRef.current !== 1
        ) {
          return;
        }
        collapseAndAdvanceTo(2);
      }, 400);
    };

    scroller.addEventListener('scroll', handleGridHorizontalScroll, { passive: true });
    return () => {
      scroller.removeEventListener('scroll', handleGridHorizontalScroll);
    };
  }, [active, stepIndex, isPillVisible, collapseAndAdvanceTo, scheduleTimeout]);

  // Keep open pill cleanly aligned to its target on resize or subtle wheel scroll
  useEffect(() => {
    if (!active || !isPillVisible) return;
    let rafId: number | null = null;
    const syncPosition = () => {
      rafId = null;
      if (!isPillVisibleRef.current || isReturningRef.current) return;
      const updated = computePlacementForStop(stepIndexRef.current, window.scrollY || 0);
      if (updated) {
        placementRef.current = updated;
        setPlacement(updated);
      }
    };
    const handleReposition = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(syncPosition);
      }
    };
    window.addEventListener('resize', handleReposition, { passive: true });
    window.addEventListener('scroll', handleReposition, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition);
    };
  }, [active, isPillVisible, computePlacementForStop]);

  // Dismiss immediately when tapping anywhere outside — while allowing smart actions on Step 1 & Step 2
  useEffect(() => {
    if (!active) return;

    const handleOutsidePointerDown = (e: PointerEvent) => {
      if (isReturningRef.current || pausedForClassModalRef.current) return;
      const targetNode = e.target as Node | null;
      if (pillRef.current && targetNode && pillRef.current.contains(targetNode)) {
        return;
      }

      const targetEl = e.target instanceof HTMLElement ? e.target : null;

      // Step 1 smart action: let taps on any class card open the detail modal normally
      if (stepIndexRef.current === 0 && targetEl?.closest('[data-tour-class-card="true"]')) {
        return;
      }

      // Step 2 smart action: let touches/swipes on the Weekly Routine grid scroll horizontally
      if (stepIndexRef.current === 1 && targetEl?.closest('[data-tour-target="routine-grid"]')) {
        return;
      }

      dismissAndFlyHome();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pausedForClassModalRef.current) {
        dismissAndFlyHome();
      }
    };

    document.addEventListener('pointerdown', handleOutsidePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [active, dismissAndFlyHome]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearPendingTimers();
      stopAllAnimations();
    };
  }, [clearPendingTimers, stopAllAnimations]);

  const handleAdvanceStep = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isReturningRef.current) return;

    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(8);
      }
    } catch {
      // Ignore unsupported haptic calls
    }

    const currentStep = stepIndexRef.current;
    if (currentStep >= 2) {
      dismissAndFlyHome({ fromStep3Complete: true });
      return;
    }

    collapseAndAdvanceTo((currentStep + 1) as 1 | 2);
  };

  if (!active || typeof document === 'undefined') return null;

  const accentHex = isDark ? '#E07862' : '#B4432C';
  const isLastStep = stepIndex === TOUR_STOPS.length - 1;
  const activeStop = TOUR_STOPS[stepIndex];

  const outerPositionStyle: React.CSSProperties | undefined = placement
    ? placement.mode === 'bottom-right'
      ? {
          right: placement.right,
          top: placement.top,
          maxWidth: placement.maxWidth,
        }
      : placement.mode === 'center'
      ? {
          left: placement.left,
          top: placement.top,
          maxWidth: placement.maxWidth,
        }
      : {
          left: placement.left,
          top: placement.top,
          maxWidth: placement.maxWidth,
        }
    : undefined;

  return createPortal(
    <div
      className="fixed inset-0 z-[35] pointer-events-none overflow-hidden"
      aria-live="polite"
    >
      {/* Touchdown ripples */}
      {ripples.map((ripple) => (
        <motion.span
          key={ripple.id}
          aria-hidden="true"
          initial={{ scale: 0.4, opacity: isDark ? 0.55 : 0.42 }}
          animate={{ scale: 2.4, opacity: 0 }}
          transition={{ duration: 0.54, ease: [0.22, 1, 0.36, 1] }}
          style={{
            left: ripple.x - 8,
            top: ripple.y - 8,
            borderColor: accentHex,
          }}
          className="fixed w-4 h-4 rounded-full border-[1.5px] will-change-transform"
        />
      ))}

      {/* Traveling Red Period Dot — dynamically sized to match the resting headline period */}
      <motion.span
        aria-hidden="true"
        style={{
          x: dotX,
          y: dotY,
          scaleX: dotScaleX,
          scaleY: dotScaleY,
          rotate: dotRotate,
          opacity: dotOpacity,
          width: dotSize,
          height: dotSize,
          marginLeft: -dotSize / 2,
          marginTop: -dotSize / 2,
          backgroundColor: accentHex,
        }}
        className="fixed left-0 top-0 rounded-full will-change-transform"
      />

      {/* Morphing Native-Surface Floating Capsule Pill */}
      <AnimatePresence>
        {isPillVisible && placement && (
          <motion.div
            key={`tour-pill-pos-${activeStop.id}`}
            style={{
              ...outerPositionStyle,
              transformOrigin: placement.transformOrigin,
            }}
            initial={
              shouldReduceMotion
                ? {
                    opacity: 0,
                    x: placement.mode === 'center' ? '-50%' : 0,
                  }
                : {
                    opacity: 0,
                    x: placement.mode === 'center' ? '-50%' : 0,
                    scaleX: 0.08,
                    scaleY: 0.2,
                  }
            }
            animate={
              shouldReduceMotion
                ? {
                    opacity: 1,
                    x: placement.mode === 'center' ? '-50%' : 0,
                    transition: { duration: 0.18 },
                  }
                : {
                    opacity: 1,
                    x: placement.mode === 'center' ? '-50%' : 0,
                    scaleX: 1,
                    scaleY: 1,
                    transition: {
                      scaleX: { type: 'spring', stiffness: 335, damping: 20, mass: 0.74 },
                      scaleY: { type: 'spring', stiffness: 365, damping: 21, mass: 0.72 },
                      opacity: { duration: 0.16, ease: 'easeOut' },
                    },
                  }
            }
            exit={
              shouldReduceMotion
                ? {
                    opacity: 0,
                    x: placement.mode === 'center' ? '-50%' : 0,
                    transition: { duration: 0.14 },
                  }
                : {
                    opacity: [1, 1, 0],
                    x: placement.mode === 'center' ? '-50%' : 0,
                    scaleX: [1, 1.03, 0.07],
                    scaleY: [1, 1.05, 0.16],
                    transition: {
                      duration: 0.24,
                      times: [0, 0.22, 1],
                      ease: ['easeOut', [0.55, 0.04, 0.78, 0.22]],
                    },
                  }
            }
            className="fixed z-10 pointer-events-auto font-sans will-change-transform"
          >
            <motion.button
              ref={pillRef}
              type="button"
              onClick={handleAdvanceStep}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.965 }}
              transition={PILL_TAP_SPRING}
              aria-label={`Tip ${stepIndex + 1} of ${TOUR_STOPS.length}: ${activeStop.text}. ${
                isLastStep ? 'Tap to finish.' : 'Tap for next.'
              }`}
              className={`relative overflow-hidden rounded-full px-4 py-2.5 inline-flex items-center gap-2 text-left cursor-pointer select-none border-0 outline-none transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                isDark
                  ? 'bg-[#2A2825] text-stone-100 shadow-[0_2px_8px_rgba(0,0,0,0.3),0_10px_26px_-4px_rgba(0,0,0,0.48),0_24px_48px_-10px_rgba(0,0,0,0.52)] hover:bg-[#33302D] focus-visible:ring-[#E07862]/60'
                  : 'bg-[#FFFDFB] text-stone-900 shadow-[0_2px_6px_rgba(42,26,20,0.04),0_10px_24px_-4px_rgba(42,26,20,0.09),0_22px_44px_-10px_rgba(42,26,20,0.12)] hover:bg-[#FAF3EC] focus-visible:ring-[#B4432C]/50'
              }`}
            >
              {/* Soft crimson morph shimmer as the dot inflates into the capsule */}
              {!shouldReduceMotion && (
                <motion.span
                  aria-hidden="true"
                  initial={{ opacity: isDark ? 0.26 : 0.16 }}
                  animate={{ opacity: 0 }}
                  transition={{ duration: 0.38, ease: 'easeOut' }}
                  style={{ backgroundColor: accentHex }}
                  className="pointer-events-none absolute inset-0 rounded-full"
                />
              )}

              <span
                className={`relative z-10 text-[13.5px] font-medium leading-[1.3] whitespace-nowrap ${
                  isDark ? 'text-stone-100' : 'text-stone-800'
                }`}
              >
                <span className="font-bold" style={{ color: accentHex }}>
                  {activeStop.lead}
                </span>
                {activeStop.rest}
              </span>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
};
