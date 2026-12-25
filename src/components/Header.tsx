import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  type Transition,
} from 'motion/react';
import { Sun, Moon } from 'lucide-react';
import { SmoothRefreshIcon } from './SmoothRefreshIcon';
import { MastheadInteractiveDot } from './MastheadInteractiveDot';
import {
  CARD_INTERACTION_SPRING,
  EASE_OUT_EXPO,
  startupPopTransition,
  startupTextTransition,
  TACTILE_SPRING,
} from '../utils/springs';

interface SyncStatus {
  status: 'idle' | 'syncing' | 'success' | 'error';
  message: string;
}

interface HeaderProps {
  onManualSync: () => void;
  syncStatus: SyncStatus;
  theme: 'light' | 'dark';
  onToggleTheme: (e?: React.MouseEvent<HTMLButtonElement>) => void;
  onTriggerAdminVerification: () => void;
  onOpenCrContact?: () => void;
  isClassModalOpen?: boolean;
  mastheadLines: readonly [string, string];
  isMounted?: boolean;
}

export const Header: React.FC<HeaderProps> = React.memo(({
  onManualSync,
  syncStatus,
  theme,
  onToggleTheme,
  onTriggerAdminVerification,
  onOpenCrContact,
  isClassModalOpen = false,
  mastheadLines,
}) => {
  const isDark = theme === 'dark';
  const shouldReduceMotion = useReducedMotion();
  const [refreshPulseId, setRefreshPulseId] = useState(0);
  const [isRefreshHovered, setIsRefreshHovered] = useState(false);

  const mastheadKey = `${mastheadLines[0]}|${mastheadLines[1]}`;
  const secondLine = mastheadLines[1];
  const hasPunctuation = secondLine.endsWith('.') || secondLine.endsWith('?');
  const punctuationVariant: 'period' | 'question' = secondLine.endsWith('?')
    ? 'question'
    : 'period';
  const punctuationChar = punctuationVariant === 'question' ? '?' : '.';
  const crimsonTextClass = isDark ? 'text-[#E07862]' : 'text-[#B4432C]';

  const prevMastheadKeyRef = useRef(mastheadKey);
  const hasSwitchedMastheadRef = useRef(false);
  if (prevMastheadKeyRef.current !== mastheadKey) {
    hasSwitchedMastheadRef.current = true;
    prevMastheadKeyRef.current = mastheadKey;
  }
  const isMastheadSwitch = hasSwitchedMastheadRef.current;

  // Shared MotionValues for the `?` upper hook so clicking/landing the flying red dot recoils it sympathetically
  const questionHookY = useMotionValue(0);
  const questionHookRotate = useMotionValue(0);
  const questionHookScale = useMotionValue(1);

  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const dotAnchorRef = useRef<HTMLSpanElement | null>(null);
  const [dotAnchor, setDotAnchor] = useState<{
    x: number;
    y: number;
    headingWidth: number;
    anchorHeight: number;
    key: string;
    variant: 'period' | 'question';
  } | null>(null);

  const measureDotPosition = useCallback((): {
    x: number;
    y: number;
    headingWidth: number;
    anchorHeight: number;
  } | null => {
    const headingEl = headingRef.current;
    const anchorEl = dotAnchorRef.current;
    if (!headingEl || !anchorEl) return null;

    const headingRect = headingEl.getBoundingClientRect();
    const anchorRect = anchorEl.getBoundingClientRect();
    const scaleX = headingEl.offsetWidth > 0 ? headingRect.width / headingEl.offsetWidth : 1;
    const scaleY = headingEl.offsetHeight > 0 ? headingRect.height / headingEl.offsetHeight : 1;
    const safeScaleX = scaleX > 0.01 ? scaleX : 1;
    const safeScaleY = scaleY > 0.01 ? scaleY : 1;

    return {
      x: (anchorRect.left - headingRect.left + anchorRect.width / 2) / safeScaleX,
      y: (anchorRect.top - headingRect.top) / safeScaleY,
      headingWidth: headingEl.offsetWidth || headingRect.width / safeScaleX,
      anchorHeight: anchorRect.height / safeScaleY,
    };
  }, []);

  // Synchronously measure target dot position before paint whenever masthead text changes
  useLayoutEffect(() => {
    if (!hasPunctuation) {
      setDotAnchor(null);
      return;
    }
    const measured = measureDotPosition();
    if (!measured) return;
    setDotAnchor({
      x: measured.x,
      y: measured.y,
      headingWidth: measured.headingWidth,
      anchorHeight: measured.anchorHeight,
      key: mastheadKey,
      variant: punctuationVariant,
    });
  }, [hasPunctuation, mastheadKey, measureDotPosition, punctuationVariant]);

  // Silently re-measure dot anchor on viewport resize or webfont load (without triggering a switch flight)
  useEffect(() => {
    if (!hasPunctuation) return;
    const syncAnchor = () => {
      const measured = measureDotPosition();
      if (!measured) return;
      setDotAnchor((prev) => {
        if (!prev) {
          return {
            x: measured.x,
            y: measured.y,
            headingWidth: measured.headingWidth,
            anchorHeight: measured.anchorHeight,
            key: mastheadKey,
            variant: punctuationVariant,
          };
        }
        if (
          Math.abs(prev.x - measured.x) < 0.25 &&
          Math.abs(prev.y - measured.y) < 0.25 &&
          Math.abs(prev.headingWidth - measured.headingWidth) < 0.5 &&
          Math.abs(prev.anchorHeight - measured.anchorHeight) < 0.5
        ) {
          return prev;
        }
        return {
          ...prev,
          x: measured.x,
          y: measured.y,
          headingWidth: measured.headingWidth,
          anchorHeight: measured.anchorHeight,
        };
      });
    };

    const headingEl = headingRef.current;
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && headingEl) {
      observer = new ResizeObserver(syncAnchor);
      observer.observe(headingEl);
    }

    let cancelled = false;
    if (typeof document !== 'undefined' && 'fonts' in document && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) syncAnchor();
      });
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [hasPunctuation, mastheadKey, measureDotPosition, punctuationVariant]);

  const mastheadLine1Transition: Transition = shouldReduceMotion
    ? { duration: 0.16, ease: EASE_OUT_EXPO }
    : isMastheadSwitch
    ? {
        opacity: { duration: 0.22, delay: 0.085, ease: EASE_OUT_EXPO },
        y: { type: 'spring', stiffness: 320, damping: 23, mass: 0.78, delay: 0.085 },
        rotate: { type: 'spring', stiffness: 300, damping: 22, mass: 0.78, delay: 0.085 },
        scale: { type: 'spring', stiffness: 320, damping: 24, mass: 0.78, delay: 0.085 },
      }
    : startupTextTransition(0.07);

  const mastheadLine2Transition: Transition = shouldReduceMotion
    ? { duration: 0.16, ease: EASE_OUT_EXPO }
    : isMastheadSwitch
    ? {
        opacity: { duration: 0.24, delay: 0.13, ease: EASE_OUT_EXPO },
        y: { type: 'spring', stiffness: 320, damping: 23, mass: 0.78, delay: 0.13 },
        rotate: { type: 'spring', stiffness: 300, damping: 22, mass: 0.78, delay: 0.13 },
        scale: { type: 'spring', stiffness: 320, damping: 24, mass: 0.78, delay: 0.13 },
      }
    : startupTextTransition(0.11);

  // Timing and tap counter state for triple-tap verification (850ms window)
  const tapCountRef = useRef(0);
  const lastTapTimeRef = useRef(0);
  const tapTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current) {
        clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
    };
  }, []);

  const triggerHaptic = () => {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(50);
      }
    } catch {
      // Ignore vibration error if unsupported or disallowed
    }
  };

  const handleTap = () => {
    const now = Date.now();
    const timeSinceLastTap = now - lastTapTimeRef.current;
    lastTapTimeRef.current = now;

    if (tapTimerRef.current) {
      clearTimeout(tapTimerRef.current);
      tapTimerRef.current = null;
    }

    if (timeSinceLastTap < 850) {
      tapCountRef.current += 1;
    } else {
      tapCountRef.current = 1;
    }

    triggerHaptic();

    if (tapCountRef.current === 3) {
      tapCountRef.current = 0;
      lastTapTimeRef.current = 0;
      onTriggerAdminVerification();
    } else {
      tapTimerRef.current = setTimeout(() => {
        tapCountRef.current = 0;
        lastTapTimeRef.current = 0;
      }, 850);
    }
  };

  return (
    <header className="relative z-20 select-none w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-0 flex flex-col">
        {/* Top Row: Three Equal-Sized Circles (MSE '24 left, Refresh + Theme right) */}
        <div className="flex items-center justify-between gap-3">
          {/* MSE '24 Brand Mark Badge (Strict Triple-Tap Protected; native touch-action: manipulation rejects pans) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.88, y: 4, rotate: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
            transition={startupPopTransition(0.02)}
            className="inline-flex shrink-0"
          >
            <motion.button
              type="button"
              onClick={handleTap}
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.91 }}
              transition={TACTILE_SPRING}
              aria-label="MSE '24 Department Routine Badge"
              style={{ touchAction: 'manipulation' }}
              className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 border cursor-pointer select-none touch-manipulation transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-500 ${
                isDark
                  ? 'bg-stone-100 text-stone-900 border-stone-100 hover:bg-stone-200'
                  : 'bg-stone-900 text-white border-stone-900 hover:bg-stone-800'
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="120 95 348 395"
                fill="currentColor"
                className="w-5 h-5"
                aria-hidden="true"
              >
                <path d="M416.47,447.53h-52.76s-.04,28.55-.04,28.55h-93.55s.06-11.47.06-11.47c.08-16.73,7.53-31.72,17.57-44.75l20.86-27.08c11.2-14.53,18.4-29.96,18.15-48.62-.11-8.21-1.64-15.21-9.33-15.43-2.94-.08-5.34,1.2-7.16,3.84-1.08,2.78-2.15,5.99-2.16,9.17l-.06,25.14h-37.85c-1.19-15.79-.52-32.7,4.95-47.86,4.16-10.88,12.59-18.79,23.98-21.83,11.37-3.03,23.44-3.17,34.85-.2,11.25,2.93,20.13,10.09,25.42,20.26,3.79,7.28,5.02,14.88,5.44,23.07,1.09,20.99-5.35,40.83-18.22,57.3l-20,25.58c-4.66,5.96-8.78,11.93-12.05,18.8h48.4s.15-23.02.15-23.02l34.03-123.48,56.14.02v121.86s9.68.06,9.68.06l.03,30.04-9.71.14-.02,28.56h-36.79s0-28.63,0-28.63ZM416.49,417.45l-.14-89.74-21.14,89.63,21.29.11Z" />
                <g>
                  <g>
                    <path d="M310.89,286.01c-10.49-3.06-17.95-10-21.81-19.95-2.69-6.94-4.35-14.19-4.41-21.8l-.18-24.59h35.65s0,23.7,0,23.7c0,3.02.72,5.96,1.71,8.68,1.58,2.5,4.01,3.43,6.86,3.53,4.27.16,7.68-2.49,8.21-6.87,1.39-11.5-.44-23.87-8.77-32.23l-14.36-14.4-15.08-14.64c-10.67-11.2-15.52-25.92-14.08-41.26.67-7.12,1.8-13.77,4.8-20.29,4.37-9.48,12.21-16.26,22.48-18.97,11.39-3.01,23.58-2.51,34.75,1.2,8.33,2.77,14.58,8.51,18.53,16.15,2.83,5.94,4.65,11.98,5.55,18.53l1.12,15.7h-36.76s-.04-12.63-.04-12.63c-.01-4.49-3.22-7.89-7.87-7.57-4.8-.35-8.24,3.22-8.18,8.19.07,5.55,2.37,11.03,6.55,15.08l19.93,19.32,13.93,14.43c7.01,8.26,11.66,17.95,12.94,28.85s.7,21.69-1.59,32.43c-1.18,5.53-3.09,10.49-5.78,15.44-4.12,7.59-11.11,12.92-19.66,14.99-11.33,2.74-23.07,2.29-34.46-1.03Z" />
                    <polygon points="449.56 210.63 415.53 210.64 415.5 251.88 453.29 251.96 453.28 287.16 378.76 287.08 378.76 106.71 450.98 106.68 450.98 141.58 415.49 141.6 415.54 176.66 449.54 176.67 449.56 210.63" />
                  </g>
                  <g>
                    <polygon points="245.5 287.16 245.43 157.88 224.79 287.13 192.4 287.16 170.63 158.82 170.5 287.17 137.9 287.14 137.89 106.72 192.79 106.67 207.98 216.06 223.02 106.69 278.46 106.7 278.46 287.15 245.5 287.16" />
                    <polygon points="173.67 319.82 173.74 350.43 135.45 350.43 135.45 320.68 145.92 295.61 167.49 295.6 160.76 319.79 173.67 319.82" />
                  </g>
                </g>
              </svg>
            </motion.button>
          </motion.div>

          {/* Header Right Actions: Grouped Manual Refresh + Theme Toggle Pill (same 40px height, separated by a thin hairline divider) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={startupPopTransition(0.05)}
            role="group"
            aria-label="Schedule sync and appearance controls"
            className={`h-11 inline-flex items-center rounded-full overflow-hidden shrink-0 select-none transition-[background-color,box-shadow,border-color] duration-200 ${
              isDark
                ? 'bg-[#282624] border-0 shadow-[0_1px_4px_rgba(0,0,0,0.16),0_5px_14px_-4px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.05)]'
                : 'bg-[#FFFDFB] border-0 shadow-[0_1px_2px_rgba(42,26,20,0.02),0_3px_10px_-2px_rgba(42,26,20,0.032),0_8px_20px_-6px_rgba(42,26,20,0.022)]'
            }`}
          >
            {/* Discreet Manual Refresh Half */}
            <button
              onClick={() => {
                setRefreshPulseId((id) => id + 1);
                onManualSync();
              }}
              disabled={syncStatus.status === 'syncing'}
              onMouseEnter={() => setIsRefreshHovered(true)}
              onMouseLeave={() => setIsRefreshHovered(false)}
              type="button"
              title={
                syncStatus.status === 'syncing'
                  ? 'Syncing latest routine data...'
                  : 'Refresh routine schedule'
              }
              aria-label={
                syncStatus.status === 'syncing'
                  ? 'Syncing routine schedule'
                  : 'Refresh routine schedule'
              }
              aria-busy={syncStatus.status === 'syncing'}
              className={`relative overflow-hidden h-full w-[46px] pl-0.5 pr-0 py-0 inline-flex items-center justify-center leading-none cursor-pointer transition-colors duration-200 select-none disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset ${
                isDark
                  ? 'text-stone-300 hover:text-stone-100 hover:bg-[#302E2B] focus-visible:ring-stone-400'
                  : 'text-stone-700 hover:text-stone-900 hover:bg-[#FAF3EC] focus-visible:ring-stone-500'
              }`}
            >
              <AnimatePresence>
                {refreshPulseId > 0 && (
                  <motion.span
                    key={refreshPulseId}
                    aria-hidden="true"
                    initial={{ scale: 0.45, opacity: isDark ? 0.28 : 0.16 }}
                    animate={{ scale: 1.55, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.62, ease: EASE_OUT_EXPO }}
                    className={`pointer-events-none absolute inset-0 rounded-full ${
                      isDark ? 'bg-stone-200' : 'bg-stone-900'
                    }`}
                  />
                )}
              </AnimatePresence>
              <motion.span
                whileTap={syncStatus.status === 'syncing' ? undefined : { scale: 0.86 }}
                animate={{
                  rotate:
                    isRefreshHovered &&
                    syncStatus.status !== 'syncing' &&
                    syncStatus.status !== 'success'
                      ? 24
                      : 0,
                }}
                transition={TACTILE_SPRING}
                className="inline-flex items-center justify-center"
              >
                <SmoothRefreshIcon
                  isSyncing={syncStatus.status === 'syncing'}
                  syncStatus={syncStatus.status}
                  className="w-4 h-4 block"
                  showSuccessCheck
                  successClassName={isDark ? 'text-emerald-400' : 'text-emerald-600'}
                />
              </motion.span>
            </button>

            {/* Thin Vertical Divider */}
            <span
              aria-hidden="true"
              className={`w-px h-5 shrink-0 transition-colors duration-200 ${
                isDark ? 'bg-white/[0.11]' : 'bg-stone-900/[0.085]'
              }`}
            />

            {/* Theme Toggle Half */}
            <button
              onClick={(e) => onToggleTheme(e)}
              type="button"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className={`relative overflow-hidden h-full w-[46px] pl-0 pr-0.5 py-0 inline-flex items-center justify-center leading-none cursor-pointer transition-colors duration-200 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset ${
                isDark
                  ? 'text-stone-300 hover:bg-[#302E2B] hover:text-stone-100 focus-visible:ring-stone-400'
                  : 'text-stone-700 hover:bg-[#FAF3EC] hover:text-stone-900 focus-visible:ring-stone-500'
              }`}
            >
              <motion.span
                whileTap={{ scale: 0.86 }}
                transition={TACTILE_SPRING}
                className="inline-flex items-center justify-center"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {isDark ? (
                    <motion.span
                      key="theme-icon-sun"
                      initial={{ rotate: -45, scale: 0.65, opacity: 0 }}
                      animate={{ rotate: 0, scale: 1, opacity: 1 }}
                      exit={{ rotate: 45, scale: 0.65, opacity: 0 }}
                      transition={CARD_INTERACTION_SPRING}
                      className="inline-flex items-center justify-center"
                    >
                      <Sun className="w-4 h-4 block" />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="theme-icon-moon"
                      initial={{ rotate: 45, scale: 0.65, opacity: 0 }}
                      animate={{ rotate: 0, scale: 1, opacity: 1 }}
                      exit={{ rotate: -45, scale: 0.65, opacity: 0 }}
                      transition={CARD_INTERACTION_SPRING}
                      className="inline-flex items-center justify-center"
                    >
                      <Moon className="w-4 h-4 block" />
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.span>
            </button>
          </motion.div>
        </div>

        {/* Standalone Editorial Serif Masthead directly below MSE '24 */}
        <h1
          ref={headingRef}
          style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
          className={`relative mt-6 mb-0 select-none font-['Newsreader',Georgia,serif] text-[2.25rem] sm:text-[2.35rem] font-semibold tracking-[-0.02em] leading-[1.06] ${
            isDark ? 'text-stone-100' : 'text-stone-900'
          }`}
        >
          {/* Invisible exact-metric layout sizer & punctuation coordinate anchor */}
          <span aria-hidden="true" className="block invisible pointer-events-none select-none">
            <span>{mastheadLines[0]}</span>
            <br />
            <span>
              {hasPunctuation ? secondLine.slice(0, -1) : secondLine}
              {hasPunctuation && (
                <span ref={dotAnchorRef} className="inline-block leading-[1.06]">
                  {punctuationChar}
                </span>
              )}
            </span>
          </span>

          {/* Overlapping editorial serif lines (zero blank gap between outgoing & incoming copy) */}
          <span
            style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
            className="absolute inset-0 z-10 block pointer-events-none select-none"
          >
            <AnimatePresence>
              <motion.span
                key={mastheadKey}
                initial="initial"
                animate="animate"
                exit="exit"
                className="absolute inset-0 block"
              >
                <motion.span
                  variants={{
                    initial: shouldReduceMotion
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          y: isMastheadSwitch ? 13 : 11,
                          rotate: isMastheadSwitch ? -0.75 : 0,
                          scale: isMastheadSwitch ? 0.985 : 1,
                        },
                    animate: {
                      opacity: 1,
                      y: 0,
                      rotate: 0,
                      scale: 1,
                      transition: mastheadLine1Transition,
                    },
                    exit: shouldReduceMotion
                      ? { opacity: 0, transition: { duration: 0.12 } }
                      : {
                          opacity: 0,
                          y: -10,
                          rotate: 0.35,
                          scale: 0.985,
                          transition: { duration: 0.165, ease: [0.32, 0, 0.67, 0] },
                        },
                  }}
                  className="inline-block origin-bottom-left"
                >
                  {mastheadLines[0]}
                </motion.span>
                <br />
                <motion.span
                  variants={{
                    initial: shouldReduceMotion
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          y: isMastheadSwitch ? 15 : 13,
                          rotate: isMastheadSwitch ? 0.65 : 0,
                          scale: isMastheadSwitch ? 0.985 : 1,
                        },
                    animate: {
                      opacity: 1,
                      y: 0,
                      rotate: 0,
                      scale: 1,
                      transition: mastheadLine2Transition,
                    },
                    exit: shouldReduceMotion
                      ? { opacity: 0, transition: { duration: 0.12 } }
                      : {
                          opacity: 0,
                          y: -12,
                          rotate: -0.35,
                          scale: 0.985,
                          transition: { duration: 0.165, delay: 0.025, ease: [0.32, 0, 0.67, 0] },
                        },
                  }}
                  className="inline-block origin-bottom-left"
                >
                  {hasPunctuation ? (
                    <>
                      {secondLine.slice(0, -1)}
                      {punctuationVariant === 'question' ? (
                        <motion.span
                          style={{
                            y: questionHookY,
                            rotate: questionHookRotate,
                            scale: questionHookScale,
                            clipPath: 'inset(0 0 45% 0)',
                            transformOrigin: '50% 45%',
                          }}
                          className="inline-block leading-[1.06] will-change-transform"
                        >
                          ?
                        </motion.span>
                      ) : (
                        <span className="sr-only">.</span>
                      )}
                    </>
                  ) : (
                    secondLine
                  )}
                </motion.span>
              </motion.span>
            </AnimatePresence>
          </span>

          {/* Persistent crimson dot that playfully flies in an arc to its new position on masthead switches */}
          {hasPunctuation && (
            <MastheadInteractiveDot
              variant={dotAnchor?.variant ?? punctuationVariant}
              crimsonTextClass={crimsonTextClass}
              isDark={isDark}
              startupDelay={0.18}
              anchorX={dotAnchor?.x ?? null}
              anchorY={dotAnchor?.y ?? null}
              headingWidth={dotAnchor?.headingWidth ?? null}
              anchorHeight={dotAnchor?.anchorHeight ?? null}
              flightKey={dotAnchor?.key ?? mastheadKey}
              hookY={questionHookY}
              hookRotate={questionHookRotate}
              hookScale={questionHookScale}
              onLongPress={onOpenCrContact}
              isClassModalOpen={isClassModalOpen}
            />
          )}
        </h1>
      </div>
    </header>
  );
});
