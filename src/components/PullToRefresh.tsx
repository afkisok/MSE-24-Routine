import React, { useEffect, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import { SmoothRefreshIcon } from './SmoothRefreshIcon';
import { AT_A_GLANCE_RESIZE_SPRING, EASE_OUT_EXPO, TACTILE_SPRING } from '../utils/springs';

interface PullToRefreshProps {
  onRefresh: () => void;
  syncStatus: 'idle' | 'syncing' | 'success' | 'error';
  disabled?: boolean;
  theme?: 'light' | 'dark';
  children: React.ReactNode;
}

const PULL_DEAD_ZONE_PX = 10;
const TRIGGER_PULL_PX = 58;
const HOLD_PULL_PX = 54;
const MAX_PULL_PX = 96;
const MIN_REFRESH_HOLD_MS = 520;

function getPageScrollTop(): number {
  return Math.max(
    window.scrollY || 0,
    document.documentElement.scrollTop || 0,
    document.body.scrollTop || 0
  );
}

function hasScrolledVerticalAncestor(target: EventTarget | null): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== document.body && node !== document.documentElement) {
    const style = window.getComputedStyle(node);
    const overflowY = style.overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollTop > 0) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * Native-feeling touch pull-to-refresh wrapper using MotionValues for zero per-frame
 * React re-renders. Only engages when scrolled to the very top and dragging downward
 * vertically (never interfering with horizontal routine timeline scrolling or modals).
 */
