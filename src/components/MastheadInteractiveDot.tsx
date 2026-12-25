import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
  type Transition,
} from 'motion/react';
import {
  TravelingDotTour,
  hasSeenOnboardingTour,
  markOnboardingTourSeen,
  type HomeDotViewportRect,
} from './TravelingDotTour';

interface BurstParticle {
  id: number;
  angleDeg: number;
  distance: number;
  size: number;
  delay: number;
}

interface BurstEffect {
  id: number;
  stage: 1 | 2 | 3;
  particles: BurstParticle[];
  subtle?: boolean;
}

interface MastheadInteractiveDotProps {
  variant: 'period' | 'question';
  crimsonTextClass: string;
  isDark: boolean;
  startupDelay?: number;
  anchorX: number | null;
  anchorY: number | null;
  headingWidth?: number | null;
  anchorHeight?: number | null;
  flightKey: string;
  hookY?: MotionValue<number>;
  hookRotate?: MotionValue<number>;
  hookScale?: MotionValue<number>;
  onLongPress?: () => void;
  isClassModalOpen?: boolean;
}

const LONG_PRESS_DURATION_MS = 600;
const LONG_PRESS_VISUAL_DELAY_MS = 135;
const LONG_PRESS_MOVE_TOLERANCE_PX = 20;
const LONG_PRESS_SCROLL_TOLERANCE_PX = 4;
const TOUCH_QUICK_TAP_MAX_MS = 280;
const STARTUP_TOUR_DELAY_MS = 560;

const MAGNETIC_SPRING = { stiffness: 220, damping: 20, mass: 0.65 } as const;
const PRESS_SPRING: Transition = { type: 'spring', stiffness: 340, damping: 22, mass: 0.75 };
const SETTLE_SPRING: Transition = { type: 'spring', stiffness: 260, damping: 21, mass: 0.82 };

function createBurstParticles(burstId: number, stage: 1 | 2 | 3): BurstParticle[] {
  if (stage === 1) return [];
  const count = stage === 2 ? 3 : 5;
  const baseOffset = (burstId * 47) % 360;
  return Array.from({ length: count }, (_, idx) => {
    const spread = 360 / count;
    const jitter = ((burstId * 19 + idx * 31) % 24) - 12;
    return {
      id: idx,
      angleDeg: baseOffset + idx * spread + jitter,
      distance: stage === 3 ? 17 + (idx % 3) * 4 : 12 + (idx % 2) * 3,
      size: stage === 3 ? (idx % 2 === 0 ? 4 : 3) : 3,
      delay: idx * 0.015,
    };
  });
}

