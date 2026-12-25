import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';
import { RoutineEvent, TermFinalExam } from '../types/routine';
import { timeToMinutes, formatTo12Hour } from '../utils/timeCalculations';
import { parseAlternatingSchedule } from '../utils/alternatingLabEngine';
import { formatFacultyInitials } from '../utils/facultyUtils';
import { formatCompactRoom } from '../utils/roomUtils';
import {
  AT_A_GLANCE_RESIZE_SPRING,
  CARD_INTERACTION_SPRING,
  EASE_OUT_EXPO,
  MICRO_FADE_TRANSITION,
  startupPopTransition,
  startupTextTransition,
  TACTILE_SPRING,
} from '../utils/springs';
import { GeometricExamExclamationMark } from './SlotCard';
import {
  getTermFinalRelativeLabel,
  isTermFinalUpcoming,
  sortTermFinalsChronologically,
} from '../utils/termFinalUtils';

interface AtAGlanceWidgetProps {
  events: RoutineEvent[];
  onSelectEvent: (event: RoutineEvent) => void;
  theme?: 'light' | 'dark';
  selectedGroup?: 'All' | 'Group A' | 'Group B';
  assignmentsCount?: number;
  onOpenAssignments?: () => void;
  isTermFinalMode?: boolean;
  termFinals?: TermFinalExam[];
  nowMs?: number;
  onSelectTermFinal?: (exam: TermFinalExam) => void;
}

interface UpcomingEntry {
  event: RoutineEvent;
  relativeLabel: string;
}

interface SortedUpcomingEntry extends UpcomingEntry {
  dayDiff: number;
  startMins: number;
  endMins: number;
  groupVariant: 'A' | 'B' | 'A/B' | null;
  sortScore: number;
}

const DAY_TO_WEEKDAY: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

function getGroupPriorityRank(variant: 'A' | 'B' | 'A/B' | null): number {
  if (variant === 'A') return 0;
  if (variant === 'B') return 1;
  if (variant === 'A/B') return 2;
  return 3;
}

function getEventKey(event: RoutineEvent): string {
  return event.id || `${event.day}-${event.startTime}-${event.endTime}-${event.subject}-${event.type}`;
}

/**
 * Parses compact hero room text (part before any dash) into stacked lines on &, /, or ,.
 */
function parseHeroRooms(rawRoom?: string): { lines: string[]; isMultiRoom: boolean } {
  const compact = formatCompactRoom(rawRoom, '');
  if (!compact) return { lines: ['TBA'], isMultiRoom: false };
  const parts = compact
    .split(/\s*[&/,]\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  return {
    lines: parts.length > 0 ? parts : ['TBA'],
    isMultiRoom: parts.length > 1,
  };
}

interface AnimatedHeightFrameProps {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  shouldReduceMotion: boolean;
}

/**
 * Observes intrinsic content height via ResizeObserver and smoothly animates the outer
 * frame height without applying scale transforms (keeping superellipse corners, text
 * baselines, and outer card shadows crisp and undistorted).
 */
const AnimatedHeightFrame: React.FC<AnimatedHeightFrameProps> = ({
  children,
  className = '',
  innerClassName = '',
  shouldReduceMotion,
}) => {
  const contentRef = useRef<HTMLDivElement | null>(null);
  const heightMV = useMotionValue<number | string>('auto');
  const initializedRef = useRef(false);
  const lastTargetRef = useRef<number | null>(null);
  const activeAnimRef = useRef<ReturnType<typeof animate> | null>(null);

  useLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) return;

    const applyHeight = (nextHeight: number) => {
      if (nextHeight <= 0) return;

      if (!initializedRef.current) {
        initializedRef.current = true;
        lastTargetRef.current = nextHeight;
        heightMV.jump(nextHeight);
        return;
      }

      if (lastTargetRef.current !== null && Math.abs(nextHeight - lastTargetRef.current) < 0.5) {
        return;
      }

      lastTargetRef.current = nextHeight;
      activeAnimRef.current?.stop();

      if (shouldReduceMotion) {
        heightMV.jump(nextHeight);
        return;
      }

      activeAnimRef.current = animate(heightMV, nextHeight, AT_A_GLANCE_RESIZE_SPRING);
    };

    const measure = () => {
      const rect = el.getBoundingClientRect();
      applyHeight(rect.height);
    };

    measure();

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const borderBoxHeight = entry.borderBoxSize?.[0]?.blockSize;
      applyHeight(borderBoxHeight ?? el.getBoundingClientRect().height);
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      activeAnimRef.current?.stop();
    };
  }, [heightMV, shouldReduceMotion]);

  return (
    <motion.div
      style={{ height: heightMV }}
      className={`overflow-hidden ${className}`}
    >
      <div ref={contentRef} className={`relative ${innerClassName}`}>
        {children}
      </div>
    </motion.div>
  );
};

