import React, { useCallback, useEffect, useRef, useState } from 'react';
import { animate } from 'motion/react';
import { RoutineEvent } from '../types/routine';
import {
  calculateSlotGeometry,
  formatTo12Hour,
  TOTAL_DAY_MINUTES,
} from '../utils/timeCalculations';
import { parseAlternatingSchedule } from '../utils/alternatingLabEngine';
import { formatFacultyInitials } from '../utils/facultyUtils';
import { VIEW_TRANSITION } from '../utils/springs';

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

interface SlotCardProps {
  event: RoutineEvent;
  onSelect: (event: RoutineEvent) => void;
  theme?: 'light' | 'dark';
  isDimmed?: boolean;
  isHighlighted?: boolean;
  highlightPhase?: 'lifted' | 'settling' | null;
  highlightSeq?: number;
  totalDayMinutes?: number;
  startupDelay?: number;
  animateEntrance?: boolean;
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
  onSelect,
  theme = 'light',
  isDimmed = false,
  isHighlighted = false,
  highlightPhase = null,
  highlightSeq = 0,
  totalDayMinutes = TOTAL_DAY_MINUTES,
  startupDelay = 0.38,
  animateEntrance = true,
  laneIndex = 0,
  laneCount = 1,
}) => {
  const [shouldAnimateEntrance] = useState(animateEntrance);
  const [isLifting, setIsLifting] = useState(false);

  const { leftPercent, widthPercent, durationMinutes } = calculateSlotGeometry(
    event.startTime,
    event.endTime,
    totalDayMinutes
  );

  const meta = parseAlternatingSchedule(event.type, event.subject, event.syllabus);
  const isSplit = laneCount > 1;
  const isCancelled = event.status === 'Cancelled';
  const isExam = meta.category === 'EXAM';
  const isLab = meta.category === 'LAB';
  const isNarrowExam = isExam && durationMinutes <= 55 && !isCancelled && !isSplit;
  const isDark = theme === 'dark';

  const splitGapPx = 3;
  const splitTotalGapPx = Math.max(0, laneCount - 1) * splitGapPx;
  const splitHeightExpr = `(100% - ${splitTotalGapPx}px) / ${laneCount}`;
  const laneStyle: React.CSSProperties = isSplit
    ? {
        top:
          laneIndex === 0
            ? '0px'
            : `calc(${laneIndex} * (${splitHeightExpr} + ${splitGapPx}px))`,
        height: `calc(${splitHeightExpr})`,
      }
    : {};
  const verticalPositionClass = isSplit ? '' : 'inset-y-0 h-full';
  const radiusClass = isSplit ? 'rounded-[10px]' : 'rounded-xl';

  const innerRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const isLiftingRef = useRef(false);
  isLiftingRef.current = isLifting;

  const isHighlightActive = isHighlighted || isLifting;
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
  const facultyInitials = formatFacultyInitials(event.teacher);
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
      ? 'bg-[#1E1D1C] border-transparent text-stone-100 hover:bg-[#242321]'
      : 'bg-white border-transparent text-stone-900 hover:bg-stone-50';
  };

  // 0. CANCELED SLOT CARD: Quiet, borderless, baseline-aligned strikethrough CourseCode only
  if (isCancelled) {
    return (
      <div
        onClick={(e) => {
          e.stopPropagation();
          onSelect(event);
        }}
        style={{
          left: `${leftPercent}%`,
          width: `${widthPercent}%`,
          ...laneStyle,
          boxSizing: 'border-box',
        }}
        role="button"
        tabIndex={0}
        data-tour-class-card="true"
        data-dimmed={isDimmed ? 'true' : 'false'}
        data-highlight-active="false"
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            onSelect(event);
          }
        }}
        title={`Canceled: ${event.subject}`}
        className={`slot-card-tactile absolute ${verticalPositionClass} z-10 select-none cursor-pointer ${radiusClass} focus-visible:outline-none focus-visible:ring-1 ${
          isDimmed ? 'opacity-25' : 'opacity-100'
        } ${isDark ? 'focus-visible:ring-stone-100' : 'focus-visible:ring-stone-900'}`}
      >
        <div
          style={tileEntranceStyle}
          className={`w-full h-full ${radiusClass} border transition-colors duration-200 ease-out ${
            isSplit
              ? 'flex items-center justify-between gap-2 px-2.5 py-[5px]'
              : 'flex flex-col justify-between px-3 py-2.5'
          } ${shouldAnimateEntrance ? 'startup-tile-in' : ''} ${getThemeClasses()}`}
        >
          {isSplit ? (
            <>
              <span
                className={`font-bold text-[12.5px] font-sans tracking-tight leading-none line-through opacity-45 whitespace-nowrap truncate ${
                  isDark ? 'text-stone-100' : 'text-stone-900'
                }`}
              >
                {courseCode}
              </span>
              {meta.groupVariant && (
                <span
                  className={`text-[10px] font-sans font-medium leading-none opacity-45 shrink-0 ${
                    isDark ? 'text-stone-400' : 'text-stone-500'
                  }`}
                >
                  {meta.groupVariant}
                </span>
              )}
            </>
          ) : (
            <>
              {/* Invisible top timestamp placeholder matching active tile height */}
              <div
                aria-hidden="true"
                className="invisible flex items-center gap-1 min-w-0 shrink-0 text-[11px] font-sans font-medium leading-none tabular-nums"
              >
                <span className="whitespace-nowrap shrink-0 leading-none">{formattedStartTime}</span>
              </div>

              {/* Middle Course Code aligned on the exact same horizontal baseline as active tiles */}
              <div className="my-auto w-full overflow-visible">
                <div
                  className={`font-bold text-sm font-sans tracking-tight leading-tight line-through opacity-45 whitespace-nowrap overflow-visible ${
                    isDark ? 'text-stone-100' : 'text-stone-900'
                  }`}
                >
                  {courseCode}
                </div>
              </div>

              {/* Invisible bottom row placeholder preserving exact middle-row vertical centering */}
              <div
                aria-hidden="true"
                className="invisible text-[11px] font-sans shrink-0 leading-none"
              >
                &nbsp;
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // 1. NARROW CT / EXAM BLOCK (<= 55 mins): Compact centered layout with two-row stacked course code
  if (isNarrowExam) {
    return (
      <div
        onClick={(e) => {
          e.stopPropagation();
          onSelect(event);
        }}
        style={{
          left: `${leftPercent}%`,
          width: `${widthPercent}%`,
          boxSizing: 'border-box',
        }}
        role="button"
        tabIndex={0}
        data-tour-class-card="true"
        data-narrow="true"
        data-dimmed={isDimmed ? 'true' : 'false'}
        data-highlight-active={isHighlightActive ? 'true' : 'false'}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            onSelect(event);
          }
        }}
        title={`CT / Exam: ${event.subject} [${formatTo12Hour(event.startTime)} – ${formatTo12Hour(event.endTime)}]`}
        className={`slot-card-tactile absolute inset-y-0 select-none cursor-pointer rounded-xl h-full overflow-visible focus-visible:outline-none focus-visible:ring-1 ${
          isDimmed ? 'opacity-25' : 'opacity-100'
        } ${
          isDark ? 'focus-visible:ring-stone-100' : 'focus-visible:ring-stone-900'
        } ${isHighlightActive ? 'z-[35]' : 'z-[12]'}`}
      >
        <div
          ref={innerRef}
          style={tileEntranceStyle}
          className={`relative w-full h-full rounded-xl border transition-colors duration-200 ease-out flex flex-col justify-between items-center text-center px-2 py-2 overflow-visible ${
            shouldAnimateEntrance ? 'startup-tile-in' : ''
          } ${isHighlightActive ? 'will-change-transform' : ''} ${getThemeClasses()}`}
        >
          {isHighlightActive && (
            <div
              ref={shadowRef}
              aria-hidden="true"
              style={{ opacity: 0, boxShadow: highlightBoxShadow }}
              className="pointer-events-none absolute inset-0 rounded-xl will-change-[opacity]"
            />
          )}
          <span
            aria-hidden="true"
            style={badgeEntranceStyle}
            className={`pointer-events-none absolute -top-[7.5px] -right-[1.5px] w-[14.5px] h-[25px] z-20 shrink-0 block ${
              shouldAnimateEntrance ? 'startup-badge-in' : ''
            }`}
          >
            <GeometricExamExclamationMark
              outlineColor={isDark ? '#100F0E' : '#EAE8E2'}
              fillColor={isDark ? '#DC6B6B' : '#9E2C2C'}
              className="w-full h-full block"
            />
          </span>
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
      </div>
    );
  }

  // Subline label for laboratory without rounded pill capsule
  let labSubline = '';
  if (isLab) {
    if (meta.groupVariant && meta.hasReportDue) {
      labSubline = `Lab (${meta.groupVariant}) · Report Due`;
    } else if (meta.groupVariant) {
      labSubline = `Lab (${meta.groupVariant})`;
    } else if (meta.hasReportDue) {
      labSubline = 'Lab · Report Due';
    } else {
      labSubline = 'Lab';
    }
  }

  // 2. STANDARD & WIDE EXAM SLOT CARD (THREE-TIER VERTICAL STACK)
  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onSelect(event);
      }}
      style={{
        left: `${leftPercent}%`,
        width: `${widthPercent}%`,
        ...laneStyle,
        boxSizing: 'border-box',
      }}
      role="button"
      tabIndex={0}
      data-tour-class-card="true"
      data-dimmed={isDimmed ? 'true' : 'false'}
      data-highlight-active={isHighlightActive ? 'true' : 'false'}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          onSelect(event);
        }
      }}
      title={`${event.subject} [${formatTo12Hour(event.startTime)} – ${formatTo12Hour(event.endTime)}]`}
      className={`slot-card-tactile absolute ${verticalPositionClass} select-none cursor-pointer ${radiusClass} overflow-visible focus-visible:outline-none focus-visible:ring-1 ${
        isDimmed ? 'opacity-25' : 'opacity-100'
      } ${
        isDark ? 'focus-visible:ring-stone-100' : 'focus-visible:ring-stone-900'
      } ${isHighlightActive ? 'z-[35]' : isExam ? 'z-[12]' : 'z-10'}`}
    >
      <div
        ref={innerRef}
        style={tileEntranceStyle}
        className={`relative w-full h-full ${radiusClass} border transition-colors duration-200 ease-out group flex flex-col justify-between ${
          isSplit ? 'px-2.5 py-[5px]' : 'px-3 py-2.5'
        } overflow-visible ${shouldAnimateEntrance ? 'startup-tile-in' : ''} ${
          isHighlightActive ? 'will-change-transform' : ''
        } ${getThemeClasses()}`}
      >
        {isHighlightActive && (
          <div
            ref={shadowRef}
            aria-hidden="true"
            style={{ opacity: 0, boxShadow: highlightBoxShadow }}
            className={`pointer-events-none absolute inset-0 ${radiusClass} will-change-[opacity]`}
          />
        )}
        {isExam && (
          <span
            aria-hidden="true"
            style={badgeEntranceStyle}
            className={`pointer-events-none absolute z-20 shrink-0 block ${
              isSplit
                ? '-top-[6px] -right-[1.5px] w-[13px] h-[22px]'
                : '-top-[8px] -right-[2px] w-[17px] h-[29px]'
            } ${shouldAnimateEntrance ? 'startup-badge-in' : ''}`}
          >
            <GeometricExamExclamationMark
              outlineColor={isDark ? '#100F0E' : '#EAE8E2'}
              fillColor={isDark ? '#DC6B6B' : '#9E2C2C'}
              className="w-full h-full block"
            />
          </span>
        )}
        {isSplit ? (
          <>
            {/* COMPACT SPLIT TOP ROW: Start time + concise group/exam indicator (no secondary fluff) */}
            <div
              className={`flex items-center gap-1 min-w-0 shrink-0 text-[10px] font-sans font-medium leading-none tabular-nums ${
                isExam ? 'pr-3.5' : ''
              } ${isDark ? 'text-stone-400' : 'text-stone-500'}`}
            >
              <span className="whitespace-nowrap shrink-0 leading-none">{formattedStartTime}</span>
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
                  <span className="truncate min-w-0 leading-none font-semibold">
                    {meta.groupVariant || 'Lab'}
                  </span>
                </>
              ) : null}
            </div>

            {/* COMPACT SPLIT BOTTOM ROW: Bold Course Code on left, Room · Initials on right */}
            <div className="flex items-baseline justify-between gap-2 min-w-0 w-full shrink-0">
              <span
                className={`font-bold text-[12.5px] font-sans tracking-tight leading-none whitespace-nowrap shrink-0 ${
                  isDark ? 'text-stone-100' : 'text-stone-900'
                }`}
              >
                {courseCode}
              </span>
              <span
                className={`text-[10px] font-sans tabular-nums leading-none truncate min-w-0 text-right ${
                  isDark ? 'text-stone-400' : 'text-stone-500'
                }`}
              >
                <span className="font-medium">{event.room || 'TBA'}</span>
                {facultyInitials && (
                  <>
                    <span className={isDark ? 'text-stone-600' : 'text-stone-400'}> · </span>
                    <span className="font-normal">{facultyInitials}</span>
                  </>
                )}
              </span>
            </div>
          </>
        ) : (
          <>
            {/* TOP ROW: Left-aligned muted metadata line (e.g. "9:40 AM", "10:40 AM · Lab (A)", "9:40 AM · Exam") */}
            <div
              className={`flex items-center gap-1 min-w-0 shrink-0 text-[11px] font-sans font-medium leading-none tabular-nums ${
                isExam ? 'pr-4' : ''
              } ${isDark ? 'text-stone-400' : 'text-stone-500'}`}
            >
              <span className="whitespace-nowrap shrink-0 leading-none">{formattedStartTime}</span>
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
                  <span className="truncate min-w-0 leading-none tracking-tight">
                    {labSubline}
                  </span>
                </>
              ) : null}
            </div>

            {/* MIDDLE AREA: Left-aligned bold Course Code */}
            <div className="my-auto w-full overflow-visible">
              <div
                className={`font-bold text-sm font-sans tracking-tight leading-tight whitespace-nowrap overflow-visible ${
                  isDark ? 'text-stone-100' : 'text-stone-900'
                }`}
              >
                {courseCode}
              </div>
            </div>

            {/* BOTTOM ROW: Room and Faculty initials together (e.g. "MSE 312 · SA") */}
            <div
              className={`text-[11px] font-sans tabular-nums shrink-0 min-w-0 flex items-center gap-1 leading-none overflow-hidden ${
                isDark ? 'text-stone-400' : 'text-stone-500'
              }`}
            >
              <span className="font-medium shrink-0 whitespace-nowrap">{event.room || 'TBA'}</span>
              {facultyInitials && (
                <>
                  <span
                    className={`shrink-0 ${
                      isDark ? 'text-stone-600' : 'text-stone-400'
                    }`}
                  >
                    ·
                  </span>
                  <span className="font-normal truncate min-w-0">{facultyInitials}</span>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
});