export const MastheadInteractiveDot: React.FC<MastheadInteractiveDotProps> = ({
  variant,
  crimsonTextClass,
  isDark,
  startupDelay = 0.21,
  anchorX,
  anchorY,
  flightKey,
  hookY: externalHookY,
  hookRotate: externalHookRotate,
  hookScale: externalHookScale,
  onLongPress,
  isClassModalOpen = false,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const hitBoxRef = useRef<HTMLButtonElement | null>(null);
  const dotCenterRef = useRef<HTMLSpanElement | null>(null);

  const [isHovered, setIsHovered] = useState(false);
  const [bursts, setBursts] = useState<BurstEffect[]>([]);
  const [isTourActive, setIsTourActive] = useState(false);
  const [isHoldingVisual, setIsHoldingVisual] = useState(false);

  const mountTimeRef = useRef<number>(Date.now());
  const isTourActiveRef = useRef(false);
  const hasScheduledStartupTourRef = useRef(false);
  const startupTourTimerRef = useRef<number | null>(null);

  const isHoveredRef = useRef(false);
  const isPressedRef = useRef(false);
  const isAnimatingTapRef = useRef(false);
  const isFlyingRef = useRef(false);
  const hasInteractedRef = useRef(false);
  const hasPositionedRef = useRef(false);
  const lastFlightKeyRef = useRef<string | null>(null);
  const latestAnchorRef = useRef<{ x: number; y: number } | null>(null);
  const comboRef = useRef(0);
  const comboResetTimerRef = useRef<number | null>(null);
  const rippleTimerRef = useRef<number | null>(null);
  const burstTimersRef = useRef<Set<number>>(new Set());
  const burstCounterRef = useRef(0);
  const flightIdRef = useRef(0);
  const switchFlightCountRef = useRef(0);
  const animControlsRef = useRef<Array<{ stop: () => void }>>([]);

  // Long-press state tracking
  const holdStartPosRef = useRef<{
    x: number;
    y: number;
    startTime: number;
    scrollX: number;
    scrollY: number;
    pointerId?: number;
    touchId?: number;
    isTouch: boolean;
  } | null>(null);
  const holdVisualTimerRef = useRef<number | null>(null);
  const holdTriggerTimerRef = useRef<number | null>(null);
  const holdTriggeredRef = useRef(false);
  const holdCancelledByMoveRef = useRef(false);
  const isHoldingVisualRef = useRef(false);
  const suppressClickUntilRef = useRef(0);
  const ignorePointerUntilRef = useRef(0);
  const holdListenersCleanupRef = useRef<(() => void) | null>(null);
  const onLongPressRef = useRef(onLongPress);
  onLongPressRef.current = onLongPress;

  const isLongPressEnabled = Boolean(onLongPress);
  const initialDropY = variant === 'period' ? -26 : -14;

  // Persistent container coordinates inside <h1> (drives playful flight across masthead switches)
  const posX = useMotionValue(anchorX ?? 0);
  const posY = useMotionValue(anchorY ?? 0);

  // Core local dot motion values (never remounted, always interruptible)
  const dotOpacity = useMotionValue(0);
  const dotX = useMotionValue(0);
  const dotY = useMotionValue(shouldReduceMotion ? 0 : initialDropY);
  const dotScaleX = useMotionValue(shouldReduceMotion ? 1 : 0.74);
  const dotScaleY = useMotionValue(shouldReduceMotion ? 1 : 1.3);
  const dotRotate = useMotionValue(0);

  // Magnetic pointer offset (additive via useTransform so hover never fights bounce)
  const rawPointerX = useMotionValue(0);
  const rawPointerY = useMotionValue(0);
  const magX = useSpring(rawPointerX, MAGNETIC_SPRING);
  const magY = useSpring(rawPointerY, MAGNETIC_SPRING);
  const magRotate = useTransform(magX, [-5, 5], [-8, 8]);

  const combinedX = useTransform([dotX, magX], ([dx, mx]: number[]) => dx + mx);
  const combinedY = useTransform([dotY, magY], ([dy, my]: number[]) => dy + my);
  const combinedRotate = useTransform(
    [dotRotate, magRotate],
    ([dr, mr]: number[]) => dr + mr
  );

  // Sympathetic upper-hook recoil for `?` variant (shared with Header's inline `?` curve)
  const fallbackHookY = useMotionValue(0);
  const fallbackHookRotate = useMotionValue(0);
  const fallbackHookScale = useMotionValue(1);
  const hookY = externalHookY ?? fallbackHookY;
  const hookRotate = externalHookRotate ?? fallbackHookRotate;
  const hookScale = externalHookScale ?? fallbackHookScale;

  const stopDotAnimations = useCallback(() => {
    if (rippleTimerRef.current !== null) {
      window.clearTimeout(rippleTimerRef.current);
      rippleTimerRef.current = null;
    }
    animControlsRef.current.forEach((ctrl) => ctrl.stop());
    animControlsRef.current = [];
  }, []);

  const pushControls = useCallback((...controls: Array<{ stop: () => void }>) => {
    animControlsRef.current.push(...controls);
  }, []);

  const clearHoldTracking = useCallback(() => {
    if (holdVisualTimerRef.current !== null) {
      window.clearTimeout(holdVisualTimerRef.current);
      holdVisualTimerRef.current = null;
    }
    if (holdTriggerTimerRef.current !== null) {
      window.clearTimeout(holdTriggerTimerRef.current);
      holdTriggerTimerRef.current = null;
    }
    if (holdListenersCleanupRef.current) {
      holdListenersCleanupRef.current();
      holdListenersCleanupRef.current = null;
    }
    holdStartPosRef.current = null;
    if (isHoldingVisualRef.current) {
      isHoldingVisualRef.current = false;
      setIsHoldingVisual(false);
    }
  }, []);

  const spawnBurst = useCallback((stage: 1 | 2 | 3, subtle = false) => {
    const id = ++burstCounterRef.current;
    const particles = subtle ? [] : createBurstParticles(id, stage);
    setBursts((prev) => [...prev.slice(-3), { id, stage, particles, subtle }]);
    const timerId = window.setTimeout(() => {
      burstTimersRef.current.delete(timerId);
      setBursts((prev) => prev.filter((item) => item.id !== id));
    }, 720);
    burstTimersRef.current.add(timerId);
  }, []);

  const getHomeDotViewport = useCallback((): HomeDotViewportRect | null => {
    const centerEl = dotCenterRef.current;
    const btnEl = hitBoxRef.current;
    if (!centerEl || !btnEl) return null;
    const centerRect = centerEl.getBoundingClientRect();
    const btnRect = btnEl.getBoundingClientRect();

    let exactY = centerRect.top;
    let exactSize = 5.6;
    try {
      const style = window.getComputedStyle(btnEl);
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const metrics = ctx.measureText('.');
        const fontAscent = metrics.fontBoundingBoxAscent;
        const fontDescent = metrics.fontBoundingBoxDescent;
        const glyphAscent = metrics.actualBoundingBoxAscent;
        const glyphDescent = metrics.actualBoundingBoxDescent;
        const glyphLeft = metrics.actualBoundingBoxLeft;
        const glyphRight = metrics.actualBoundingBoxRight;
        if (
          Number.isFinite(fontAscent) &&
          Number.isFinite(fontDescent) &&
          Number.isFinite(glyphAscent) &&
          Number.isFinite(glyphDescent) &&
          fontAscent + fontDescent > 0
        ) {
          const halfLeading = (btnRect.height - (fontAscent + fontDescent)) / 2;
          const baselineY = btnRect.top + halfLeading + fontAscent;
          const glyphTopY = baselineY - glyphAscent;
          const glyphBottomY = baselineY + glyphDescent;
          exactY = (glyphTopY + glyphBottomY) / 2;

          const glyphHeight = glyphAscent + glyphDescent;
          const glyphWidth =
            Number.isFinite(glyphLeft) && Number.isFinite(glyphRight)
              ? glyphLeft + glyphRight
              : glyphHeight;
          const measuredDiameter = (glyphHeight + glyphWidth) / 2;
          if (measuredDiameter > 0) {
            exactSize = Math.max(4.4, Math.min(7.2, Number(measuredDiameter.toFixed(2))));
          }
        }
      }
    } catch {
      // Fallback to dotCenterRef vertical center & default diameter
    }

    return {
      x: centerRect.left,
      y: exactY,
      bottom: btnRect.bottom,
      size: exactSize,
    };
  }, []);

  const handleTourComplete = useCallback(
    (options?: { immediate?: boolean }) => {
      isTourActiveRef.current = false;
      setIsTourActive(false);
      markOnboardingTourSeen();

      stopDotAnimations();
      dotOpacity.jump(1);
      dotX.jump(0);

      if (options?.immediate || shouldReduceMotion) {
        dotY.jump(0);
        dotScaleX.jump(1);
        dotScaleY.jump(1);
        dotRotate.jump(0);
        return;
      }

      // Playful landing rebound as the traveling dot clicks back into the headline
      dotY.jump(0);
      dotScaleX.jump(0.38);
      dotScaleY.jump(0.38);
      dotRotate.jump(-9);
      spawnBurst(1, true);

      const restScale = isHoveredRef.current ? 1.18 : 1;
      const controls: Array<{ stop: () => void }> = [
        animate(dotY, [0, -4.6, 0.7, -1.2, 0], {
          duration: 0.48,
          times: [0, 0.34, 0.64, 0.82, 1],
          ease: ['easeOut', 'easeIn', 'easeOut', 'easeIn'],
        }),
        animate(dotScaleX, [0.38, 1.32, 0.88, 1.08, restScale], {
          duration: 0.48,
          times: [0, 0.32, 0.6, 0.82, 1],
          ease: 'easeInOut',
        }),
        animate(dotScaleY, [0.38, 0.74, 1.18, 0.93, restScale], {
          duration: 0.48,
          times: [0, 0.32, 0.6, 0.82, 1],
          ease: 'easeInOut',
        }),
        animate(dotRotate, [-9, 5, -2, 0], {
          duration: 0.46,
          times: [0, 0.4, 0.74, 1],
          ease: 'easeInOut',
        }),
      ];

      if (variant === 'question') {
        controls.push(
          animate(hookY, [0, -2.2, 0.4, 0], {
            duration: 0.42,
            times: [0, 0.35, 0.72, 1],
            ease: 'easeInOut',
          }),
          animate(hookRotate, [0, 4, -1.2, 0], {
            duration: 0.44,
            times: [0, 0.36, 0.74, 1],
            ease: 'easeInOut',
          })
        );
      }

      pushControls(...controls);
    },
    [
      dotOpacity,
      dotRotate,
      dotScaleX,
      dotScaleY,
      dotX,
      dotY,
      hookRotate,
      hookY,
      pushControls,
      shouldReduceMotion,
      spawnBurst,
      stopDotAnimations,
      variant,
    ]
  );

  // Detach and launch the 3-step spatial Traveling Dot Tour once for new visitors (~0.55s after load)
  useEffect(() => {
    if (anchorX === null || anchorY === null) return;
    if (hasScheduledStartupTourRef.current) return;
    hasScheduledStartupTourRef.current = true;

    if (hasSeenOnboardingTour()) {
      return;
    }

    const elapsedSinceMount = Date.now() - mountTimeRef.current;
    const waitMs = Math.max(120, STARTUP_TOUR_DELAY_MS - elapsedSinceMount);

    startupTourTimerRef.current = window.setTimeout(() => {
      startupTourTimerRef.current = null;
      if (
        hasSeenOnboardingTour() ||
        hasInteractedRef.current ||
        isFlyingRef.current ||
        isPressedRef.current
      ) {
        return;
      }

      stopDotAnimations();
      rawPointerX.set(0);
      rawPointerY.set(0);
      dotX.jump(0);
      dotY.jump(0);
      dotScaleX.jump(1);
      dotScaleY.jump(1);
      dotRotate.jump(0);
      dotOpacity.jump(0);

      isTourActiveRef.current = true;
      setIsTourActive(true);
    }, waitMs);
  }, [
    anchorX,
    anchorY,
    dotOpacity,
    dotRotate,
    dotScaleX,
    dotScaleY,
    dotX,
    dotY,
    rawPointerX,
    rawPointerY,
    stopDotAnimations,
  ]);

  // Synchronously position on first measurement, launch cold startup drop-in,
  // silently re-anchor on resize/font load, and playfully fly across on masthead switches
  useLayoutEffect(() => {
    if (anchorX === null || anchorY === null) return;
    latestAnchorRef.current = { x: anchorX, y: anchorY };

    // 1. First layout measurement -> place at anchor and play cold startup drop-in
    if (!hasPositionedRef.current) {
      hasPositionedRef.current = true;
      lastFlightKeyRef.current = flightKey;
      posX.jump(anchorX);
      posY.jump(anchorY);

      if (shouldReduceMotion) {
        dotOpacity.jump(1);
        dotX.jump(0);
        dotY.jump(0);
        dotScaleX.jump(1);
        dotScaleY.jump(1);
        dotRotate.jump(0);
        hookY.jump(0);
        hookRotate.jump(0);
        hookScale.jump(1);
        return;
      }

      const flightId = ++flightIdRef.current;
      const isPeriod = variant === 'period';
      const dropFromY = isPeriod ? -26 : -14;
      const hop1Y = isPeriod ? -11 : -6.5;
      const hop2Y = isPeriod ? -3.2 : -1.8;
      const totalDuration = 0.88;
      const impactTimeSec = startupDelay + totalDuration * 0.28;

      dotOpacity.jump(0);
      dotX.jump(0);
      dotY.jump(dropFromY);
      dotScaleX.jump(0.74);
      dotScaleY.jump(1.3);
      dotRotate.jump(-10);

      const cOpacity = animate(dotOpacity, 1, {
        duration: 0.22,
        delay: startupDelay,
        ease: [0.22, 1, 0.36, 1],
      });
      const cY = animate(dotY, [dropFromY, 0.9, hop1Y, 0.3, hop2Y, 0], {
        duration: totalDuration,
        delay: startupDelay,
        times: [0, 0.28, 0.52, 0.72, 0.86, 1],
        ease: ['easeIn', 'easeOut', 'easeIn', 'easeOut', 'easeIn'],
      });
      const cSx = animate(dotScaleX, [0.74, 1.34, 0.84, 1.15, 0.95, 1], {
        duration: totalDuration,
        delay: startupDelay,
        times: [0, 0.28, 0.52, 0.72, 0.86, 1],
        ease: 'easeInOut',
      });
      const cSy = animate(dotScaleY, [1.3, 0.68, 1.22, 0.86, 1.07, 1], {
        duration: totalDuration,
        delay: startupDelay,
        times: [0, 0.28, 0.52, 0.72, 0.86, 1],
        ease: 'easeInOut',
      });
      const cRot = animate(dotRotate, [-10, 7, -5, 2.5, 0], {
        duration: totalDuration,
        delay: startupDelay,
        times: [0, 0.28, 0.56, 0.8, 1],
        ease: 'easeInOut',
      });

      const controls: Array<{ stop: () => void }> = [cOpacity, cY, cSx, cSy, cRot];

      if (!isPeriod) {
        const cHookY = animate(hookY, [0, -2.4, 0.4, 0], {
          duration: 0.44,
          delay: impactTimeSec,
          times: [0, 0.34, 0.72, 1],
          ease: 'easeInOut',
        });
        const cHookRot = animate(hookRotate, [0, 4.5, -1.6, 0], {
          duration: 0.46,
          delay: impactTimeSec,
          times: [0, 0.36, 0.74, 1],
          ease: 'easeInOut',
        });
        controls.push(cHookY, cHookRot);
      }

      pushControls(...controls);

      rippleTimerRef.current = window.setTimeout(() => {
        rippleTimerRef.current = null;
        if (flightIdRef.current === flightId && !hasInteractedRef.current && !isTourActiveRef.current) {
          spawnBurst(1, true);
        }
      }, Math.round(impactTimeSec * 1000));
      return;
    }

    // 2. Resize or font metric refinement (same mastheadKey) -> silently re-anchor without flying
    if (lastFlightKeyRef.current === flightKey) {
      if (!isFlyingRef.current) {
        posX.jump(anchorX);
        posY.jump(anchorY);
      }
      return;
    }

    // 3. Masthead switched -> cancel any active tour and launch the red dot in a parabolic arc
    if (isTourActiveRef.current) {
      isTourActiveRef.current = false;
      setIsTourActive(false);
    }
    clearHoldTracking();

    lastFlightKeyRef.current = flightKey;
    stopDotAnimations();

    // Fold any in-flight tap/drop offset into starting world position for zero-jump continuity
    const liveStartX = posX.get() + dotX.get();
    const liveStartY = posY.get() + dotY.get();
    posX.jump(liveStartX);
    posY.jump(liveStartY);
    dotX.jump(0);
    dotY.jump(0);
    dotOpacity.set(1);
    hookY.jump(0);
    hookRotate.jump(0);
    hookScale.jump(1);
    isAnimatingTapRef.current = false;

    if (shouldReduceMotion) {
      isFlyingRef.current = false;
      posX.jump(anchorX);
      posY.jump(anchorY);
      dotScaleX.jump(1);
      dotScaleY.jump(1);
      dotRotate.jump(0);
      return;
    }

    isFlyingRef.current = true;
    const flightId = ++flightIdRef.current;
    const switchCount = ++switchFlightCountRef.current;

    const dx = anchorX - liveStartX;
    const dy = anchorY - liveStartY;
    const distance = Math.hypot(dx, dy);
    const isShortHop = Math.abs(dx) < 8 && Math.abs(dy) < 4;
    const dir = Math.abs(dx) >= 2 ? (dx > 0 ? 1 : -1) : switchCount % 2 === 1 ? 1 : -1;

    // Composed parabolic arc that glides cleanly to the new position without feeling overly bouncy
    const arcHeight = isShortHop
      ? 14
      : Math.min(31, Math.max(16, 13 + Math.abs(dx) * 0.12));
    const peakY = Math.min(liveStartY, anchorY) - arcHeight;
    const reboundY = anchorY - (isShortHop ? 2.1 : 2.6);
    const flightDuration = isShortHop
      ? 0.5
      : Math.min(0.6, Math.max(0.52, 0.49 + distance * 0.0005));

    const startRot = (((dotRotate.get() % 360) + 540) % 360) - 180;
    dotRotate.jump(startRot);

    const restScale = isHoveredRef.current ? 1.18 : 1;

    const cPosX = isShortHop
      ? animate(
          posX,
          [liveStartX, liveStartX, liveStartX + dir * 3, anchorX, anchorX - dir * 0.5, anchorX],
          {
            duration: flightDuration,
            times: [0, 0.09, 0.4, 0.72, 0.87, 1],
            ease: ['easeOut', 'easeInOut', 'easeInOut', 'easeOut', 'easeInOut'],
          }
        )
      : animate(
          posX,
          [liveStartX, liveStartX - dir * 1.2, anchorX + dir * 1.1, anchorX, anchorX],
          {
            duration: flightDuration,
            times: [0, 0.09, 0.72, 0.87, 1],
            ease: ['easeOut', [0.22, 0.88, 0.36, 1], 'easeOut', 'easeInOut'],
          }
        );

    const cPosY = animate(
      posY,
      [liveStartY, liveStartY + 1, peakY, anchorY + 0.5, reboundY, anchorY],
      {
        duration: flightDuration,
        times: [0, 0.09, 0.4, 0.72, 0.86, 1],
        ease: ['easeOut', 'easeOut', 'easeIn', 'easeOut', 'easeIn'],
      }
    );

    const cSx = animate(
      dotScaleX,
      [1, 1.14, 0.9, 1.03, 0.92, 1.16, 0.97, restScale],
      {
        duration: flightDuration,
        times: [0, 0.09, 0.21, 0.4, 0.59, 0.72, 0.86, 1],
        ease: 'easeInOut',
      }
    );
    const cSy = animate(
      dotScaleY,
      [1, 0.88, 1.12, 1.03, 1.1, 0.86, 1.04, restScale],
      {
        duration: flightDuration,
        times: [0, 0.09, 0.21, 0.4, 0.59, 0.72, 0.86, 1],
        ease: 'easeInOut',
      }
    );

    const pitchDeg = isShortHop ? 7 : Math.min(14, 8 + Math.abs(dx) * 0.045);
    const cRot = animate(
      dotRotate,
      [startRot, dir * -5, dir * pitchDeg, dir * 2, dir * -pitchDeg * 0.65, dir * 2.5, 0],
      {
        duration: flightDuration,
        times: [0, 0.09, 0.23, 0.4, 0.59, 0.75, 1],
        ease: 'easeInOut',
      }
    );

    const controls: Array<{ stop: () => void }> = [cPosX, cPosY, cSx, cSy, cRot];

    const touchdownSec = flightDuration * 0.72;
    if (variant === 'question') {
      const cHookY = animate(hookY, [0, -1.6, 0.25, 0], {
        duration: 0.36,
        delay: touchdownSec,
        times: [0, 0.34, 0.72, 1],
        ease: 'easeInOut',
      });
      const cHookRot = animate(hookRotate, [0, dir * 3, dir * -1, 0], {
        duration: 0.38,
        delay: touchdownSec,
        times: [0, 0.36, 0.74, 1],
        ease: 'easeInOut',
      });
      controls.push(cHookY, cHookRot);
    }

    pushControls(...controls);

    rippleTimerRef.current = window.setTimeout(() => {
      rippleTimerRef.current = null;
      if (flightIdRef.current === flightId) {
        spawnBurst(1, true);
      }
    }, Math.round(touchdownSec * 1000));

    cPosY.then(() => {
      if (flightIdRef.current !== flightId) return;
      isFlyingRef.current = false;
      const latest = latestAnchorRef.current;
      if (latest) {
        posX.jump(latest.x);
        posY.jump(latest.y);
      }
    });
  }, [
    anchorX,
    anchorY,
    clearHoldTracking,
    dotOpacity,
    dotRotate,
    dotScaleX,
    dotScaleY,
    dotX,
    dotY,
    flightKey,
    hookRotate,
    hookScale,
    hookY,
    posX,
    posY,
    pushControls,
    shouldReduceMotion,
    spawnBurst,
    startupDelay,
    stopDotAnimations,
    variant,
  ]);

  useEffect(() => {
    const burstTimers = burstTimersRef.current;
    return () => {
      clearHoldTracking();
      stopDotAnimations();
      if (startupTourTimerRef.current !== null) {
        window.clearTimeout(startupTourTimerRef.current);
      }
      if (comboResetTimerRef.current !== null) {
        window.clearTimeout(comboResetTimerRef.current);
      }
      burstTimers.forEach((timerId) => window.clearTimeout(timerId));
      burstTimers.clear();
    };
  }, [clearHoldTracking, stopDotAnimations]);

  const settleDotToRest = useCallback(() => {
    stopDotAnimations();
    const restScale = isHoveredRef.current ? (shouldReduceMotion ? 1.14 : 1.18) : 1;
    if (shouldReduceMotion) {
      dotX.set(0);
      dotY.set(0);
      dotScaleX.set(restScale);
      dotScaleY.set(restScale);
      dotRotate.set(0);
      hookY.set(0);
      hookRotate.set(0);
      return;
    }
    pushControls(
      animate(dotX, 0, SETTLE_SPRING),
      animate(dotY, 0, SETTLE_SPRING),
      animate(dotScaleX, restScale, SETTLE_SPRING),
      animate(dotScaleY, restScale, SETTLE_SPRING),
      animate(dotRotate, 0, SETTLE_SPRING),
      animate(hookY, 0, SETTLE_SPRING),
      animate(hookRotate, 0, SETTLE_SPRING)
    );
  }, [
    dotRotate,
    dotScaleX,
    dotScaleY,
    dotX,
    dotY,
    hookRotate,
    hookY,
    pushControls,
    shouldReduceMotion,
    stopDotAnimations,
  ]);

  const triggerPlayfulLaunch = useCallback(() => {
    hasInteractedRef.current = true;
    isPressedRef.current = false;
    isFlyingRef.current = false;

    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(12);
      }
    } catch {
      // Ignore unsupported haptic calls
    }

    if (comboResetTimerRef.current !== null) {
      window.clearTimeout(comboResetTimerRef.current);
    }
    comboRef.current += 1;
    const tapIndex = comboRef.current;
    const stage: 1 | 2 | 3 = tapIndex % 3 === 1 ? 1 : tapIndex % 3 === 2 ? 2 : 3;

    comboResetTimerRef.current = window.setTimeout(() => {
      comboRef.current = 0;
      comboResetTimerRef.current = null;
    }, 1750);

    stopDotAnimations();
    dotOpacity.set(1);

    const latest = latestAnchorRef.current;
    if (latest) {
      pushControls(
        animate(posX, latest.x, SETTLE_SPRING),
        animate(posY, latest.y, SETTLE_SPRING)
      );
    }

    if (shouldReduceMotion) {
      const targetScale = isHoveredRef.current ? 1.14 : 1;
      pushControls(
        animate(dotScaleX, [1.22, targetScale], { duration: 0.26, ease: [0.22, 1, 0.36, 1] }),
        animate(dotScaleY, [0.82, targetScale], { duration: 0.26, ease: [0.22, 1, 0.36, 1] })
      );
      return;
    }

    isAnimatingTapRef.current = true;
    const flightId = ++flightIdRef.current;
    spawnBurst(stage);

    const restScale = isHoveredRef.current ? 1.18 : 1;
    const dir = tapIndex % 2 === 1 ? 1 : -1;
    const isPeriod = variant === 'period';
    const startY = dotY.get();
    const startSx = dotScaleX.get();
    const startSy = dotScaleY.get();
    const normalizedRot = (((dotRotate.get() % 360) + 540) % 360) - 180;
    dotRotate.jump(normalizedRot);

    const finishTapFlight = () => {
      if (flightIdRef.current !== flightId) return;
      isAnimatingTapRef.current = false;
      const targetScale = isHoveredRef.current ? 1.18 : 1;
      pushControls(
        animate(dotScaleX, targetScale, SETTLE_SPRING),
        animate(dotScaleY, targetScale, SETTLE_SPRING)
      );
    };

    if (stage === 1) {
      const peakY = isPeriod ? -15 : -9.5;
      const reboundY = isPeriod ? -3.8 : -2.2;
      const duration = 0.58;

      const cY = animate(dotY, [Math.max(startY, 1.5), peakY, 0, reboundY, 0], {
        duration,
        times: [0, 0.34, 0.66, 0.83, 1],
        ease: ['easeOut', 'easeIn', 'easeOut', 'easeIn'],
      });
      const cSx = animate(
        dotScaleX,
        [Math.max(startSx, 1.24), 0.8, 1.26, 0.92, restScale],
        {
          duration,
          times: [0, 0.26, 0.66, 0.84, 1],
          ease: 'easeInOut',
        }
      );
      const cSy = animate(
        dotScaleY,
        [Math.min(startSy, 0.78), 1.32, 0.74, 1.12, restScale],
        {
          duration,
          times: [0, 0.26, 0.66, 0.84, 1],
          ease: 'easeInOut',
        }
      );
      const cRot = animate(dotRotate, [normalizedRot, dir * -10, dir * 6, 0], {
        duration,
        times: [0, 0.34, 0.7, 1],
        ease: 'easeInOut',
      });
      const cX = animate(dotX, 0, SETTLE_SPRING);

      pushControls(cY, cSx, cSy, cRot, cX);
      cY.then(finishTapFlight);
    } else if (stage === 2) {
      const peakY = isPeriod ? -21 : -12.5;
      const reboundY = isPeriod ? -6.5 : -3.8;
      const duration = 0.72;

      const cY = animate(dotY, [Math.max(startY, 1.8), peakY, 0, reboundY, 0], {
        duration,
        times: [0, 0.34, 0.64, 0.82, 1],
        ease: ['easeOut', 'easeIn', 'easeOut', 'easeIn'],
      });
      const cX = animate(dotX, [0, dir * 5.5, dir * 1.5, -dir * 2.2, 0], {
        duration,
        times: [0, 0.32, 0.64, 0.84, 1],
        ease: 'easeInOut',
      });
      const cSx = animate(
        dotScaleX,
        [Math.max(startSx, 1.28), 0.76, 1.3, 0.88, restScale],
        {
          duration,
          times: [0, 0.24, 0.64, 0.82, 1],
          ease: 'easeInOut',
        }
      );
      const cSy = animate(
        dotScaleY,
        [Math.min(startSy, 0.74), 1.36, 0.7, 1.16, restScale],
        {
          duration,
          times: [0, 0.24, 0.64, 0.82, 1],
          ease: 'easeInOut',
        }
      );
      const cRot = animate(dotRotate, [normalizedRot, dir * 20, -dir * 14, dir * 5, 0], {
        duration,
        times: [0, 0.34, 0.64, 0.85, 1],
        ease: 'easeInOut',
      });

      pushControls(cY, cX, cSx, cSy, cRot);
      cY.then(finishTapFlight);
    } else {
      const peakY = isPeriod ? -25 : -14.5;
      const reboundY = isPeriod ? -8 : -4.5;
      const duration = 0.82;

      const cY = animate(dotY, [Math.max(startY, 2), peakY, 0, reboundY, 0], {
        duration,
        times: [0, 0.35, 0.65, 0.84, 1],
        ease: ['easeOut', 'easeIn', 'easeOut', 'easeIn'],
      });
      const cX = animate(dotX, [0, dir * 4.5, -dir * 2.5, 0], {
        duration,
        times: [0, 0.36, 0.72, 1],
        ease: 'easeInOut',
      });
      const cSx = animate(
        dotScaleX,
        [Math.max(startSx, 1.32), 0.78, 1.34, 0.88, restScale],
        {
          duration,
          times: [0, 0.22, 0.65, 0.84, 1],
          ease: 'easeInOut',
        }
      );
      const cSy = animate(
        dotScaleY,
        [Math.min(startSy, 0.7), 1.34, 0.68, 1.18, restScale],
        {
          duration,
          times: [0, 0.22, 0.65, 0.84, 1],
          ease: 'easeInOut',
        }
      );
      const cRot = animate(dotRotate, [normalizedRot, dir * 360], {
        duration: 0.66,
        ease: [0.22, 1, 0.36, 1],
      });
      cRot.then(() => {
        if (flightIdRef.current !== flightId) return;
        dotRotate.jump(0);
      });

      pushControls(cY, cX, cSx, cSy, cRot);
      cY.then(finishTapFlight);
    }

    if (!isPeriod) {
      const bumpY = stage === 3 ? -4.5 : stage === 2 ? -3.4 : -2.2;
      const tiltDeg = (stage === 3 ? 9 : stage === 2 ? 6.5 : 4.5) * dir;
      pushControls(
        animate(hookY, [0, bumpY, 0.6, 0], {
          duration: 0.5,
          times: [0, 0.32, 0.72, 1],
          ease: 'easeInOut',
        }),
        animate(hookRotate, [0, tiltDeg, -tiltDeg * 0.35, 0], {
          duration: 0.52,
          times: [0, 0.34, 0.74, 1],
          ease: 'easeInOut',
        }),
        animate(hookScale, [1, 1.05, 0.98, 1], {
          duration: 0.46,
          times: [0, 0.32, 0.72, 1],
          ease: 'easeInOut',
        })
      );
    }
  }, [
    dotOpacity,
    dotRotate,
    dotScaleX,
    dotScaleY,
    dotX,
    dotY,
    hookRotate,
    hookScale,
    hookY,
    posX,
    posY,
    pushControls,
    shouldReduceMotion,
    spawnBurst,
    stopDotAnimations,
    variant,
  ]);

  const handleClick = useCallback(() => {
    if (Date.now() < suppressClickUntilRef.current) {
      holdTriggeredRef.current = false;
      holdCancelledByMoveRef.current = false;
      return;
    }
    if (holdTriggeredRef.current || holdCancelledByMoveRef.current) {
      holdTriggeredRef.current = false;
      holdCancelledByMoveRef.current = false;
      return;
    }
    triggerPlayfulLaunch();
  }, [triggerPlayfulLaunch]);

  const hasRealScrollOccurred = useCallback(
    (ev: Event, startScrollX: number, startScrollY: number): boolean => {
      const currentX = window.scrollX || 0;
      const currentY = window.scrollY || 0;
      if (
        Math.abs(currentY - startScrollY) > LONG_PRESS_SCROLL_TOLERANCE_PX ||
        Math.abs(currentX - startScrollX) > LONG_PRESS_SCROLL_TOLERANCE_PX
      ) {
        return true;
      }
      const target = ev.target;
      if (
        target instanceof HTMLElement &&
        target !== document.documentElement &&
        target !== document.body
      ) {
        return true;
      }
      return false;
    },
    []
  );

  const cancelActiveHold = useCallback(
    (cancelledByScrollOrMove: boolean) => {
      if (cancelledByScrollOrMove) {
        holdCancelledByMoveRef.current = true;
      }
      isPressedRef.current = false;
      clearHoldTracking();
      if (!isAnimatingTapRef.current && !isFlyingRef.current && !isTourActiveRef.current) {
        settleDotToRest();
      }
    },
    [clearHoldTracking, settleDotToRest]
  );

  const beginPressFeedback = useCallback(() => {
    hasInteractedRef.current = true;
    if (startupTourTimerRef.current !== null) {
      window.clearTimeout(startupTourTimerRef.current);
      startupTourTimerRef.current = null;
    }

    clearHoldTracking();
    holdTriggeredRef.current = false;
    holdCancelledByMoveRef.current = false;
    flightIdRef.current += 1;
    isPressedRef.current = true;
    isAnimatingTapRef.current = false;
    isFlyingRef.current = false;
    dotOpacity.set(1);

    if (!shouldReduceMotion) {
      stopDotAnimations();
      const latest = latestAnchorRef.current;
      if (latest) {
        pushControls(
          animate(posX, latest.x, PRESS_SPRING),
          animate(posY, latest.y, PRESS_SPRING)
        );
      }

      // Tactile baseline squash anticipation before quick release
      pushControls(
        animate(dotY, 1.8, PRESS_SPRING),
        animate(dotScaleX, 1.34, PRESS_SPRING),
        animate(dotScaleY, 0.68, PRESS_SPRING)
      );

      if (variant === 'question') {
        pushControls(
          animate(hookY, 1.2, PRESS_SPRING),
          animate(hookRotate, -4, PRESS_SPRING)
        );
      }
    }
  }, [
    clearHoldTracking,
    dotOpacity,
    dotScaleX,
    dotScaleY,
    dotY,
    hookRotate,
    hookY,
    posX,
    posY,
    pushControls,
    shouldReduceMotion,
    stopDotAnimations,
    variant,
  ]);

  const armLongPressTimers = useCallback(() => {
    // Only arm the 600ms long-press contact modal trigger when CR or ACR WhatsApp is configured
    if (!onLongPressRef.current) {
      return;
    }

    // After a brief beat (~135ms), gently scale the red dot up as visual hold feedback
    holdVisualTimerRef.current = window.setTimeout(() => {
      holdVisualTimerRef.current = null;
      if (!isPressedRef.current || holdCancelledByMoveRef.current) return;

      isHoldingVisualRef.current = true;
      setIsHoldingVisual(true);
      rawPointerX.set(0);
      rawPointerY.set(0);

      const remainingSec = (LONG_PRESS_DURATION_MS - LONG_PRESS_VISUAL_DELAY_MS) / 1000;
      stopDotAnimations();

      if (shouldReduceMotion) {
        dotScaleX.set(1.38);
        dotScaleY.set(1.38);
        return;
      }

      pushControls(
        animate(dotY, -1.2, { duration: remainingSec, ease: [0.22, 1, 0.36, 1] }),
        animate(dotScaleX, 1.72, { duration: remainingSec, ease: [0.22, 1, 0.36, 1] }),
        animate(dotScaleY, 1.72, { duration: remainingSec, ease: [0.22, 1, 0.36, 1] }),
        animate(dotRotate, 0, { duration: 0.18, ease: 'easeOut' })
      );

      if (variant === 'question') {
        pushControls(
          animate(hookY, -2.5, { duration: remainingSec, ease: [0.22, 1, 0.36, 1] }),
          animate(hookRotate, 2.5, { duration: remainingSec, ease: [0.22, 1, 0.36, 1] })
        );
      }
    }, LONG_PRESS_VISUAL_DELAY_MS);

    // At 600ms of steady hold: light vibration + open Contact sheet
    holdTriggerTimerRef.current = window.setTimeout(() => {
      holdTriggerTimerRef.current = null;
      if (!isPressedRef.current || holdCancelledByMoveRef.current) return;

      holdTriggeredRef.current = true;
      suppressClickUntilRef.current = Date.now() + 850;
      isPressedRef.current = false;
      clearHoldTracking();

      try {
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate([16, 28, 12]);
        }
      } catch {
        // Ignore unsupported haptic calls
      }

      spawnBurst(2);
      settleDotToRest();
      onLongPressRef.current?.();
    }, LONG_PRESS_DURATION_MS);
  }, [
    clearHoldTracking,
    dotRotate,
    dotScaleX,
    dotScaleY,
    dotY,
    hookRotate,
    hookY,
    pushControls,
    rawPointerX,
    rawPointerY,
    settleDotToRest,
    shouldReduceMotion,
    spawnBurst,
    stopDotAnimations,
    variant,
  ]);

  // Dedicated mobile touch lifecycle (isolated from pointerleave / spurious pointercancel on mobile browsers)
  const handleTouchStart = (e: React.TouchEvent<HTMLButtonElement>) => {
    if (isTourActiveRef.current) return;

    ignorePointerUntilRef.current = Date.now() + 900;

    if (e.touches.length > 1) {
      cancelActiveHold(true);
      return;
    }

    const touch = e.changedTouches[0];
    if (!touch) return;

    beginPressFeedback();

    const startX = touch.clientX;
    const startY = touch.clientY;
    const touchId = touch.identifier;
    const startScrollX = window.scrollX || 0;
    const startScrollY = window.scrollY || 0;
    const startTime = Date.now();

    holdStartPosRef.current = {
      x: startX,
      y: startY,
      startTime,
      scrollX: startScrollX,
      scrollY: startScrollY,
      touchId,
      isTouch: true,
    };

    const findTrackedTouch = (list: TouchList): Touch | null => {
      for (let i = 0; i < list.length; i += 1) {
        if (list[i].identifier === touchId) {
          return list[i];
        }
      }
      return null;
    };

    const handleWindowTouchStart = (ev: TouchEvent) => {
      if (ev.touches.length > 1) {
        cancelActiveHold(true);
      }
    };

    const handleWindowTouchMove = (ev: TouchEvent) => {
      const start = holdStartPosRef.current;
      if (!start || !start.isTouch) return;
      const activeTouch = findTrackedTouch(ev.changedTouches) ?? findTrackedTouch(ev.touches);
      if (!activeTouch) return;
      const moved = Math.hypot(activeTouch.clientX - start.x, activeTouch.clientY - start.y);
      if (moved > LONG_PRESS_MOVE_TOLERANCE_PX) {
        cancelActiveHold(true);
      }
    };

    const handleWindowScroll = (ev: Event) => {
      const start = holdStartPosRef.current;
      if (!start || !start.isTouch) return;
      if (hasRealScrollOccurred(ev, start.scrollX, start.scrollY)) {
        cancelActiveHold(true);
      }
    };

    const handleWindowContextMenu = (ev: MouseEvent) => {
      ev.preventDefault();
      ev.stopPropagation();
    };

    const handleWindowTouchEnd = (ev: TouchEvent) => {
      const start = holdStartPosRef.current;
      if (!start || !start.isTouch) return;
      const endedTouch = findTrackedTouch(ev.changedTouches);
      if (!endedTouch) return;

      ignorePointerUntilRef.current = Date.now() + 900;
      suppressClickUntilRef.current = Date.now() + 700;

      const didTrigger = holdTriggeredRef.current;
      const wasCancelled = holdCancelledByMoveRef.current;
      const elapsed = Date.now() - start.startTime;

      isPressedRef.current = false;
      clearHoldTracking();

      if (didTrigger) {
        return;
      }

      if (wasCancelled) {
        if (!isAnimatingTapRef.current && !isFlyingRef.current && !isTourActiveRef.current) {
          settleDotToRest();
        }
        return;
      }

      // Quick stationary tap triggers the playful bounce immediately with zero delay;
      // releasing an aborted partial hold (>= 280ms, < 600ms) smoothly settles back to rest.
      if (!onLongPressRef.current || elapsed < TOUCH_QUICK_TAP_MAX_MS) {
        triggerPlayfulLaunch();
      } else if (!isAnimatingTapRef.current && !isFlyingRef.current && !isTourActiveRef.current) {
        settleDotToRest();
      }
    };

    const handleWindowTouchCancel = (ev: TouchEvent) => {
      const start = holdStartPosRef.current;
      if (!start || !start.isTouch) return;
      if (!findTrackedTouch(ev.changedTouches)) return;
      ignorePointerUntilRef.current = Date.now() + 900;
      suppressClickUntilRef.current = Date.now() + 550;
      cancelActiveHold(true);
    };

    window.addEventListener('touchstart', handleWindowTouchStart, { passive: true });
    window.addEventListener('touchmove', handleWindowTouchMove, { passive: true });
    window.addEventListener('scroll', handleWindowScroll, { capture: true, passive: true });
    window.addEventListener('contextmenu', handleWindowContextMenu, { capture: true });
    window.addEventListener('touchend', handleWindowTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleWindowTouchCancel, { passive: true });

    holdListenersCleanupRef.current = () => {
      window.removeEventListener('touchstart', handleWindowTouchStart);
      window.removeEventListener('touchmove', handleWindowTouchMove);
      window.removeEventListener('scroll', handleWindowScroll, { capture: true });
      window.removeEventListener('contextmenu', handleWindowContextMenu, { capture: true });
      window.removeEventListener('touchend', handleWindowTouchEnd);
      window.removeEventListener('touchcancel', handleWindowTouchCancel);
    };

    armLongPressTimers();
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (
      e.pointerType === 'touch' ||
      Date.now() < ignorePointerUntilRef.current ||
      isTourActiveRef.current
    ) {
      return;
    }
    isHoveredRef.current = true;
    setIsHovered(true);
    dotOpacity.set(1);

    if (shouldReduceMotion || isAnimatingTapRef.current || isFlyingRef.current || isPressedRef.current) {
      return;
    }

    stopDotAnimations();
    const hopPeak = variant === 'period' ? -4.5 : -3;
    pushControls(
      animate(dotY, [0, hopPeak, 0], {
        duration: 0.34,
        times: [0, 0.45, 1],
        ease: ['easeOut', 'easeIn'],
      }),
      animate(dotScaleX, [1, 0.9, 1.18], {
        duration: 0.34,
        times: [0, 0.42, 1],
        ease: 'easeOut',
      }),
      animate(dotScaleY, [1, 1.16, 1.18], {
        duration: 0.34,
        times: [0, 0.42, 1],
        ease: 'easeOut',
      })
    );
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (
      e.pointerType === 'touch' ||
      Date.now() < ignorePointerUntilRef.current ||
      shouldReduceMotion ||
      isTourActiveRef.current ||
      isHoldingVisualRef.current
    ) {
      return;
    }
    const rect = hitBoxRef.current?.getBoundingClientRect();
    if (!rect) return;
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height * 0.74;
    const dx = Math.max(-5, Math.min(5, (e.clientX - centerX) * 0.26));
    const dy = Math.max(-4.5, Math.min(4.5, (e.clientY - centerY) * 0.26));
    rawPointerX.set(dx);
    rawPointerY.set(dy);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'touch' || Date.now() < ignorePointerUntilRef.current) {
      return;
    }
    isHoveredRef.current = false;
    setIsHovered(false);
    rawPointerX.set(0);
    rawPointerY.set(0);

    if (isPressedRef.current) {
      isPressedRef.current = false;
      clearHoldTracking();
    }

    if (isAnimatingTapRef.current || isFlyingRef.current || isTourActiveRef.current) return;
    settleDotToRest();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'touch' || Date.now() < ignorePointerUntilRef.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (isTourActiveRef.current) return;

    beginPressFeedback();

    if (!onLongPressRef.current) {
      return;
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const pointerId = e.pointerId;
    const startScrollX = window.scrollX || 0;
    const startScrollY = window.scrollY || 0;
    const startTime = Date.now();

    holdStartPosRef.current = {
      x: startX,
      y: startY,
      startTime,
      scrollX: startScrollX,
      scrollY: startScrollY,
      pointerId,
      isTouch: false,
    };

    const handleWindowMove = (ev: PointerEvent) => {
      const start = holdStartPosRef.current;
      if (!start || start.isTouch || ev.pointerId !== start.pointerId) return;
      const moved = Math.hypot(ev.clientX - start.x, ev.clientY - start.y);
      if (moved > LONG_PRESS_MOVE_TOLERANCE_PX) {
        cancelActiveHold(true);
      }
    };

    const handleWindowScroll = (ev: Event) => {
      const start = holdStartPosRef.current;
      if (!start || start.isTouch) return;
      if (hasRealScrollOccurred(ev, start.scrollX, start.scrollY)) {
        cancelActiveHold(true);
      }
    };

    const handleWindowPointerEnd = (ev: PointerEvent) => {
      const start = holdStartPosRef.current;
      if (!start || start.isTouch || ev.pointerId !== start.pointerId) return;
      const wasHoldingVisually = isHoldingVisualRef.current;
      const didTrigger = holdTriggeredRef.current;
      const elapsed = Date.now() - start.startTime;
      isPressedRef.current = false;
      clearHoldTracking();

      if (!didTrigger && (wasHoldingVisually || elapsed >= TOUCH_QUICK_TAP_MAX_MS)) {
        suppressClickUntilRef.current = Date.now() + 400;
        if (!isAnimatingTapRef.current && !isFlyingRef.current && !isTourActiveRef.current) {
          settleDotToRest();
        }
      }
    };

    const handleWindowPointerCancel = (ev: PointerEvent) => {
      const start = holdStartPosRef.current;
      if (!start || start.isTouch || ev.pointerId !== start.pointerId) return;
      cancelActiveHold(true);
    };

    window.addEventListener('pointermove', handleWindowMove, { passive: true });
    window.addEventListener('scroll', handleWindowScroll, { capture: true, passive: true });
    window.addEventListener('pointerup', handleWindowPointerEnd, { passive: true });
    window.addEventListener('pointercancel', handleWindowPointerCancel, { passive: true });

    holdListenersCleanupRef.current = () => {
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('scroll', handleWindowScroll, { capture: true });
      window.removeEventListener('pointerup', handleWindowPointerEnd);
      window.removeEventListener('pointercancel', handleWindowPointerCancel);
    };

    armLongPressTimers();
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'touch' || Date.now() < ignorePointerUntilRef.current) {
      return;
    }
    isPressedRef.current = false;
    holdCancelledByMoveRef.current = true;
    clearHoldTracking();
    rawPointerX.set(0);
    rawPointerY.set(0);
    if (isAnimatingTapRef.current || isFlyingRef.current || isTourActiveRef.current) return;
    settleDotToRest();
  };

  const accentHex = isDark ? 'var(--dk-accent)' : 'var(--lt-accent)';

  return (
    <>
      {/* Interactive Red Dot */}
      <motion.div
        style={{ x: posX, y: posY }}
        className={`absolute left-0 top-0 z-20 will-change-transform ${
          isTourActive ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
      >
        <div className="-translate-x-1/2">
          <button
            ref={hitBoxRef}
            type="button"
            draggable={false}
            tabIndex={isTourActive ? -1 : 0}
            onClick={handleClick}
            onTouchStart={handleTouchStart}
            onPointerEnter={handlePointerEnter}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            onPointerDown={handlePointerDown}
            onPointerCancel={handlePointerCancel}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            style={{
              WebkitTouchCallout: 'none',
              WebkitUserSelect: 'none',
              userSelect: 'none',
              WebkitTapHighlightColor: 'transparent',
            }}
            aria-label={
              isLongPressEnabled
                ? 'Interactive red dot — tap to bounce, press and hold to contact the CR or ACR'
                : 'Playful interactive red dot'
            }
            className={`relative inline-block align-baseline p-0 m-0 border-0 bg-transparent font-[inherit] text-[length:inherit] font-semibold leading-[1.06] tracking-[inherit] cursor-pointer select-none touch-manipulation focus-visible:outline-none focus-visible:ring-2 ${
              isDark ? 'focus-visible:ring-[var(--dk-accent-50)]' : 'focus-visible:ring-[var(--lt-accent-50)]'
            } rounded-md`}
          >
            {/* Enlarged invisible touch target centered directly on the visible dot for comfortable mobile holds */}
            <span
              aria-hidden="true"
              style={{
                WebkitTouchCallout: 'none',
                WebkitUserSelect: 'none',
                userSelect: 'none',
              }}
              className="absolute left-1/2 bottom-[0.28em] -translate-x-1/2 translate-y-1/2 w-[56px] h-[56px] rounded-full z-20 select-none"
            />

            {/* Exact visual center anchor + transient crimson ripple, hold feedback ring & ink droplets */}
            <span
              ref={dotCenterRef}
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 bottom-[0.28em] w-0 h-0 z-0"
            >
              {bursts.map((burst) => (
                <React.Fragment key={burst.id}>
                  <motion.span
                    initial={{
                      scale: burst.subtle ? 0.42 : 0.35,
                      opacity: burst.subtle
                        ? isDark
                          ? 0.44
                          : 0.34
                        : isDark
                        ? 0.72
                        : 0.56,
                    }}
                    animate={{
                      scale: burst.subtle
                        ? 1.95
                        : burst.stage === 3
                        ? 3.1
                        : burst.stage === 2
                        ? 2.6
                        : 2.1,
                      opacity: 0,
                    }}
                    transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      borderColor: accentHex,
                    }}
                    className="absolute -left-2 -top-2 w-4 h-4 rounded-full border-[1.5px] will-change-transform"
                  />
                  {burst.particles.map((particle) => {
                    const rad = (particle.angleDeg * Math.PI) / 180;
                    const tx = Math.cos(rad) * particle.distance;
                    const ty = Math.sin(rad) * particle.distance;
                    return (
                      <motion.span
                        key={particle.id}
                        initial={{ x: 0, y: 0, scale: 1.05, opacity: 0.95 }}
                        animate={{
                          x: tx,
                          y: ty + 3,
                          scale: 0,
                          opacity: 0,
                        }}
                        transition={{
                          duration: 0.58,
                          delay: particle.delay,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        style={{
                          width: particle.size,
                          height: particle.size,
                          marginLeft: -particle.size / 2,
                          marginTop: -particle.size / 2,
                          backgroundColor: accentHex,
                        }}
                        className="absolute left-0 top-0 rounded-full will-change-transform"
                      />
                    );
                  })}
                </React.Fragment>
              ))}

              {/* Subtle long-press charging halo while user holds the dot */}
              <AnimatePresence>
                {isHoldingVisual && isLongPressEnabled && (
                  <motion.span
                    key="hold-halo"
                    initial={{ scale: 0.55, opacity: 0 }}
                    animate={{
                      scale: shouldReduceMotion ? 1.5 : 2.35,
                      opacity: isDark ? 0.52 : 0.42,
                    }}
                    exit={{ scale: 0.7, opacity: 0, transition: { duration: 0.16 } }}
                    transition={{
                      duration: (LONG_PRESS_DURATION_MS - LONG_PRESS_VISUAL_DELAY_MS) / 1000,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{
                      borderColor: accentHex,
                      backgroundColor: isDark
                        ? 'var(--dk-accent-14)'
                        : 'var(--lt-accent-10)',
                    }}
                    className="absolute -left-2 -top-2 w-4 h-4 rounded-full border-[1.5px] will-change-transform"
                  />
                )}
              </AnimatePresence>

              {/* Subtle warm hover halo strictly visible while hovered */}
              <motion.span
                animate={{
                  scale: isHovered && !isTourActive && !isHoldingVisual ? 1 : 0.4,
                  opacity:
                    isHovered && !isTourActive && !isHoldingVisual ? (isDark ? 0.24 : 0.14) : 0,
                }}
                transition={{ duration: 0.24, ease: 'easeOut' }}
                style={{ backgroundColor: accentHex }}
                className="absolute -left-2.5 -top-2.5 w-5 h-5 rounded-full blur-[4px]"
              />
            </span>

            {variant === 'period' ? (
              <motion.span
                style={{
                  opacity: dotOpacity,
                  x: combinedX,
                  y: combinedY,
                  scaleX: dotScaleX,
                  scaleY: dotScaleY,
                  rotate: combinedRotate,
                  transformOrigin: '50% 78%',
                }}
                className={`pointer-events-none select-none relative z-10 inline-block leading-[1.06] will-change-transform ${crimsonTextClass}`}
              >
                .
              </motion.span>
            ) : (
              <motion.span
                style={{
                  opacity: dotOpacity,
                  x: combinedX,
                  y: combinedY,
                  scaleX: dotScaleX,
                  scaleY: dotScaleY,
                  rotate: combinedRotate,
                  clipPath: 'inset(55% 0 0 0)',
                  transformOrigin: '50% 78%',
                }}
                className={`pointer-events-none select-none relative z-10 inline-block leading-[1.06] will-change-transform ${crimsonTextClass}`}
              >
                ?
              </motion.span>
            )}
          </button>
        </div>
      </motion.div>

      {/* 3-Step Spatial Traveling Dot Tour Portal */}
      <TravelingDotTour
        active={isTourActive}
        isDark={isDark}
        isClassModalOpen={isClassModalOpen}
        getHomeDotViewport={getHomeDotViewport}
        onComplete={handleTourComplete}
      />
    </>
  );
};