export const AtAGlanceWidget: React.FC<AtAGlanceWidgetProps> = React.memo(({
  events,
  onSelectEvent,
  theme = 'light',
  selectedGroup = 'All',
  assignmentsCount = 0,
  onOpenAssignments,
  isTermFinalMode = false,
  termFinals = [],
  nowMs,
  onSelectTermFinal,
}) => {
  const isDark = theme === 'dark';
  const shouldReduceMotion = Boolean(useReducedMotion());
  const effectiveNowMs = nowMs ?? Date.now();
  const now = new Date(effectiveNowMs);
  const todayDayNum = now.getDay();
  const currentMins = now.getHours() * 60 + now.getMinutes();

  const initialModeRef = useRef(isTermFinalMode);
  const [hasSwitchedAway, setHasSwitchedAway] = useState(false);

  const isColdStartup = !hasSwitchedAway && isTermFinalMode === initialModeRef.current;

  useEffect(() => {
    if (isTermFinalMode !== initialModeRef.current) {
      setHasSwitchedAway(true);
    }
  }, [isTermFinalMode]);

  const heroEntryTransition = isColdStartup
    ? startupPopTransition(0.14, 0.24)
    : CARD_INTERACTION_SPRING;

  const heroSlideVariants = {
    enter: shouldReduceMotion
      ? { opacity: 0 }
      : { opacity: 0, y: 16, scale: 0.985 },
    center: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: shouldReduceMotion
        ? { duration: 0.14, ease: EASE_OUT_EXPO }
        : {
            y: AT_A_GLANCE_RESIZE_SPRING,
            scale: AT_A_GLANCE_RESIZE_SPRING,
            opacity: { duration: 0.145, ease: EASE_OUT_EXPO },
          },
    },
    exit: shouldReduceMotion
      ? { opacity: 0, transition: { duration: 0.1 } }
      : {
          opacity: 0,
          y: -12,
          scale: 0.985,
          transition: {
            duration: 0.13,
            ease: [0.4, 0, 0.2, 1] as const,
          },
        },
  };

  const secondarySlideVariants = {
    enter: shouldReduceMotion
      ? { opacity: 0 }
      : { opacity: 0, y: 14, scale: 0.988 },
    center: (delay: number) => ({
      opacity: 1,
      y: 0,
      scale: 1,
      transition: shouldReduceMotion
        ? { duration: 0.14, ease: EASE_OUT_EXPO }
        : {
            y: { ...AT_A_GLANCE_RESIZE_SPRING, delay },
            scale: { ...AT_A_GLANCE_RESIZE_SPRING, delay },
            opacity: { duration: 0.145, delay, ease: EASE_OUT_EXPO },
          },
    }),
    exit: shouldReduceMotion
      ? { opacity: 0, transition: { duration: 0.1 } }
      : {
          opacity: 0,
          y: -10,
          scale: 0.985,
          transition: {
            duration: 0.12,
            ease: [0.4, 0, 0.2, 1] as const,
          },
        },
  };

  const renderHeader = (title: string) => (
    <div className="flex items-end justify-between gap-2 mb-3 px-1">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={startupTextTransition(0.12)}
        className="relative pb-0.5 min-w-0"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.h2
            id="at-a-glance-heading"
            key={title}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={MICRO_FADE_TRANSITION}
            className={`font-['Newsreader',Georgia,serif] text-[1.1875rem] font-semibold tracking-[-0.015em] leading-snug ${
              isDark ? 'text-stone-100' : 'text-stone-900'
            }`}
          >
            {title}
          </motion.h2>
        </AnimatePresence>
      </motion.div>

      {onOpenAssignments && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 5 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={startupPopTransition(0.15)}
        >
          <motion.button
            type="button"
            onClick={onOpenAssignments}
            whileHover={{ y: -1.5, scale: 1.025 }}
            whileTap={{ scale: 0.94 }}
            transition={TACTILE_SPRING}
            className={`relative overflow-visible h-10 px-4 py-0 rounded-full text-xs font-medium leading-none inline-flex items-center justify-center transition-[background-color,border-color,box-shadow] duration-200 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 ${
              isDark
                ? 'bg-[#282624] border-0 text-stone-100 shadow-[0_1px_4px_rgba(0,0,0,0.16),0_5px_14px_-4px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.05)] hover:bg-[#302E2B] focus-visible:ring-stone-400'
                : 'bg-[#FFFDFB] border-0 text-stone-900 shadow-[0_1px_2px_rgba(42,26,20,0.02),0_3px_10px_-2px_rgba(42,26,20,0.032),0_8px_20px_-6px_rgba(42,26,20,0.022)] hover:bg-[#FAF3EC] focus-visible:ring-stone-500'
            }`}
          >
            {assignmentsCount > 0 && (
              <span
                aria-hidden="true"
                style={
                  {
                    transformOrigin: '45% 85%',
                    '--startup-delay': '240ms',
                  } as React.CSSProperties
                }
                className="startup-badge-in pointer-events-none absolute -top-[7px] -right-[1px] w-[12.5px] h-[21.5px] z-20 shrink-0 block"
              >
                <GeometricExamExclamationMark
                  outlineColor={isDark ? '#161514' : '#F6EFE8'}
                  fillColor={isDark ? '#E07862' : '#B4432C'}
                  className="w-full h-full block"
                />
              </span>
            )}
            <span className="leading-none">Assignments</span>
          </motion.button>
        </motion.div>
      )}
    </div>
  );

  const renderHeroRoomBlock = (rawRoom?: string, compact = false, animateStartup = false) => {
    const { lines, isMultiRoom } = parseHeroRooms(rawRoom);

    return (
      <div
        style={
          animateStartup
            ? ({ '--startup-delay': '210ms' } as React.CSSProperties)
            : undefined
        }
        className={`shrink-0 text-right mt-0.5 ${animateStartup ? 'startup-pop-in' : ''}`}
      >
        <div className="text-[11px] font-medium uppercase tracking-wider leading-none text-stone-400">
          {isMultiRoom ? 'ROOMS' : 'ROOM'}
        </div>
        <div
          className={`mt-1 flex flex-col items-end font-bold tracking-tight leading-tight tabular-nums ${
            compact ? 'text-lg sm:text-xl' : 'text-xl'
          } ${isDark ? 'text-stone-100' : 'text-stone-900'}`}
        >
          {lines.map((room, idx) => (
            <span key={`${room}-${idx}`} className="whitespace-nowrap">
              {room}
            </span>
          ))}
        </div>
      </div>
    );
  };

  const renderSecondaryRoom = (rawRoom?: string) => (
    <span
      className={`text-xs font-sans tabular-nums shrink-0 ${
        isDark ? 'text-stone-400' : 'text-stone-500'
      }`}
    >
      {formatCompactRoom(rawRoom)}
    </span>
  );

  // TERM FINAL MODE: UPCOMING EXAMS
  const upcomingFinals = useMemo(
    () =>
      isTermFinalMode
        ? sortTermFinalsChronologically(termFinals).filter((exam) =>
            isTermFinalUpcoming(exam, effectiveNowMs)
          )
        : [],
    [isTermFinalMode, termFinals, effectiveNowMs]
  );
  const heroExam = upcomingFinals[0] || null;
  const remainingExams = upcomingFinals.slice(1);

  const formatHeroScheduleLine = (event: RoutineEvent, relativeLabel: string) => {
    const timeRange = `${formatTo12Hour(event.startTime)} – ${formatTo12Hour(event.endTime)}`;
    if (relativeLabel === 'Active Now') {
      return `Now, today at ${timeRange}`;
    }
    if (relativeLabel.startsWith('in ')) {
      return `Today at ${timeRange} (${relativeLabel})`;
    }
    return `${relativeLabel || event.day} at ${timeRange}`;
  };

  // STANDARD WEEKLY MODE: UPCOMING CLASSES (detects overlapping split hero slot)
  const { heroItems, secondaryItems } = useMemo((): {
    heroItems: UpcomingEntry[];
    secondaryItems: UpcomingEntry[];
  } => {
    if (isTermFinalMode) return { heroItems: [], secondaryItems: [] };

    const activeEvents = events.filter((e) => {
      if (e.status === 'Cancelled') return false;
      if (!selectedGroup || selectedGroup === 'All') return true;
      const meta = parseAlternatingSchedule(e.type, e.subject, e.syllabus);
      if (selectedGroup === 'Group A') {
        return meta.groupVariant !== 'B';
      }
      if (selectedGroup === 'Group B') {
        return meta.groupVariant !== 'A';
      }
      return true;
    });

    if (activeEvents.length === 0) return { heroItems: [], secondaryItems: [] };

    const upcoming: SortedUpcomingEntry[] = [];

    activeEvents.forEach((evt) => {
      const targetDayNum = DAY_TO_WEEKDAY[evt.day];
      if (targetDayNum === undefined) return;

      const evtStartMins = timeToMinutes(evt.startTime);
      const rawEndMins = timeToMinutes(evt.endTime);
      const evtEndMins = rawEndMins > evtStartMins ? rawEndMins : evtStartMins + 50;

      let dayDiff = (targetDayNum - todayDayNum + 7) % 7;

      // Advance immediately the moment the current session ends
      if (dayDiff === 0 && currentMins >= evtEndMins) {
        dayDiff = 7;
      }

      let relativeBadge = '';
      if (dayDiff === 0) {
        if (currentMins < evtStartMins) {
          const diffMins = evtStartMins - currentMins;
          if (diffMins < 60) {
            relativeBadge = `in ${diffMins}m`;
          } else {
            relativeBadge = 'Today';
          }
        } else {
          relativeBadge = 'Active Now';
        }
      } else if (dayDiff === 1) {
        relativeBadge = 'Tomorrow';
      }

      const meta = parseAlternatingSchedule(evt.type, evt.subject, evt.syllabus);
      const sortScore = dayDiff * 1440 + evtStartMins;
      upcoming.push({
        event: evt,
        relativeLabel: relativeBadge,
        dayDiff,
        startMins: evtStartMins,
        endMins: evtEndMins,
        groupVariant: meta.groupVariant,
        sortScore,
      });
    });

    upcoming.sort(
      (a, b) =>
        a.sortScore - b.sortScore ||
        getGroupPriorityRank(a.groupVariant) - getGroupPriorityRank(b.groupVariant) ||
        a.endMins - b.endMins
    );

    if (upcoming.length === 0) return { heroItems: [], secondaryItems: [] };

    const first = upcoming[0];
    let clusterMaxEnd = first.endMins;
    const heroCluster: SortedUpcomingEntry[] = [first];

    for (let i = 1; i < upcoming.length; i++) {
      const candidate = upcoming[i];
      if (candidate.dayDiff === first.dayDiff && candidate.startMins < clusterMaxEnd) {
        heroCluster.push(candidate);
        clusterMaxEnd = Math.max(clusterMaxEnd, candidate.endMins);
      } else {
        break;
      }
    }

    const displayedHero = heroCluster.slice(0, 2);
    const remaining = upcoming.filter((entry) => !displayedHero.includes(entry));

    return {
      heroItems: displayedHero.map((u) => ({ event: u.event, relativeLabel: u.relativeLabel })),
      secondaryItems: remaining
        .slice(0, 2)
        .map((u) => ({ event: u.event, relativeLabel: u.relativeLabel })),
    };
  }, [isTermFinalMode, events, selectedGroup, todayDayNum, currentMins]);

  const heroKey = useMemo(
    () => heroItems.map((h) => getEventKey(h.event)).join('|'),
    [heroItems]
  );
  const initialHeroKeyRef = useRef<string | null>(null);
  if (initialHeroKeyRef.current === null && heroKey) {
    initialHeroKeyRef.current = heroKey;
  }
  const shouldPlayHeroStartup = isColdStartup && heroKey === initialHeroKeyRef.current;

  const initialExamKeyRef = useRef<string | null>(null);
  const heroExamKey = heroExam?.id ?? '';
  if (initialExamKeyRef.current === null && heroExamKey) {
    initialExamKeyRef.current = heroExamKey;
  }
  const shouldPlayExamStartup = isColdStartup && heroExamKey === initialExamKeyRef.current;

  const splitSubject = (subject: string): { code: string; title: string } => {
    if (!subject) return { code: '', title: '' };
    const colonIndex = subject.indexOf(':');
    if (colonIndex !== -1) {
      return {
        code: subject.slice(0, colonIndex).trim(),
        title: subject.slice(colonIndex + 1).trim(),
      };
    }
    return { code: subject.trim(), title: '' };
  };

  const formatInlineDayTime = (event: RoutineEvent, relativeLabel: string, includeEnd = false) => {
    const start = formatTo12Hour(event.startTime);
    const dayPrefix =
      relativeLabel === 'Active Now' ? 'Now' : relativeLabel || event.day;
    if (includeEnd) {
      return `${dayPrefix}, ${start} – ${formatTo12Hour(event.endTime)}`;
    }
    return `${dayPrefix}, ${start}`;
  };

  const isHeroSplit = !isTermFinalMode && heroItems.length > 1;
  const isHeroEmpty = isTermFinalMode ? !heroExam : heroItems.length === 0;
  const isHeroClickable = !isHeroEmpty && !isHeroSplit;

  const heroCardSurfaceClass = isDark
    ? 'bg-[#252321] border-0 text-stone-100 shadow-[0_4px_12px_rgba(0,0,0,0.28),0_14px_34px_-8px_rgba(0,0,0,0.44),0_28px_56px_-16px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.075)] hover:bg-[#302E2B] hover:shadow-[0_6px_16px_rgba(0,0,0,0.34),0_18px_40px_-8px_rgba(0,0,0,0.5),0_32px_64px_-16px_rgba(0,0,0,0.44),inset_0_1px_0_rgba(255,255,255,0.095)]'
    : 'bg-[#FFFDFB] border-0 text-stone-900 shadow-[0_2px_6px_rgba(42,26,20,0.03),0_10px_26px_-6px_rgba(42,26,20,0.075),0_24px_48px_-14px_rgba(42,26,20,0.07)] hover:bg-[#FAF3EC]/90 hover:shadow-[0_4px_10px_rgba(42,26,20,0.04),0_14px_32px_-6px_rgba(42,26,20,0.095),0_28px_56px_-14px_rgba(42,26,20,0.09)]';
  const heroCardStaticSurfaceClass = isDark
    ? 'bg-[#252321] border-0 text-stone-100 shadow-[0_4px_12px_rgba(0,0,0,0.28),0_14px_34px_-8px_rgba(0,0,0,0.44),0_28px_56px_-16px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.075)]'
    : 'bg-[#FFFDFB] border-0 text-stone-900 shadow-[0_2px_6px_rgba(42,26,20,0.03),0_10px_26px_-6px_rgba(42,26,20,0.075),0_24px_48px_-14px_rgba(42,26,20,0.07)]';

  const renderTermFinalHeroContent = (exam: TermFinalExam) => {
    const relativeLabel = getTermFinalRelativeLabel(exam, effectiveNowMs);
    const datePrefix =
      relativeLabel === 'Active Now'
        ? `Now, today, ${exam.displayDate}`
        : relativeLabel
        ? `${relativeLabel}, ${exam.displayDate}`
        : `${exam.weekdayShort}, ${exam.displayDate}`;
    const timeRange = `${formatTo12Hour(exam.startTime)} – ${formatTo12Hour(exam.endTime)}`;

    return (
      <div className="px-5 py-4 sm:px-6 sm:py-5">
        {/* Top Row: Course Code + Title (left) & Co-Star ROOM Readout (right) */}
        <div className="flex justify-between items-start gap-4">
          <div
            style={
              shouldPlayExamStartup
                ? ({ '--startup-delay': '185ms' } as React.CSSProperties)
                : undefined
            }
            className={`min-w-0 ${shouldPlayExamStartup ? 'startup-text-in' : ''}`}
          >
            <div
              className={`text-xl font-bold tracking-tight leading-none ${
                isDark ? 'text-stone-100' : 'text-stone-900'
              }`}
            >
              {exam.courseCode}
              <span
                className={`font-semibold ${
                  isDark ? 'text-stone-400' : 'text-stone-500'
                }`}
              >
                {' · Term Final'}
              </span>
            </div>
            {exam.courseTitle && (
              <div
                className={`mt-1.5 text-sm font-normal leading-snug text-balance ${
                  isDark ? 'text-stone-400' : 'text-stone-500'
                }`}
              >
                {exam.courseTitle}
              </div>
            )}
            {(() => {
              const facultyInitials = formatFacultyInitials(exam.teacher, 'tf');
              if (!facultyInitials) return null;
              return (
                <div
                  className={`mt-1 text-xs font-medium leading-snug ${
                    isDark ? 'text-stone-400' : 'text-stone-500'
                  }`}
                >
                  {facultyInitials}
                </div>
              );
            })()}
          </div>

          {renderHeroRoomBlock(exam.room, false, shouldPlayExamStartup)}
        </div>

        {/* Bottom Row: High-Contrast Day & Time Range */}
        <div
          style={
            shouldPlayExamStartup
              ? ({ '--startup-delay': '215ms' } as React.CSSProperties)
              : undefined
          }
          className={`mt-3 pt-3 border-t flex items-center justify-between gap-2 ${
            shouldPlayExamStartup ? 'startup-text-in' : ''
          } ${isDark ? 'border-white/[0.075]' : 'border-black/[0.06]'}`}
        >
          <span
            className={`text-[16px] font-semibold font-sans tabular-nums tracking-[-0.01em] leading-snug ${
              isDark ? 'text-stone-100' : 'text-stone-900'
            }`}
          >
            {datePrefix} · {timeRange}
          </span>
        </div>
      </div>
    );
  };

  const renderSingleHeroContent = (entry: UpcomingEntry) => {
    const { event, relativeLabel } = entry;
    const { code, title } = splitSubject(event.subject);
    const alternating = parseAlternatingSchedule(event.type, event.subject, event.syllabus);
    const heroTypeStatus = `${event.type || ''} ${event.status || ''}`.toLowerCase();
    const isExam =
      alternating.category === 'EXAM' ||
      /\b(exam|ct|quiz|term\s*finals?|tf)\b/.test(heroTypeStatus);

    return (
      <div className="px-5 py-4 sm:px-6 sm:py-5">
        {/* Top Row: Course Code + Name (left) & Co-Star ROOM Readout (right) */}
        <div className="flex justify-between items-start gap-4">
          <div
            style={
              shouldPlayHeroStartup
                ? ({ '--startup-delay': '185ms' } as React.CSSProperties)
                : undefined
            }
            className={`min-w-0 ${shouldPlayHeroStartup ? 'startup-text-in' : ''}`}
          >
            <div
              className={`text-xl font-bold tracking-tight leading-none ${
                isDark ? 'text-stone-100' : 'text-stone-900'
              }`}
            >
              {code}
              {isExam && (
                <span
                  className={`font-semibold ${
                    isDark ? 'text-stone-400' : 'text-stone-500'
                  }`}
                >
                  {' · Exam'}
                </span>
              )}
            </div>
            {title && (
              <div
                className={`mt-1.5 text-sm font-normal leading-snug text-balance ${
                  isDark ? 'text-stone-400' : 'text-stone-500'
                }`}
              >
                {title}
              </div>
            )}
            {(() => {
              const facultyInitials = formatFacultyInitials(event.teacher, event.type);
              if (!facultyInitials) return null;
              return (
                <div
                  className={`mt-1 text-xs font-medium leading-snug ${
                    isDark ? 'text-stone-400' : 'text-stone-500'
                  }`}
                >
                  {facultyInitials}
                </div>
              );
            })()}
          </div>

          {renderHeroRoomBlock(event.room, false, shouldPlayHeroStartup)}
        </div>

        {/* Bottom Row: High-Contrast Day & Time Range */}
        <div
          style={
            shouldPlayHeroStartup
              ? ({ '--startup-delay': '215ms' } as React.CSSProperties)
              : undefined
          }
          className={`mt-3 pt-3 border-t flex items-center justify-between gap-2 ${
            shouldPlayHeroStartup ? 'startup-text-in' : ''
          } ${isDark ? 'border-white/[0.075]' : 'border-black/[0.06]'}`}
        >
          <span
            className={`text-[16px] font-semibold font-sans tabular-nums tracking-[-0.01em] leading-snug ${
              isDark ? 'text-stone-100' : 'text-stone-900'
            }`}
          >
            {formatHeroScheduleLine(event, relativeLabel)}
          </span>
          {!isExam && alternating.groupVariant && (
            <span className="text-[12px] font-semibold uppercase tracking-wide shrink-0 text-stone-400">
              {alternating.groupVariant}
            </span>
          )}
        </div>
      </div>
    );
  };

  const renderSplitHeroContent = (entries: UpcomingEntry[]) => {
    const [first, second] = entries;
    const sameWindow =
      first &&
      second &&
      first.event.day === second.event.day &&
      first.event.startTime === second.event.startTime &&
      first.event.endTime === second.event.endTime;

    return (
      <div className="flex flex-col">
        <div className="flex flex-col">
          {entries.map((entry, idx) => {
            const { event, relativeLabel } = entry;
            const { code, title } = splitSubject(event.subject);
            const alternating = parseAlternatingSchedule(event.type, event.subject, event.syllabus);
            const heroTypeStatus = `${event.type || ''} ${event.status || ''}`.toLowerCase();
            const isExam =
              alternating.category === 'EXAM' ||
              /\b(exam|ct|quiz|term\s*finals?|tf)\b/.test(heroTypeStatus);
            const facultyInitials = formatFacultyInitials(event.teacher, event.type);

            return (
              <React.Fragment key={getEventKey(event)}>
                {idx > 0 && (
                  <div
                    aria-hidden="true"
                    className={`mx-5 sm:mx-6 h-px ${
                      isDark ? 'bg-white/[0.075]' : 'bg-black/[0.06]'
                    }`}
                  />
                )}
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectEvent(event);
                  }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onSelectEvent(event);
                  }
                }}
                aria-label={[
                  code,
                  title || null,
                  isExam ? 'Exam' : alternating.groupVariant ? `Group ${alternating.groupVariant}` : null,
                  formatHeroScheduleLine(event, relativeLabel),
                  event.room ? `Room ${formatCompactRoom(event.room)}` : 'Room TBA',
                ]
                  .filter(Boolean)
                  .join(', ')}
                className={`px-5 py-4 sm:px-6 sm:py-5 cursor-pointer transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset ${
                  isDark
                    ? 'hover:bg-white/[0.03] focus-visible:ring-stone-400'
                    : 'hover:bg-[#FAF3EC]/90 focus-visible:ring-stone-500'
                } ${shouldPlayHeroStartup ? 'startup-text-in' : ''}`}
                style={
                  shouldPlayHeroStartup
                    ? ({ '--startup-delay': `${185 + idx * 30}ms` } as React.CSSProperties)
                    : undefined
                }
              >
                <div className="flex justify-between items-start gap-4">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span
                        className={`text-lg sm:text-xl font-bold tracking-tight leading-none truncate ${
                          isDark ? 'text-stone-100' : 'text-stone-900'
                        }`}
                      >
                        {code}
                      </span>
                      {isExam ? (
                        <span
                          className={`text-xs font-semibold shrink-0 ${
                            isDark ? 'text-stone-400' : 'text-stone-500'
                          }`}
                        >
                          · Exam
                        </span>
                      ) : alternating.groupVariant ? (
                        <span className="text-[12px] font-semibold uppercase tracking-wide shrink-0 text-stone-400">
                          {alternating.groupVariant}
                        </span>
                      ) : null}
                    </div>
                    {title && (
                      <div
                        className={`mt-1.5 text-xs sm:text-sm font-normal leading-snug truncate ${
                          isDark ? 'text-stone-400' : 'text-stone-500'
                        }`}
                      >
                        {title}
                      </div>
                    )}
                    {facultyInitials && (
                      <div
                        className={`mt-1 text-xs font-medium leading-snug truncate ${
                          isDark ? 'text-stone-400' : 'text-stone-500'
                        }`}
                      >
                        {facultyInitials}
                      </div>
                    )}
                    {!sameWindow && (
                      <div
                        className={`mt-2 text-xs font-semibold font-sans tabular-nums leading-snug ${
                          isDark ? 'text-stone-200' : 'text-stone-800'
                        }`}
                      >
                        {formatHeroScheduleLine(event, relativeLabel)}
                      </div>
                    )}
                  </div>

                  {renderHeroRoomBlock(event.room, true, shouldPlayHeroStartup)}
                </div>
              </div>
              </React.Fragment>
            );
          })}
        </div>

        {/* Shared Time Footer when both halves share the exact same slot */}
        {sameWindow && first && (
          <>
            <div
              aria-hidden="true"
              className={`mx-5 sm:mx-6 h-px ${
                isDark ? 'bg-white/[0.075]' : 'bg-black/[0.06]'
              }`}
            />
            <div
              style={
                shouldPlayHeroStartup
                  ? ({ '--startup-delay': '215ms' } as React.CSSProperties)
                  : undefined
              }
              className={`px-5 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between gap-2 ${
                shouldPlayHeroStartup ? 'startup-text-in' : ''
              }`}
            >
              <span
                className={`text-[15px] sm:text-[16px] font-semibold font-sans tabular-nums leading-snug ${
                  isDark ? 'text-stone-100' : 'text-stone-900'
                }`}
              >
                {formatHeroScheduleLine(first.event, first.relativeLabel)}
              </span>
            </div>
          </>
        )}
      </div>
    );
  };

  const heroContentKey = isTermFinalMode
    ? heroExam
      ? `exam:${heroExamKey}`
      : 'exam:empty'
    : heroItems.length > 0
    ? `weekly:${heroKey}`
    : 'weekly:empty';

  const handleHeroActivate = (e: React.MouseEvent | React.KeyboardEvent) => {
    if (!isHeroClickable) return;
    e.stopPropagation();
    if (isTermFinalMode && heroExam) {
      onSelectTermFinal?.(heroExam);
    } else if (!isTermFinalMode && heroItems[0]) {
      onSelectEvent(heroItems[0].event);
    }
  };

  const hasSecondary = isTermFinalMode
    ? remainingExams.length > 0
    : secondaryItems.length > 0;

  const heroAriaLabel = useMemo(() => {
    if (!isHeroClickable) return undefined;
    if (isTermFinalMode && heroExam) {
      return [
        heroExam.courseCode,
        heroExam.courseTitle || null,
        'Term Final',
        `${heroExam.displayDate}, ${formatTo12Hour(heroExam.startTime)} to ${formatTo12Hour(heroExam.endTime)}`,
        heroExam.room ? `Room ${formatCompactRoom(heroExam.room)}` : 'Room TBA',
      ]
        .filter(Boolean)
        .join(', ');
    }
    if (!isTermFinalMode && heroItems[0]) {
      const { event, relativeLabel } = heroItems[0];
      const { code, title } = splitSubject(event.subject);
      return [
        code,
        title || null,
        formatHeroScheduleLine(event, relativeLabel),
        event.room ? `Room ${formatCompactRoom(event.room)}` : 'Room TBA',
      ]
        .filter(Boolean)
        .join(', ');
    }
    return undefined;
  }, [isHeroClickable, isTermFinalMode, heroExam, heroItems]);

  return (
    <section
      data-tour-target="at-a-glance"
      aria-labelledby="at-a-glance-heading"
      className="mt-2 mb-6 select-none"
    >
      {renderHeader(isTermFinalMode ? 'Upcoming Exams' : 'Upcoming Classes')}

      <div className="flex flex-col">
        {/* Persistent Elevated Hero Card (Single, Vertically Split, Term Final, or Empty Queue) */}
        <motion.div
          data-tour-target="hero-tile"
          data-tour-class-card={isHeroClickable ? 'true' : undefined}
          initial={isColdStartup ? { opacity: 0, y: 12, scale: 0.98 } : false}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          whileHover={
            isHeroClickable
              ? { y: -2, scale: 1.008, transition: CARD_INTERACTION_SPRING }
              : undefined
          }
          whileTap={
            isHeroClickable
              ? { scale: 0.985, transition: CARD_INTERACTION_SPRING }
              : undefined
          }
          transition={heroEntryTransition}
          onClick={isHeroClickable ? handleHeroActivate : undefined}
          role={isHeroClickable ? 'button' : undefined}
          tabIndex={isHeroClickable ? 0 : undefined}
          aria-label={heroAriaLabel}
          onKeyDown={
            isHeroClickable
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleHeroActivate(e);
                  }
                }
              : undefined
          }
          className={`relative z-0 overflow-hidden rounded-[var(--se-tray-radius)] transition-[background-color,border-color,box-shadow] duration-200 ${
            isHeroClickable
              ? `cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${heroCardSurfaceClass} ${
                  isDark ? 'focus-visible:ring-stone-400' : 'focus-visible:ring-stone-500'
                }`
              : heroCardStaticSurfaceClass
          }`}
        >
          <AnimatedHeightFrame shouldReduceMotion={shouldReduceMotion}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={heroContentKey}
                variants={heroSlideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="w-full"
              >
                {isTermFinalMode ? (
                  heroExam ? (
                    renderTermFinalHeroContent(heroExam)
                  ) : (
                    <div
                      className={`px-5 py-5 sm:px-6 text-center text-xs font-sans ${
                        isDark ? 'text-stone-400' : 'text-stone-500'
                      }`}
                    >
                      No upcoming exams in queue
                    </div>
                  )
                ) : heroItems.length === 0 ? (
                  <div
                    className={`px-5 py-5 sm:px-6 text-center text-xs font-sans ${
                      isDark ? 'text-stone-400' : 'text-stone-500'
                    }`}
                  >
                    No upcoming classes in queue
                  </div>
                ) : isHeroSplit ? (
                  renderSplitHeroContent(heroItems)
                ) : (
                  renderSingleHeroContent(heroItems[0])
                )}
              </motion.div>
            </AnimatePresence>
          </AnimatedHeightFrame>
        </motion.div>

        {/* Secondary Upcoming Container: Smoothly collapses/expands with zero shadow clipping */}
        <AnimatePresence initial={false}>
          {hasSecondary && (
            <motion.div
              key="secondary-upcoming-collapse"
              initial={
                shouldReduceMotion
                  ? { opacity: 0, height: 0 }
                  : { opacity: 0, height: 0, y: -8, scale: 0.985 }
              }
              animate={{
                opacity: 1,
                height: 'auto',
                y: 0,
                scale: 1,
                transition: shouldReduceMotion
                  ? { duration: 0.14, ease: EASE_OUT_EXPO }
                  : {
                      height: AT_A_GLANCE_RESIZE_SPRING,
                      y: AT_A_GLANCE_RESIZE_SPRING,
                      scale: AT_A_GLANCE_RESIZE_SPRING,
                      opacity: { duration: 0.16, ease: EASE_OUT_EXPO },
                    },
              }}
              exit={{
                opacity: 0,
                height: 0,
                y: -8,
                scale: 0.985,
                transition: shouldReduceMotion
                  ? { duration: 0.1, ease: EASE_OUT_EXPO }
                  : {
                      height: AT_A_GLANCE_RESIZE_SPRING,
                      y: AT_A_GLANCE_RESIZE_SPRING,
                      scale: AT_A_GLANCE_RESIZE_SPRING,
                      opacity: { duration: 0.105, ease: EASE_OUT_EXPO },
                    },
              }}
              className="relative z-10 box-content overflow-hidden -mx-5 px-5 pb-5 -mb-5 pointer-events-none"
            >
              <div className="pt-2.5 sm:pt-3 pointer-events-auto">
                <motion.div
                  initial={isColdStartup ? { opacity: 0, y: 11, scale: 0.985 } : false}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={isColdStartup ? startupPopTransition(0.2, 0.24) : CARD_INTERACTION_SPRING}
                  className={`relative z-10 overflow-hidden rounded-[var(--se-tray-radius)] transition-[background-color,border-color,box-shadow] duration-200 ${
                    isDark
                      ? 'bg-[#252321] border-0 text-stone-100 shadow-[0_2px_6px_rgba(0,0,0,0.18),0_6px_18px_-6px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.045)]'
                      : 'bg-[#FFFDFB] border-0 text-stone-900 shadow-[0_1px_3px_rgba(42,26,20,0.02),0_4px_14px_-4px_rgba(42,26,20,0.036),0_12px_26px_-10px_rgba(42,26,20,0.026)]'
                  }`}
                >
                  <AnimatedHeightFrame
                    shouldReduceMotion={shouldReduceMotion}
                    innerClassName="flex flex-col"
                  >
                    <AnimatePresence mode="popLayout" initial={false}>
                      {isTermFinalMode
                        ? remainingExams.map((exam, idx) => {
                            const relativeLabel = getTermFinalRelativeLabel(exam, effectiveNowMs);
                            const normalizedRelative =
                              relativeLabel === 'Active Now' ? 'Today' : relativeLabel;
                            const dateTimeCompact = `${normalizedRelative || exam.displayDate}, ${formatTo12Hour(exam.startTime)}`;

                            return (
                              <motion.div
                                key={`exam:${exam.id}`}
                                custom={idx * 0.035}
                                variants={secondarySlideVariants}
                                initial="enter"
                                animate="center"
                                exit="exit"
                                style={
                                  isColdStartup
                                    ? ({
                                        '--startup-delay': `${Math.round((0.24 + idx * 0.035) * 1000)}ms`,
                                      } as React.CSSProperties)
                                    : undefined
                                }
                                className={`relative w-full overflow-hidden transition-colors duration-200 ease-out ${
                                  isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-[#FAF3EC]/90'
                                } ${isColdStartup ? 'startup-row-in' : ''}`}
                              >
                                {idx > 0 && (
                                  <div
                                    aria-hidden="true"
                                    className={`mx-5 sm:mx-6 h-px ${
                                      isDark ? 'bg-white/[0.075]' : 'bg-black/[0.06]'
                                    }`}
                                  />
                                )}
                                <motion.div
                                  data-tour-class-card="true"
                                  data-tour-target={idx === 0 ? 'upcoming-row-2' : undefined}
                                  whileHover={{ x: 2 }}
                                  whileTap={{ scale: 0.985 }}
                                  transition={CARD_INTERACTION_SPRING}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectTermFinal?.(exam);
                                  }}
                                  role="button"
                                  tabIndex={0}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      onSelectTermFinal?.(exam);
                                    }
                                  }}
                                  aria-label={[
                                    exam.courseCode,
                                    'Term Final',
                                    dateTimeCompact,
                                    exam.room ? `Room ${formatCompactRoom(exam.room)}` : 'Room TBA',
                                  ].join(', ')}
                                  className={`px-5 py-2.5 sm:px-6 sm:py-3 flex items-center justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset ${
                                    isDark
                                      ? 'focus-visible:ring-stone-400'
                                      : 'focus-visible:ring-stone-500'
                                  }`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <span
                                      className={`text-xs font-medium font-sans tabular-nums shrink-0 ${
                                        isDark ? 'text-stone-400' : 'text-stone-500'
                                      }`}
                                    >
                                      {dateTimeCompact}
                                    </span>
                                    <span
                                      className={`text-xs sm:text-sm font-semibold tracking-normal truncate ${
                                        isDark ? 'text-stone-100' : 'text-stone-900'
                                      }`}
                                    >
                                      {exam.courseCode}
                                    </span>
                                  </div>

                                  {renderSecondaryRoom(exam.room)}
                                </motion.div>
                              </motion.div>
                            );
                          })
                        : secondaryItems.map(({ event, relativeLabel }, index) => {
                            const { code } = splitSubject(event.subject);
                            const alternating = parseAlternatingSchedule(
                              event.type,
                              event.subject,
                              event.syllabus
                            );
                            const typeStatusCombined = `${event.type || ''} ${event.status || ''}`.toLowerCase();
                            const isExamRow =
                              alternating.category === 'EXAM' ||
                              /\b(exam|ct|quiz|term\s*finals?|tf)\b/.test(typeStatusCombined);
                            const rowEventKey = getEventKey(event);

                            return (
                              <motion.div
                                key={`weekly:${rowEventKey}`}
                                custom={index * 0.035}
                                variants={secondarySlideVariants}
                                initial="enter"
                                animate="center"
                                exit="exit"
                                style={
                                  isColdStartup
                                    ? ({
                                        '--startup-delay': `${Math.round((0.24 + index * 0.035) * 1000)}ms`,
                                      } as React.CSSProperties)
                                    : undefined
                                }
                                className={`relative w-full overflow-hidden transition-colors duration-200 ease-out ${
                                  isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-[#FAF3EC]/90'
                                } ${isColdStartup ? 'startup-row-in' : ''}`}
                              >
                                {index > 0 && (
                                  <div
                                    aria-hidden="true"
                                    className={`mx-5 sm:mx-6 h-px ${
                                      isDark ? 'bg-white/[0.075]' : 'bg-black/[0.06]'
                                    }`}
                                  />
                                )}
                                <motion.div
                                  data-tour-class-card="true"
                                  data-tour-target={index === 0 ? 'upcoming-row-2' : undefined}
                                  whileHover={{ x: 2 }}
                                  whileTap={{ scale: 0.985 }}
                                  transition={CARD_INTERACTION_SPRING}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectEvent(event);
                                  }}
                                  role="button"
                                  tabIndex={0}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      onSelectEvent(event);
                                    }
                                  }}
                                  aria-label={[
                                    code,
                                    isExamRow ? 'Exam' : alternating.groupVariant ? `Group ${alternating.groupVariant}` : null,
                                    formatInlineDayTime(event, relativeLabel, false),
                                    event.room ? `Room ${formatCompactRoom(event.room)}` : 'Room TBA',
                                  ]
                                    .filter(Boolean)
                                    .join(', ')}
                                  className={`px-5 py-2.5 sm:px-6 sm:py-3 flex items-center justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset ${
                                    isDark
                                      ? 'focus-visible:ring-stone-400'
                                      : 'focus-visible:ring-stone-500'
                                  }`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <span
                                      className={`text-xs font-medium font-sans tabular-nums shrink-0 ${
                                        isDark ? 'text-stone-400' : 'text-stone-500'
                                      }`}
                                    >
                                      {formatInlineDayTime(event, relativeLabel, false)}
                                    </span>
                                    <span
                                      className={`text-xs sm:text-sm font-semibold tracking-normal truncate ${
                                        isDark ? 'text-stone-100' : 'text-stone-900'
                                      }`}
                                    >
                                      {code}
                                      {isExamRow && (
                                        <span
                                          className={`font-semibold ${
                                            isDark ? 'text-stone-400' : 'text-stone-500'
                                          }`}
                                        >
                                          {' · Exam'}
                                        </span>
                                      )}
                                    </span>
                                  </div>

                                  {renderSecondaryRoom(event.room)}
                                </motion.div>
                              </motion.div>
                            );
                          })}
                    </AnimatePresence>
                  </AnimatedHeightFrame>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
});
