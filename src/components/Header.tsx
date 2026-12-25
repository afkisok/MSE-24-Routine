import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  type Transition,
} from 'motion/react';
import { Sun, Moon } from 'lucide-react';
import { MastheadInteractiveDot } from './MastheadInteractiveDot';
import {
  CARD_INTERACTION_SPRING,
  EASE_OUT_EXPO,
  startupPopTransition,
  startupTextTransition,
  TACTILE_SPRING,
} from '../utils/springs';

interface HeaderProps {
  theme: 'light' | 'dark';
  onToggleTheme: (e?: React.MouseEvent<HTMLButtonElement>) => void;
  onOpenCrContact?: () => void;
  isClassModalOpen?: boolean;
  mastheadLines: readonly [string, string];
  isMounted?: boolean;
}

export const Header: React.FC<HeaderProps> = React.memo(({
  theme,
  onToggleTheme,
  onOpenCrContact,
  isClassModalOpen = false,
  mastheadLines,
}) => {
  const isDark = theme === 'dark';
  const shouldReduceMotion = useReducedMotion();

  const mastheadKey = `${mastheadLines[0]}|${mastheadLines[1]}`;
  const secondLine = mastheadLines[1];
  const hasPunctuation = secondLine.endsWith('.') || secondLine.endsWith('?');
  const punctuationVariant: 'period' | 'question' = secondLine.endsWith('?')
    ? 'question'
    : 'period';
  const punctuationChar = punctuationVariant === 'question' ? '?' : '.';
  const crimsonTextClass = isDark ? 'text-[var(--dk-accent)]' : 'text-[var(--lt-accent)]';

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

  return (
    <header className="relative z-20 select-none w-full">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-7 pb-0 flex flex-col">
        {/* Editorial Serif Masthead + Theme Toggle aligned with first line and assignments button */}
        <div className="flex items-start justify-between gap-4 px-1">
          <h1
            ref={headingRef}
            style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
            className={`relative mt-0 mb-0 flex-1 min-w-0 select-none font-['Newsreader',Georgia,serif] text-[2.25rem] sm:text-[2.35rem] font-semibold tracking-[-0.02em] leading-[1.06] ${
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

          {/* Theme toggle anchored to first line of greeting, bottom-aligned with line 1, shifted up by 50%, right-aligned with assignments button */}
          <motion.div
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={startupPopTransition(0.08)}
            className="shrink-0 flex items-end justify-end font-['Newsreader',Georgia,serif] text-[2.25rem] sm:text-[2.35rem] leading-[1.06] h-[1.06em]"
          >
            <div className="-translate-y-1/2 flex items-center justify-center">
              <motion.button
                onClick={(e) => onToggleTheme(e)}
                type="button"
                whileHover={shouldReduceMotion ? undefined : { scale: 1.06 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.92 }}
                transition={TACTILE_SPRING}
                title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className={`relative w-6 h-6 bg-transparent border-0 p-0 inline-flex items-center justify-center cursor-pointer select-none touch-manipulation transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 rounded-full before:absolute before:-inset-[7px] before:rounded-full before:transition-colors before:duration-200 ${
                  isDark
                    ? 'text-[rgba(255,250,245,0.72)] hover:text-[rgba(255,250,245,0.95)] before:hover:bg-[rgba(255,250,245,0.08)] before:active:bg-[rgba(255,250,245,0.12)] focus-visible:ring-stone-400/60'
                    : 'text-stone-900/[0.72] hover:text-stone-900/[0.95] before:hover:bg-black/[0.05] before:active:bg-black/[0.08] focus-visible:ring-stone-500/60'
                }`}
              >
                <AnimatePresence mode="wait" initial={false}>
                  {isDark ? (
                    <motion.span
                      key="theme-icon-sun"
                      initial={{ rotate: -45, scale: 0.65, opacity: 0 }}
                      animate={{ rotate: 0, scale: 1, opacity: 1 }}
                      exit={{ rotate: 45, scale: 0.65, opacity: 0 }}
                      transition={CARD_INTERACTION_SPRING}
                      className="inline-flex items-center justify-center w-6 h-6"
                    >
                      <Sun
                        className="w-6 h-6 block"
                        strokeWidth={1.75}
                      />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="theme-icon-moon"
                      initial={{ rotate: 45, scale: 0.65, opacity: 0 }}
                      animate={{ rotate: 0, scale: 1, opacity: 1 }}
                      exit={{ rotate: 45, scale: 0.65, opacity: 0 }}
                      transition={CARD_INTERACTION_SPRING}
                      className="inline-flex items-center justify-center w-6 h-6"
                    >
                      <Moon
                        className="w-6 h-6 block"
                        strokeWidth={1.75}
                      />
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            </div>
          </motion.div>
        </div>
      </div>
    </header>
  );
});