export const PullToRefresh: React.FC<PullToRefreshProps> = ({
  onRefresh,
  syncStatus,
  disabled = false,
  theme = 'light',
  children,
}) => {
  const isDark = theme === 'dark';
  const shouldReduceMotion = Boolean(useReducedMotion());

  const pullY = useMotionValue(0);
  const indicatorScale = useTransform(pullY, [0, TRIGGER_PULL_PX * 0.45, TRIGGER_PULL_PX, MAX_PULL_PX], [0.68, 0.85, 1, 1.06]);
  const indicatorOpacity = useTransform(pullY, [0, 14, TRIGGER_PULL_PX * 0.85], [0, 0.35, 1]);
  const indicatorY = useTransform(pullY, [0, TRIGGER_PULL_PX, MAX_PULL_PX], [-44, 14, 28]);
  const pullRotate = useTransform(pullY, [0, TRIGGER_PULL_PX], [-160, 0]);

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isArmed, setIsArmed] = useState(false);
  const [isGestureActive, setIsGestureActive] = useState(false);
  const [indicatorStatus, setIndicatorStatus] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');

  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const isRefreshingRef = useRef(isRefreshing);
  isRefreshingRef.current = isRefreshing;

  const gestureRef = useRef<{
    tracking: boolean;
    engaged: boolean;
    rejected: boolean;
    startX: number;
    startY: number;
    armed: boolean;
  }>({
    tracking: false,
    engaged: false,
    rejected: false,
    startX: 0,
    startY: 0,
    armed: false,
  });
  const settleAnimRef = useRef<ReturnType<typeof animate> | null>(null);
  const refreshStartedAtRef = useRef(0);
  const releaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sawSyncingRef = useRef(false);

  const springPullTo = (target: number) => {
    settleAnimRef.current?.stop();
    if (shouldReduceMotion) {
      pullY.jump(target);
      return;
    }
    settleAnimRef.current = animate(pullY, target, AT_A_GLANCE_RESIZE_SPRING);
  };

  useEffect(() => {
    const triggerHaptic = () => {
      try {
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(14);
        }
      } catch {
        // Ignore if unsupported
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (disabledRef.current || isRefreshingRef.current) return;
      if (e.touches.length !== 1) return;
      if (getPageScrollTop() > 1) return;
      if (hasScrolledVerticalAncestor(e.target)) return;

      const touch = e.touches[0];
      gestureRef.current = {
        tracking: true,
        engaged: false,
        rejected: false,
        startX: touch.clientX,
        startY: touch.clientY,
        armed: false,
      };
    };

    const handleTouchMove = (e: TouchEvent) => {
      const g = gestureRef.current;
      if (!g.tracking || g.rejected || disabledRef.current || isRefreshingRef.current) return;
      if (e.touches.length !== 1) {
        g.tracking = false;
        return;
      }

      const touch = e.touches[0];
      const dx = touch.clientX - g.startX;
      const dy = touch.clientY - g.startY;

      if (!g.engaged) {
        if (getPageScrollTop() > 1) {
          g.rejected = true;
          return;
        }
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
          g.rejected = true;
          return;
        }
        if (dy < -6) {
          g.rejected = true;
          return;
        }
        if (dy < PULL_DEAD_ZONE_PX) return;

        g.engaged = true;
        settleAnimRef.current?.stop();
        setIsGestureActive(true);
      }

      if (e.cancelable) {
        e.preventDefault();
      }

      const effectiveDy = Math.max(0, dy - PULL_DEAD_ZONE_PX);
      const damped = shouldReduceMotion
        ? Math.min(effectiveDy * 0.45, TRIGGER_PULL_PX + 8)
        : MAX_PULL_PX * (1 - Math.exp(-effectiveDy / 145));

      pullY.set(damped);

      const nextArmed = damped >= TRIGGER_PULL_PX;
      if (nextArmed !== g.armed) {
        g.armed = nextArmed;
        setIsArmed(nextArmed);
        if (nextArmed) triggerHaptic();
      }
    };

    const finishGesture = () => {
      const g = gestureRef.current;
      if (!g.tracking) return;
      const wasEngaged = g.engaged;
      const wasArmed = g.armed;
      g.tracking = false;
      g.engaged = false;
      g.rejected = false;
      g.armed = false;

      if (!wasEngaged) return;

      setIsArmed(false);

      if (wasArmed && !disabledRef.current && !isRefreshingRef.current) {
        setIsRefreshing(true);
        isRefreshingRef.current = true;
        setIndicatorStatus('syncing');
        sawSyncingRef.current = false;
        refreshStartedAtRef.current = performance.now();
        springPullTo(HOLD_PULL_PX);
        onRefreshRef.current();
      } else {
        settleAnimRef.current?.stop();
        if (shouldReduceMotion) {
          pullY.jump(0);
          setIsGestureActive(false);
        } else {
          const anim = animate(pullY, 0, AT_A_GLANCE_RESIZE_SPRING);
          settleAnimRef.current = anim;
          anim.then(() => {
            if (!isRefreshingRef.current && !gestureRef.current.tracking) {
              setIsGestureActive(false);
            }
          });
        }
      }
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', finishGesture, { passive: true });
    window.addEventListener('touchcancel', finishGesture, { passive: true });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', finishGesture);
      window.removeEventListener('touchcancel', finishGesture);
    };
  }, [pullY, shouldReduceMotion]);

  // Settle pull-to-refresh smoothly after manual sync finishes (allowing success checkmark flash)
  useEffect(() => {
    if (!isRefreshing) return;

    if (syncStatus === 'syncing') {
      sawSyncingRef.current = true;
      setIndicatorStatus('syncing');
      return;
    }

    const finished =
      sawSyncingRef.current ||
      syncStatus === 'success' ||
      syncStatus === 'error';

    if (!finished) {
      // Safety fallback in case sync didn't enter 'syncing'
      if (releaseTimerRef.current) clearTimeout(releaseTimerRef.current);
      releaseTimerRef.current = setTimeout(() => {
        settleAnimRef.current?.stop();
        if (shouldReduceMotion) {
          pullY.jump(0);
          setIsRefreshing(false);
          isRefreshingRef.current = false;
          setIsGestureActive(false);
          setIndicatorStatus('idle');
        } else {
          const anim = animate(pullY, 0, {
            duration: 0.36,
            ease: EASE_OUT_EXPO,
          });
          settleAnimRef.current = anim;
          anim.then(() => {
            setIsRefreshing(false);
            isRefreshingRef.current = false;
            setIsGestureActive(false);
            setIndicatorStatus('idle');
          });
        }
      }, 900);
      return;
    }

    setIndicatorStatus(syncStatus === 'error' ? 'error' : 'success');
    const elapsed = performance.now() - refreshStartedAtRef.current;
    const holdRemaining = Math.max(0, MIN_REFRESH_HOLD_MS - elapsed);
    const checkmarkPause = syncStatus === 'success' ? 540 : 260;

    if (releaseTimerRef.current) clearTimeout(releaseTimerRef.current);
    releaseTimerRef.current = setTimeout(() => {
      settleAnimRef.current?.stop();
      if (shouldReduceMotion) {
        pullY.jump(0);
        setIsRefreshing(false);
        isRefreshingRef.current = false;
        setIsGestureActive(false);
        setIndicatorStatus('idle');
      } else {
        const anim = animate(pullY, 0, {
          duration: 0.36,
          ease: EASE_OUT_EXPO,
        });
        settleAnimRef.current = anim;
        anim.then(() => {
          setIsRefreshing(false);
          isRefreshingRef.current = false;
          setIsGestureActive(false);
          setIndicatorStatus('idle');
        });
      }
    }, holdRemaining + checkmarkPause);

    return () => {
      if (releaseTimerRef.current) {
        clearTimeout(releaseTimerRef.current);
      }
    };
  }, [isRefreshing, syncStatus, pullY, shouldReduceMotion]);

  useEffect(() => {
    return () => {
      settleAnimRef.current?.stop();
      if (releaseTimerRef.current) clearTimeout(releaseTimerRef.current);
    };
  }, []);

  const showLiveIndicator = isGestureActive || isRefreshing;

  return (
    <div className="relative flex-1 flex flex-col w-full no-scrollbar">
      {/* Floating Pull-to-Refresh Pill Indicator */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-1/2 -translate-x-1/2 top-[env(safe-area-inset-top)] z-40"
      >
        <motion.div
          style={{
            y: indicatorY,
            opacity: showLiveIndicator ? indicatorOpacity : 0,
            scale: indicatorScale,
          }}
          className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors duration-200 ${
            isDark
              ? `bg-[#282624] border-0 shadow-[0_4px_12px_rgba(0,0,0,0.3),0_12px_28px_-6px_rgba(0,0,0,0.44),inset_0_1px_0_rgba(255,255,255,0.075)] ${
                  isArmed ? 'text-stone-100' : 'text-stone-400'
                }`
              : `bg-[#FFFDFB] border-0 shadow-[0_2px_6px_rgba(42,26,20,0.035),0_8px_22px_-4px_rgba(42,26,20,0.085),0_16px_34px_-10px_rgba(42,26,20,0.06)] ${
                  isArmed ? 'text-stone-900' : 'text-stone-500'
                }`
          }`}
        >
          <motion.span
            animate={
              shouldReduceMotion
                ? undefined
                : { scale: isArmed && !isRefreshing ? 1.14 : 1 }
            }
            transition={TACTILE_SPRING}
            style={
              isRefreshing || shouldReduceMotion
                ? undefined
                : { rotate: pullRotate }
            }
            className="inline-flex items-center justify-center"
          >
            <SmoothRefreshIcon
              isSyncing={isRefreshing && indicatorStatus === 'syncing'}
              syncStatus={isRefreshing ? indicatorStatus : 'idle'}
              className="w-4 h-4 block"
              showSuccessCheck
              successClassName={isDark ? 'text-emerald-400' : 'text-emerald-600'}
            />
          </motion.span>
        </motion.div>
      </div>

      {/* Dashboard Content Translated Downward on Pull (100% GPU compositor) */}
      <motion.div
        style={{ y: pullY }}
        className={`relative z-10 flex-1 flex flex-col pb-[env(safe-area-inset-bottom)] ${
          showLiveIndicator && !shouldReduceMotion ? 'will-change-transform' : ''
        } ${isDark ? 'bg-[#161514]' : 'bg-[#F6EFE8]'}`}
      >
        {children}
      </motion.div>
    </div>
  );
};
