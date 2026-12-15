import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { animate, AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { RoutineEvent } from '../types/routine';
import {
  calculateSlotGeometry,
  formatTo12Hour,
  TOTAL_DAY_MINUTES,
} from '../utils/timeCalculations';
import { parseAlternatingSchedule } from '../utils/alternatingLabEngine';
import { formatFacultyInitials } from '../utils/facultyUtils';
import {
  EASE_OUT_EXPO,
  SLOT_EXPAND_SPRING,
  SLOT_LAB_MORPH_SPRING,
  SLOT_LAB_WIDTH_SPRING,
  SLOT_SWAP_SPRING,
  VIEW_TRANSITION,
} from '../utils/springs';

const TILE_LIFT_SPRING = {
  type: 'spring' as const,
  stiffness: 280,
  damping: 16,
  mass: 0.85,
};

const TILE_SHADOW_LIFT_SPRING = {
  type: 'spring' as const,
  stiffness: 260,
  damping: 20,
  mass: 0.88,
};

const TILE_DROP_SPRING = {
  type: 'spring' as const,
  stiffness: 230,
  damping: 18,
  mass: 0.92,
};

const TILE_SHADOW_DROP_SPRING = {
  type: 'spring' as const,
  stiffness: 230,
  damping: 22,
  mass: 0.92,
};

const SPLIT_GAP_PERCENT = 3.75; // ~3px gap inside the 80px timeline day track

interface SlotMotionCustom {
  leftPercent: number;
  widthPercent: number;
  topPercent: number;
  heightPercent: number;
  baseZIndex: number;
  allowDynamicTransition: boolean;
}

const SLOT_CONTAINER_VARIANTS = {
  enter: (c: SlotMotionCustom) => ({
    opacity: 0,
    scale: 0.94,
    left: `${c.leftPercent}%`,
    width: `${c.widthPercent}%`,
    top: `${c.topPercent}%`,
    height: `${c.heightPercent}%`,
    zIndex: 8,
  }),
  visible: (c: SlotMotionCustom) => ({
    opacity: 1,
    scale: 1,
    left: `${c.leftPercent}%`,
    width: `${c.widthPercent}%`,
    top: `${c.topPercent}%`,
    height: `${c.heightPercent}%`,
    zIndex: c.baseZIndex,
  }),
  exit: (c: SlotMotionCustom | boolean) => {
    const allowFade = typeof c === 'boolean' ? c : c.allowDynamicTransition;
    return {
      opacity: 0,
      scale: 0.9,
      zIndex: 5,
      pointerEvents: 'none' as const,
      transition: allowFade
        ? {
            opacity: { duration: 0.29, ease: EASE_OUT_EXPO },
            scale: { duration: 0.29, ease: EASE_OUT_EXPO },
            zIndex: { duration: 0 },
          }
        : { duration: 0 },
    };
  },
};

const SLOT_SWAP_VARIANTS = {
  enter: (allowSwap: boolean) =>
    allowSwap ? { y: '72%', opacity: 0 } : { y: '0%', opacity: 1 },
  center: { y: '0%', opacity: 1 },
  exit: (allowSwap: boolean) =>
    allowSwap
      ? {
          y: '-72%',
          opacity: 0,
          pointerEvents: 'none' as const,
          transition: {
            y: SLOT_SWAP_SPRING,
            opacity: { duration: 0.2, ease: EASE_OUT_EXPO },
          },
        }
      : {
          opacity: 0,
          transition: { duration: 0 },
        },
};

const SLOT_SWAP_REDUCED_VARIANTS = {
  enter: { opacity: 0 },
  center: { opacity: 1 },
  exit: { opacity: 0, transition: { duration: 0.14 } },
};

interface SlotCardProps {
  event: RoutineEvent;
  eventContentKey?: string;
  onSelect: (event: RoutineEvent) => void;
  theme?: 'light' | 'dark';
  isDimmed?: boolean;
  isHighlighted?: boolean;
  highlightPhase?: 'lifted' | 'settling' | null;
  highlightSeq?: number;
  totalDayMinutes?: number;
  startupDelay?: number;
  animateEntrance?: boolean;
  animateDynamicMount?: boolean;
  laneIndex?: number;
  laneCount?: number;
}

/**
 * Bold, gently curved geometric crimson exclamation mark for Exam / CT tile corners.
 */
export const GeometricExamExclamationMark: React.FC<{
  className?: string;
  outlineColor: string;
  fillColor?: string;
}> = ({ className, outlineColor, fillColor = '#9E2C2C' }) => (
  <svg
    viewBox="0 0 15 26"
    fill="none"
    aria-hidden="true"
    className={`overflow-visible ${className ?? ''}`}
  >
    <path
      d="M7.5 2.8 Q7.6 1.2 9.3 1.7 L11.7 2.4 Q13.4 2.9 12.9 4.6 Q11.5 9.6 8.9 14.9 Q8.2 16.3 6.7 15.9 L5.8 15.65 Q4.2 15.2 4.8 13.8 Q7.0 8.5 7.5 2.8 Z"
      fill={fillColor}
      stroke={outlineColor}
      strokeWidth="2.4"
      strokeLinejoin="round"
      strokeLinecap="round"
      paintOrder="stroke"
    />
    <rect
      x="2.2"
      y="18.5"
      width="5.2"
      height="5.2"
      rx="1.6"
      transform="rotate(14 4.8 21.1)"
      fill={fillColor}
      stroke={outlineColor}
      strokeWidth="2.4"
      strokeLinejoin="round"
      paintOrder="stroke"
    />
  </svg>
);

/**
 * Extracts clean course code before colon (e.g. "Math 2127: Numerical Analysis" -> "Math 2127")
 */
function extractCourseCode(subject: string): string {
  if (!subject) return '';
  const colonIndex = subject.indexOf(':');
  if (colonIndex !== -1) {
    return subject.slice(0, colonIndex).trim();
  }
  return subject.trim();
}

/**
 * Splits a course code into two balanced stacked lines for narrow CT blocks
 * (e.g. "Math 2127" -> { line1: "Math", line2: "2127" }, "MSE 2101" -> { line1: "MSE", line2: "2101" })
 */
function splitCourseCodeLines(courseCode: string): { line1: string; line2: string } {
  const trimmed = (courseCode || '').trim();
  if (!trimmed) return { line1: 'CT', line2: '' };

  const codeMatch = trimmed.match(/^([A-Za-z]+(?:\s+[A-Za-z]+)*)\s*(\d{3,4}[A-Za-z]?)(?:\s+.*)?$/);
  if (codeMatch) {
    return {
      line1: codeMatch[1].trim(),
      line2: codeMatch[2].trim(),
    };
  }

  const firstSpace = trimmed.indexOf(' ');
  if (firstSpace !== -1) {
    return {
      line1: trimmed.slice(0, firstSpace).trim(),
      line2: trimmed.slice(firstSpace + 1).trim(),
    };
  }

  return { line1: trimmed, line2: '' };
}

/**
 * Compact 12-hour start time without AM/PM suffix (e.g. "15:30" -> "3:30")
 */
function formatCompactStartTime(timeStr: string): string {
  return formatTo12Hour(timeStr).replace(/\s*(am|pm)$/i, '').trim();
}

export const SlotCard: React.FC<SlotCardProps> = React.memo(({
  event,
  eventContentKey,
  onSelect,
  theme = 'light',
  isDimmed = false,
  isHighlighted = false,
  highlightPhase = null,
  highlightSeq = 0,
  totalDayMinutes = TOTAL_DAY_MINUTES,
  startupDelay = 0.38,
  animateEntrance = true,
  animateDynamicMount = false,
  laneIndex = 0,
  laneCount = 1,
}) => {
  const [shouldAnimateEntrance] = useState(animateEntrance);
  const [isLifting, setIsLifting] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const { leftPercent, widthPercent, durationMinutes } = calculateSlotGeometry(
    event.startTime,
    event.endTime,
    totalDayMinutes
  );

  const meta = parseAlternatingSchedule(event.type, event.subject, event.syllabus);
  const safeLaneCount = Math.max(1, laneCount);
  const isSplit = safeLaneCount > 1;
  const isCancelled = event.status === 'Cancelled';
  const isExam = meta.category === 'EXAM';
  const isLab = meta.category === 'LAB';
  const isNarrowExam = isExam && durationMinutes <= 55 && !isCancelled && !isSplit;
  const isDark = theme === 'dark';

  const totalGapPercent = (safeLaneCount - 1) * SPLIT_GAP_PERCENT;
  const heightPercent =
    safeLaneCount === 1 ? 100 : (100 - totalGapPercent) / safeLaneCount;
  const topPercent =
    safeLaneCount === 1 ? 0 : laneIndex * (heightPercent + SPLIT_GAP_PERCENT);
  const radiusClass = isSplit ? 'rounded-[calc(var(--radius-xl)-0.125rem)]' : 'rounded-xl';

  const isHighlightActive = isHighlighted || isLifting;
  const baseZIndex = isHighlightActive ? 35 : isCancelled ? 10 : isExam ? 13 : 11;

  const expandSpring = shouldReduceMotion
    ? { duration: 0.18, ease: EASE_OUT_EXPO }
    : SLOT_EXPAND_SPRING;

  const labPrefixMeasureRef = useRef<HTMLSpanElement | null>(null);
  const labSuffixMeasureRef = useRef<HTMLSpanElement | null>(null);
  const [labSegmentWidths, setLabSegmentWidths] = useState<{
    prefix: number;
    suffix: number;
  } | null>(null);

  const measureLabSegments = useCallback(() => {
    const prefixEl = labPrefixMeasureRef.current;
    const suffixEl = labSuffixMeasureRef.current;
    if (!prefixEl || !suffixEl) return;

    // offsetWidth reads unscaled local layout pixels even while ancestor scale transitions
    const nextPrefix = prefixEl.offsetWidth;
    const nextSuffix = suffixEl.offsetWidth;
    setLabSegmentWidths((prev) =>
      prev && prev.prefix === nextPrefix && prev.suffix === nextSuffix
        ? prev
        : { prefix: nextPrefix, suffix: nextSuffix }
    );
  }, []);

  useLayoutEffect(() => {
    if (!isLab || !meta.groupVariant) return;
    measureLabSegments();
  }, [isLab, meta.groupVariant, meta.hasReportDue, measureLabSegments]);

  useEffect(() => {
    if (!isLab || !meta.groupVariant || typeof document === 'undefined' || !document.fonts?.ready) {
      return;
    }
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (!cancelled) measureLabSegments();
    });
    return () => {
      cancelled = true;
    };
  }, [isLab, meta.groupVariant, meta.hasReportDue, measureLabSegments]);

  const labWidthTransition = shouldReduceMotion
    ? { duration: 0.16, ease: EASE_OUT_EXPO }
    : SLOT_LAB_WIDTH_SPRING;

  const labMorphSpring = shouldReduceMotion
    ? { duration: 0.16, ease: EASE_OUT_EXPO }
    : { ...SLOT_LAB_MORPH_SPRING, restDelta: 0.001, restSpeed: 0.01 };

  const labTextTransition = shouldReduceMotion
    ? { duration: 0.14, ease: EASE_OUT_EXPO }
    : isSplit
    ? {
        opacity: { duration: 0.14, ease: EASE_OUT_EXPO },
        x: SLOT_LAB_MORPH_SPRING,
        scale: { ...SLOT_LAB_MORPH_SPRING, restDelta: 0.001, restSpeed: 0.01 },
      }
    : {
        opacity: { duration: 0.24, delay: 0.03, ease: EASE_OUT_EXPO },
        x: { ...SLOT_LAB_MORPH_SPRING, delay: 0.02 },
        scale: { ...SLOT_LAB_MORPH_SPRING, delay: 0.02, restDelta: 0.001, restSpeed: 0.01 },
      };

  const laneTransition = shouldReduceMotion
    ? { duration: 0.2, ease: EASE_OUT_EXPO, zIndex: { duration: 0 } }
    : {
        top: SLOT_EXPAND_SPRING,
        height: SLOT_EXPAND_SPRING,
        left: SLOT_EXPAND_SPRING,
        width: SLOT_EXPAND_SPRING,
        scale: SLOT_EXPAND_SPRING,
        opacity: { duration: 0.29, ease: EASE_OUT_EXPO },
        zIndex: { duration: 0 },
      };

  const swapTransition = shouldReduceMotion
    ? { duration: 0.16, ease: EASE_OUT_EXPO }
    : {
        y: SLOT_SWAP_SPRING,
        opacity: { duration: 0.22, ease: EASE_OUT_EXPO },
      };

  const slotMotionCustom: SlotMotionCustom = {
    leftPercent,
    widthPercent,
    topPercent,
    heightPercent,
    baseZIndex,
    allowDynamicTransition: animateDynamicMount,
  };

  const resolvedContentKey =
    eventContentKey || `${event.day}-${event.startTime}-${event.subject}-${event.type}`;

  const innerRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const isLiftingRef = useRef(false);
  isLiftingRef.current = isLifting;
  const highlightBoxShadow = isDark
    ? '0 4px 10px rgba(0, 0, 0, 0.44), 0 14px 28px -4px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.09)'
    : '0 3px 8px rgba(28, 25, 23, 0.08), 0 13px 26px -4px rgba(28, 25, 23, 0.18), 0 0 0 1px rgba(28, 25, 23, 0.06)';

  const highlightControlsRef = useRef<Array<{ stop: () => void }>>([]);
  const highlightCycleIdRef = useRef(0);

  const stopHighlightAnimations = useCallback(() => {
    highlightControlsRef.current.forEach((ctrl) => ctrl.stop());
    highlightControlsRef.current = [];
  }, []);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const innerEl = innerRef.current;
    const shadowEl = shadowRef.current;

    // Phase 1: Lift & expand with spring physics and keep poised while viewport shifts + scaled dwell
    if (isHighlighted && highlightPhase === 'lifted') {
      setIsLifting(true);
      stopHighlightAnimations();
      highlightCycleIdRef.current += 1;

      if (prefersReducedMotion) {
        if (innerEl) innerEl.style.transform = '';
        if (shadowEl) {
          highlightControlsRef.current.push(
            animate(shadowEl, { opacity: 1 }, VIEW_TRANSITION)
          );
        }
        return;
      }

      if (innerEl) {
        highlightControlsRef.current.push(
          animate(innerEl, { y: -7.5, scale: 1.068 }, TILE_LIFT_SPRING)
        );
      }
      if (shadowEl) {
        highlightControlsRef.current.push(
          animate(shadowEl, { opacity: 1 }, TILE_SHADOW_LIFT_SPRING)
        );
      }
      return;
    }

    // Phase 2: After distance-scaled dwell once viewport finishes shifting (or if jump switched elsewhere), spring back to zero
    if ((isHighlighted && highlightPhase === 'settling') || (!isHighlighted && isLiftingRef.current)) {
      stopHighlightAnimations();
      const cycleId = ++highlightCycleIdRef.current;

      if (prefersReducedMotion) {
        if (innerEl) innerEl.style.transform = '';
        if (shadowEl) {
          const fadeOut = animate(shadowEl, { opacity: 0 }, VIEW_TRANSITION);
          highlightControlsRef.current.push(fadeOut);
          fadeOut.then(() => {
            if (highlightCycleIdRef.current !== cycleId) return;
            setIsLifting(false);
          });
        } else {
          setIsLifting(false);
        }
        return;
      }

      const promises: Promise<void>[] = [];
      if (innerEl) {
        const dropInner = animate(innerEl, { y: 0, scale: 1 }, TILE_DROP_SPRING);
        highlightControlsRef.current.push(dropInner);
        promises.push(dropInner.finished);
      }
      if (shadowEl) {
        const dropShadow = animate(shadowEl, { opacity: 0 }, TILE_SHADOW_DROP_SPRING);
        highlightControlsRef.current.push(dropShadow);
        promises.push(dropShadow.finished);
      }

      if (promises.length === 0) {
        setIsLifting(false);
        return;
      }

      Promise.all(promises).then(() => {
        if (highlightCycleIdRef.current !== cycleId) return;
        if (innerEl) innerEl.style.transform = '';
        setIsLifting(false);
      });
    }
  }, [
    isHighlighted,
    highlightPhase,
    highlightSeq,
    stopHighlightAnimations,
  ]);

  useEffect(() => {
    return () => {
      highlightCycleIdRef.current += 1;
      stopHighlightAnimations();
    };
  }, [stopHighlightAnimations]);

  const tileEntranceStyle = shouldAnimateEntrance
    ? ({ '--startup-delay': `${Math.round(startupDelay * 1000)}ms` } as React.CSSProperties)
    : undefined;
  const badgeEntranceStyle = shouldAnimateEntrance
    ? ({
        transformOrigin: '45% 85%',
        '--startup-delay': `${Math.round((startupDelay + 0.14) * 1000)}ms`,
      } as React.CSSProperties)
    : ({ transformOrigin: '45% 85%' } as React.CSSProperties);

  const courseCode = extractCourseCode(event.subject);
  const stackedCourseCode = splitCourseCodeLines(courseCode);
  const facultyInitials = formatFacultyInitials(event.teacher, event.type);
  const formattedStartTime = formatTo12Hour(event.startTime);
  const compactStartTime = formatCompactStartTime(event.startTime);

  const rawTypeLower = (event.type || '').trim().toLowerCase();
  const wideExamPillLabel = rawTypeLower === 'ct' ? 'CT' : 'Exam';

  // Unified Card Theme Classes
  const getThemeClasses = () => {
    if (isCancelled) {
      return isDark
        ? 'bg-transparent border-transparent text-stone-100 hover:bg-white/[0.03]'
        : 'bg-transparent border-transparent text-stone-900 hover:bg-black/[0.025]';
    }

    // Active Classes & Exams (unified crisp stone surface)
    return isDark
      ? 'bg-[#1E1D1C] border-transparent text-stone-100 shadow-[0_1px_2px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.035)] hover:bg-[#242321]'
      : 'bg-white border-transparent text-stone-900 shadow-[0_1px_2px_rgba(28,25,23,0.045)] hover:bg-stone-50';
  };

  let labFallbackLabel = 'Lab';
  if (isLab && !meta.groupVariant) {
    labFallbackLabel = meta.hasReportDue ? 'Lab · Report Due' : 'Lab';
  }

  const titleText = isCancelled
    ? `Canceled: ${event.subject}`
    : isNarrowExam
    ? `CT / Exam: ${event.subject} [${formatTo12Hour(event.startTime)} – ${formatTo12Hour(event.endTime)}]`
    : `${event.subject} [${formatTo12Hour(event.startTime)} – ${formatTo12Hour(event.endTime)}]`;

  const badgeGeometry = isNarrowExam
    ? { top: -7.5, right: -1.5, width: 14.5, height: 25 }
    : isSplit
    ? { top: -6, right: -1.5, width: 13, height: 22 }
    : { top: -8, right: -2, width: 17, height: 29 };

  return (
    <motion.div
      style={{ boxSizing: 'border-box' }}
      variants={SLOT_CONTAINER_VARIANTS}
      custom={slotMotionCustom}
      initial={animateDynamicMount ? 'enter' : false}
      animate="visible"
      exit="exit"
      transition={laneTransition}
      className="absolute overflow-visible"
    >
      <div
        onClick={(e) => {
          e.stopPropagation();
          onSelect(event);
        }}
        role="button"
        tabIndex={0}
        data-tour-class-card="true"
        data-narrow={isNarrowExam ? 'true' : undefined}
        data-dimmed={isDimmed ? 'true' : 'false'}
        data-highlight-active={!isCancelled && isHighlightActive ? 'true' : 'false'}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            onSelect(event);
          }
        }}
        title={titleText}
        className={`slot-card-tactile relative w-full h-full select-none cursor-pointer ${radiusClass} overflow-visible focus-visible:outline-none focus-visible:ring-1 ${
          isDimmed ? 'opacity-25' : 'opacity-100'
        } ${isDark ? 'focus-visible:ring-stone-100' : 'focus-visible:ring-stone-900'}`}
      >
        <div
          ref={isCancelled ? undefined : innerRef}
          style={tileEntranceStyle}
          className={`relative w-full h-full ${radiusClass} border transition-[color,background-color,border-color,border-radius] duration-200 ease-out group overflow-visible ${
            shouldAnimateEntrance ? 'startup-tile-in' : ''
          } ${!isCancelled && isHighlightActive ? 'will-change-transform' : ''} ${getThemeClasses()}`}
        >
          {!isCancelled && isHighlightActive && (
            <div
              ref={shadowRef}
              aria-hidden="true"
              style={{ opacity: 0, boxShadow: highlightBoxShadow }}
              className={`pointer-events-none absolute inset-0 ${radiusClass} will-change-[opacity]`}
            />
          )}

          <AnimatePresence initial={false}>
            {!isCancelled && isExam && (
              <motion.span
                key="exam-badge"
                aria-hidden="true"
                initial={
                  animateDynamicMount
                    ? { opacity: 0, y: 6, scale: 0.85, ...badgeGeometry }
                    : false
                }
                animate={{ opacity: 1, y: 0, scale: 1, ...badgeGeometry }}
                exit={{ opacity: 0, y: -6, scale: 0.85 }}
                transition={expandSpring}
                style={badgeEntranceStyle}
                className={`pointer-events-none absolute z-20 shrink-0 block ${
                  shouldAnimateEntrance ? 'startup-badge-in' : ''
                }`}
              >
                <GeometricExamExclamationMark
                  outlineColor={isDark ? '#100F0E' : '#EAE8E2'}
                  fillColor={isDark ? '#DC6B6B' : '#9E2C2C'}
                  className="w-full h-full block"
                />
              </motion.span>
            )}
          </AnimatePresence>

          {/* Clipped full-card inner box: clips swipe-up/enter-from-below swaps and half/full expansion cleanly */}
          <div className={`absolute inset-0 overflow-hidden ${radiusClass}`}>
            <AnimatePresence mode="popLayout" initial={false} custom={animateDynamicMount}>
              <motion.div
                key={resolvedContentKey}
                custom={animateDynamicMount}
                variants={shouldReduceMotion ? SLOT_SWAP_REDUCED_VARIANTS : SLOT_SWAP_VARIANTS}
                initial="enter"
                animate="center"
                exit="exit"
                transition={swapTransition}
                className="w-full h-full"
              >
                {isCancelled ? (
                  <div className="w-full h-full px-3 py-2.5">
                    <div className="relative w-full h-full">
                      <div className="absolute top-1/2 left-0 w-full -translate-y-1/2 pointer-events-none">
                        <motion.div
                          initial={false}
                          animate={{
                            x: isSplit ? -2 : 0,
                            scale: isSplit ? 12.5 / 14 : 1,
                          }}
                          transition={expandSpring}
                          style={{ transformOrigin: 'left center' }}
                          className="w-full"
                        >
                          <div
                            className={`font-bold text-sm font-sans tracking-tight leading-none line-through opacity-45 whitespace-nowrap truncate ${
                              isDark ? 'text-stone-100' : 'text-stone-900'
                            }`}
                          >
                            {courseCode}
                          </div>
                        </motion.div>
                      </div>
                      {meta.groupVariant && (
                        <div className="absolute top-1/2 right-0 -translate-y-1/2 pointer-events-none">
                          <motion.span
                            initial={false}
                            animate={{
                              opacity: isSplit ? 0.45 : 0,
                              x: isSplit ? 2 : 0,
                            }}
                            transition={expandSpring}
                            className={`block text-[10px] font-sans font-medium leading-none shrink-0 ${
                              isDark ? 'text-stone-400' : 'text-stone-500'
                            }`}
                          >
                            {meta.groupVariant}
                          </motion.span>
                        </div>
                      )}
                    </div>
                  </div>
                ) : isNarrowExam ? (
                  <div className="w-full h-full px-2 py-2 flex flex-col justify-between items-center text-center">
                    <div
                      className={`text-[9px] font-sans font-semibold uppercase tracking-wider leading-none shrink-0 ${
                        isDark ? 'text-stone-400' : 'text-stone-500'
                      }`}
                    >
                      {wideExamPillLabel}
                    </div>
                    <div
                      className={`flex flex-col items-center justify-center font-sans font-bold text-[11px] sm:text-xs tracking-tight leading-[1.08] ${
                        isDark ? 'text-stone-100' : 'text-stone-900'
                      }`}
                    >
                      <span className="whitespace-nowrap">{stackedCourseCode.line1}</span>
                      {stackedCourseCode.line2 && (
                        <span className="tabular-nums whitespace-nowrap">{stackedCourseCode.line2}</span>
                      )}
                    </div>
                    <div
                      className={`text-[9px] font-sans font-medium tabular-nums whitespace-nowrap shrink-0 leading-none ${
                        isDark ? 'text-stone-400' : 'text-stone-500'
                      }`}
                    >
                      {compactStartTime}
                    </div>
                  </div>
                ) : (
                  <div className="w-full h-full px-3 py-2.5">
                    <div className="relative w-full h-full">
                      {/* TOP ROW: Start time + concise/expanded group or exam indicator */}
                      <motion.div
                        initial={false}
                        animate={{
                          x: isSplit ? -2 : 0,
                          y: isSplit ? -5 : 0,
                          scale: isSplit ? 10 / 11 : 1,
                        }}
                        transition={expandSpring}
                        style={{ transformOrigin: 'left top' }}
                        className={`absolute top-0 left-0 right-0 flex items-center gap-1 min-w-0 text-[11px] font-sans font-medium leading-none tabular-nums ${
                          isExam ? 'pr-4' : ''
                        } ${isDark ? 'text-stone-400' : 'text-stone-500'}`}
                      >
                        <span className="whitespace-nowrap shrink-0 leading-none">
                          {formattedStartTime}
                        </span>
                        {isExam ? (
                          <>
                            <span
                              className={`shrink-0 leading-none ${
                                isDark ? 'text-stone-600' : 'text-stone-400'
                              }`}
                            >
                              ·
                            </span>
                            <span className="truncate min-w-0 leading-none font-semibold">
                              {wideExamPillLabel}
                            </span>
                          </>
                        ) : isLab ? (
                          <>
                            <span
                              className={`shrink-0 leading-none ${
                                isDark ? 'text-stone-600' : 'text-stone-400'
                              }`}
                            >
                              ·
                            </span>
                            {meta.groupVariant ? (
                              <span className="inline-flex items-center min-w-0 truncate leading-none tracking-tight">
                                <motion.span
                                  initial={false}
                                  animate={{
                                    width: isSplit ? 0 : (labSegmentWidths?.prefix ?? 'auto'),
                                  }}
                                  transition={labWidthTransition}
                                  className="inline-flex items-center overflow-hidden shrink-0"
                                >
                                  <motion.span
                                    ref={labPrefixMeasureRef}
                                    initial={false}
                                    animate={{
                                      opacity: isSplit ? 0 : 1,
                                      x: isSplit ? -6 : 0,
                                      scale: isSplit ? 0.86 : 1,
                                    }}
                                    transition={labTextTransition}
                                    style={{ transformOrigin: 'right center' }}
                                    className="inline-block whitespace-pre font-normal leading-none shrink-0"
                                  >
                                    {'Lab ('}
                                  </motion.span>
                                </motion.span>
                                <motion.span
                                  initial={false}
                                  animate={{
                                    scale: isSplit ? 1.04 : 1,
                                  }}
                                  transition={labMorphSpring}
                                  style={{ transformOrigin: 'center center' }}
                                  className="inline-block whitespace-nowrap font-medium leading-none shrink-0"
                                >
                                  {meta.groupVariant}
                                </motion.span>
                                <motion.span
                                  initial={false}
                                  animate={{
                                    width: isSplit ? 0 : (labSegmentWidths?.suffix ?? 'auto'),
                                  }}
                                  transition={labWidthTransition}
                                  className="inline-flex items-center overflow-hidden shrink-0"
                                >
                                  <motion.span
                                    ref={labSuffixMeasureRef}
                                    initial={false}
                                    animate={{
                                      opacity: isSplit ? 0 : 1,
                                      x: isSplit ? -5 : 0,
                                      scale: isSplit ? 0.86 : 1,
                                    }}
                                    transition={labTextTransition}
                                    style={{ transformOrigin: 'left center' }}
                                    className="inline-block whitespace-pre font-normal leading-none shrink-0"
                                  >
                                    {meta.hasReportDue ? ') · Report Due' : ')'}
                                  </motion.span>
                                </motion.span>
                              </span>
                            ) : (
                              <span className="truncate min-w-0 leading-none tracking-tight">
                                {labFallbackLabel}
                              </span>
                            )}
                          </>
                        ) : null}
                      </motion.div>

                      {/* COURSE CODE: Moves smoothly from split bottom-left to single vertical middle-left & expands */}
                      <div className="absolute top-1/2 left-0 w-full -translate-y-1/2 pointer-events-none">
                        <motion.div
                          initial={false}
                          animate={{
                            x: isSplit ? -2 : 0,
                            y: isSplit ? 6.5 : 0,
                            scale: isSplit ? 12.5 / 14 : 1,
                          }}
                          transition={expandSpring}
                          style={{ transformOrigin: 'left center' }}
                          className="w-full"
                        >
                          <div
                            className={`font-bold text-sm font-sans tracking-tight leading-none whitespace-nowrap overflow-visible ${
                              isDark ? 'text-stone-100' : 'text-stone-900'
                            }`}
                          >
                            {courseCode}
                          </div>
                        </motion.div>
                      </div>

                      {/* ROOM & FACULTY: Glides smoothly from split bottom-right to single bottom-left & expands */}
                      <motion.div
                        initial={false}
                        animate={{
                          x: isSplit ? 2 : 0,
                          y: isSplit ? 4.5 : 0,
                        }}
                        transition={expandSpring}
                        className="absolute bottom-0 left-0 right-0 flex items-center leading-none pointer-events-none"
                      >
                        <motion.div
                          initial={false}
                          animate={{
                            left: isSplit ? '100%' : '0%',
                            x: isSplit ? '-100%' : '0%',
                            scale: isSplit ? 10 / 11 : 1,
                            maxWidth: isSplit ? '58%' : '100%',
                          }}
                          transition={expandSpring}
                          style={{ transformOrigin: 'right bottom' }}
                          className={`relative inline-flex items-center gap-1 text-[11px] font-sans tabular-nums leading-none overflow-hidden whitespace-nowrap ${
                            isDark ? 'text-stone-400' : 'text-stone-500'
                          }`}
                        >
                          <span className="font-medium shrink-0 whitespace-nowrap">
                            {event.room || 'TBA'}
                          </span>
                          {facultyInitials && (
                            <>
                              <span
                                className={`shrink-0 ${
                                  isDark ? 'text-stone-600' : 'text-stone-400'
                                }`}
                              >
                                ·
                              </span>
                              <span className="font-normal truncate min-w-0">
                                {facultyInitials}
                              </span>
                            </>
                          )}
                        </motion.div>
                      </motion.div>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.div>
  );
});
