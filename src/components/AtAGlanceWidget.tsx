import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { RoutineEvent, TermFinalExam } from '../types/routine';
import { timeToMinutes, formatTo12Hour } from '../utils/timeCalculations';
import { parseAlternatingSchedule } from '../utils/alternatingLabEngine';
import { formatFacultyInitials } from '../utils/facultyUtils';
import {
  CARD_INTERACTION_SPRING,
  MICRO_FADE_TRANSITION,
  startupPopTransition,
  startupTextTransition,
  TACTILE_SPRING,
  VIEW_TRANSITION,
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

const DAY_TO_WEEKDAY: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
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
    ? startupPopTransition(0.19, 0.24)
    : CARD_INTERACTION_SPRING;

  const renderHeader = (title: string) => (
    <div className="flex items-end justify-between gap-2 mb-3 px-1">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={startupTextTransition(0.15)}
        className="relative pb-0.5 min-w-0"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.h2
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
          initial={{ opacity: 0, scale: 0.8, y: 7, rotate: 2 }}
          animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
          transition={startupPopTransition(0.19)}
        >
          <motion.button
            type="button"
            onClick={onOpenAssignments}
            whileHover={{ y: -1.5, scale: 1.025 }}
            whileTap={{ scale: 0.94 }}
            transition={TACTILE_SPRING}
            className={`relative overflow-visible h-9 px-3.5 py-0 rounded-full text-xs font-medium leading-none inline-flex items-center justify-center border transition-[background-color,box-shadow] duration-200 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 ${
              isDark
                ? 'bg-[#1E1D1C] border-transparent text-stone-100 shadow-[0_1px_3px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.04)] hover:bg-[#262523] focus-visible:ring-stone-400'
                : 'bg-white border-transparent text-stone-900 shadow-[0_1px_2px_rgba(28,25,23,0.06),0_2px_6px_-1px_rgba(28,25,23,0.04)] hover:bg-stone-50 focus-visible:ring-stone-500'
            }`}
          >
            {assignmentsCount > 0 && (
              <span
                aria-hidden="true"
                style={
                  {
                    transformOrigin: '45% 85%',
                    '--startup-delay': '280ms',
                  } as React.CSSProperties
                }
                className="startup-badge-in pointer-events-none absolute -top-[7px] -right-[1px] w-[12.5px] h-[21.5px] z-20 shrink-0 block"
              >
                <GeometricExamExclamationMark
                  outlineColor={isDark ? '#161514' : '#F4F3EF'}
                  fillColor={isDark ? '#DC6B6B' : '#9E2C2C'}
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

  const parseHeroRooms = (rawRoom?: string): string[] => {
    const trimmed = (rawRoom || '').trim();
    if (!trimmed) return ['TBA'];
    const parts = trimmed
      .split(/\s*[&/,]\s*/)
      .map((part) => part.trim())
      .filter(Boolean);
    return parts.length > 0 ? parts : ['TBA'];
  };

  const renderHeroRoomBlock = (rawRoom?: string) => {
    const rooms = parseHeroRooms(rawRoom);
    const isMultiRoom = rooms.length > 1;

    return (
      <div
        style={
          isColdStartup
            ? ({ '--startup-delay': '270ms' } as React.CSSProperties)
            : undefined
        }
        className={`shrink-0 text-right mt-0.5 ${isColdStartup ? 'startup-pop-in' : ''}`}
      >
        <div className="text-[10px] font-medium uppercase tracking-wider leading-none text-stone-400">
          {isMultiRoom ? 'ROOMS' : 'ROOM'}
        </div>
        <div
          className={`mt-1 flex flex-col items-end text-xl font-bold tracking-tight leading-tight tabular-nums ${
            isDark ? 'text-stone-100' : 'text-stone-900'
          }`}
        >
          {rooms.map((room, idx) => (
            <span key={`${room}-${idx}`} className="whitespace-nowrap">
              {room}
            </span>
          ))}
        </div>
      </div>
    );
  };

  // TERM FINAL MODE: UPCOMING EXAMS BODY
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

  const renderTermFinalBody = () => (
    <>

        {upcomingFinals.length === 0 ? (
          <div
            className={`py-5 text-center text-xs font-sans ${
              isDark ? 'text-stone-400' : 'text-stone-500'
            }`}
          >
            No upcoming exams in queue
          </div>
        ) : (
          <div className="flex flex-col">
            {heroExam && (() => {
              const relativeLabel = getTermFinalRelativeLabel(heroExam, effectiveNowMs);

              const datePrefix =
                relativeLabel === 'Active Now'
                  ? `Now, today, ${heroExam.displayDate}`
                  : relativeLabel
                  ? `${relativeLabel}, ${heroExam.displayDate}`
                  : `${heroExam.weekdayShort}, ${heroExam.displayDate}`;
              const timeRange = `${formatTo12Hour(heroExam.startTime)} – ${formatTo12Hour(heroExam.endTime)}`;

              return (
                <motion.div
                  data-tour-target="hero-tile"
                  data-tour-class-card="true"
                  initial={isColdStartup ? { opacity: 0, y: 18, scale: 0.945 } : false}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  whileHover={{ y: -2, scale: 1.008, transition: CARD_INTERACTION_SPRING }}
                  whileTap={{ scale: 0.985, transition: CARD_INTERACTION_SPRING }}
                  transition={heroEntryTransition}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectTermFinal?.(heroExam);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      onSelectTermFinal?.(heroExam);
                    }
                  }}
                  className={`relative z-0 overflow-hidden rounded-[var(--se-tray-radius)] px-5 py-4 sm:px-6 sm:py-5 cursor-pointer transition-[background-color,box-shadow] duration-200 border focus-visible:outline-none focus-visible:ring-2 ${
                    isDark
                      ? 'bg-[#1E1D1C] border-transparent text-stone-100 shadow-[0_3px_8px_rgba(0,0,0,0.32),0_14px_32px_-6px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,255,255,0.05)] hover:bg-[#242321] hover:shadow-[0_4px_12px_rgba(0,0,0,0.38),0_18px_38px_-6px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.07)] focus-visible:ring-stone-400'
                      : 'bg-white border-transparent text-stone-900 shadow-[0_2px_5px_rgba(28,25,23,0.04),0_10px_25px_-4px_rgba(28,25,23,0.11)] hover:bg-stone-50/70 hover:shadow-[0_3px_7px_rgba(28,25,23,0.06),0_14px_30px_-6px_rgba(28,25,23,0.14)] focus-visible:ring-stone-500'
                  }`}
                >
                  {/* Top Row: Course Code + Title (left) & Co-Star ROOM Readout (right) */}
                  <div className="flex justify-between items-start gap-4">
                    <div
                      style={
                        isColdStartup
                          ? ({ '--startup-delay': '240ms' } as React.CSSProperties)
                          : undefined
                      }
                      className={`min-w-0 ${isColdStartup ? 'startup-text-in' : ''}`}
                    >
                      <div
                        className={`text-xl font-bold tracking-tight leading-none ${
                          isDark ? 'text-stone-100' : 'text-stone-900'
                        }`}
                      >
                        {heroExam.courseCode}
                        <span
                          className={`font-semibold ${
                            isDark ? 'text-stone-400' : 'text-stone-500'
                          }`}
                        >
                          {' · Term Final'}
                        </span>
                      </div>
                      {heroExam.courseTitle && (
                        <div
                          className={`mt-1.5 text-sm font-normal leading-snug ${
                            isDark ? 'text-stone-400' : 'text-stone-500'
                          }`}
                        >
                          {heroExam.courseTitle}
                        </div>
                      )}
                      {(() => {
                        const facultyInitials = formatFacultyInitials(heroExam.teacher, 'tf');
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

                    {renderHeroRoomBlock(heroExam.room)}
                  </div>

                  {/* Bottom Row: High-Contrast Day & Time Range */}
                  <div
                    style={
                      isColdStartup
                        ? ({ '--startup-delay': '280ms' } as React.CSSProperties)
                        : undefined
                    }
                    className={`mt-3 pt-3 border-t flex items-center justify-between gap-2 ${
                      isColdStartup ? 'startup-text-in' : ''
                    } ${
                      isDark ? 'border-white/[0.06]' : 'border-black/5'
                    }`}
                  >
                    <span
                      className={`text-[15px] font-semibold font-sans tabular-nums leading-snug ${
                        isDark ? 'text-stone-100' : 'text-stone-900'
                      }`}
                    >
                      {datePrefix} · {timeRange}
                    </span>
                  </div>
                </motion.div>
              );
            })()}

            {/* Remaining Upcoming Term Final Exams: Enclosed in Tight Crisp Container */}
            {remainingExams.length > 0 && (
              <div
                className={`relative z-10 mt-2.5 sm:mt-3 overflow-hidden rounded-[var(--se-tray-radius)] border border-transparent transition-[background-color,box-shadow] duration-200 divide-y ${
                  isDark
                    ? 'bg-[#1E1D1C] text-stone-100 shadow-[0_1px_4px_rgba(0,0,0,0.22),0_4px_12px_-3px_rgba(0,0,0,0.30),inset_0_1px_0_rgba(255,255,255,0.03)] divide-white/[0.06]'
                    : 'bg-white text-stone-900 shadow-[0_1px_3px_rgba(28,25,23,0.03),0_3px_8px_-2px_rgba(28,25,23,0.05)] divide-black/5'
                }`}
              >
                {remainingExams.map((exam, idx) => {
                  const relativeLabel = getTermFinalRelativeLabel(exam, effectiveNowMs);
                  const normalizedRelative = relativeLabel === 'Active Now' ? 'Today' : relativeLabel;
                  const dateTimeCompact = `${normalizedRelative || exam.displayDate}, ${formatTo12Hour(exam.startTime)}`;

                  return (
                    <div
                      key={exam.id}
                      style={
                        isColdStartup
                          ? ({
                              '--startup-delay': `${Math.round((0.29 + idx * 0.045) * 1000)}ms`,
                            } as React.CSSProperties)
                          : undefined
                      }
                      className={`transition-colors duration-200 ease-out ${
                        isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-stone-50/80'
                      } ${isColdStartup ? 'startup-row-in' : ''}`}
                    >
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
                        className={`px-5 py-2.5 sm:px-6 sm:py-3 flex items-center justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset ${
                          isDark ? 'focus-visible:ring-stone-400' : 'focus-visible:ring-stone-500'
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

                        <span
                          className={`text-xs font-sans tabular-nums shrink-0 ${
                            isDark ? 'text-stone-400' : 'text-stone-500'
                          }`}
                        >
                          {exam.room || 'TBA'}
                        </span>
                      </motion.div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
    </>
  );

  // STANDARD WEEKLY MODE: UPCOMING CLASSES
  const upcomingList = useMemo((): { event: RoutineEvent; relativeLabel: string }[] => {
    if (isTermFinalMode) return [];
    // Filter active classes and respect section/group filter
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

    if (activeEvents.length === 0) return [];

    const upcoming: { event: RoutineEvent; relativeLabel: string; sortScore: number }[] = [];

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

      const sortScore = dayDiff * 1440 + evtStartMins;
      upcoming.push({ event: evt, relativeLabel: relativeBadge, sortScore });
    });

    upcoming.sort((a, b) => a.sortScore - b.sortScore);
    return upcoming.slice(0, 3).map((u) => ({ event: u.event, relativeLabel: u.relativeLabel }));
  }, [isTermFinalMode, events, selectedGroup, todayDayNum, currentMins]);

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

  const heroItem = upcomingList[0] || null;
  const secondaryItems = upcomingList.slice(1);

  return (
    <section data-tour-target="at-a-glance" className="mt-2 mb-6 select-none">
      {renderHeader(isTermFinalMode ? 'Upcoming Exams' : 'Upcoming Classes')}

      <AnimatePresence mode="wait" initial={false}>
        {isTermFinalMode ? (
          <motion.div
            key="term-finals-widget"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={VIEW_TRANSITION}
          >
            {renderTermFinalBody()}
          </motion.div>
        ) : (
          <motion.div
            key="weekly-classes-widget"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={VIEW_TRANSITION}
          >

      {upcomingList.length === 0 ? (
        <div
          className={`py-5 text-center text-xs font-sans ${
            isDark ? 'text-stone-400' : 'text-stone-500'
          }`}
        >
          No upcoming classes in queue
        </div>
      ) : (
        <div className="flex flex-col">
          {/* 1st (Closest) Upcoming Class: Crisp Elevated Hero Card */}
          {heroItem && (() => {
            const { event, relativeLabel } = heroItem;
            const { code, title } = splitSubject(event.subject);
            const alternating = parseAlternatingSchedule(event.type, event.subject, event.syllabus);
            const heroTypeStatus = `${event.type || ''} ${event.status || ''}`.toLowerCase();
            const isExam =
              alternating.category === 'EXAM' ||
              /\b(exam|ct|quiz|term\s*finals?|tf)\b/.test(heroTypeStatus);

            return (
              <motion.div
                data-tour-target="hero-tile"
                data-tour-class-card="true"
                initial={isColdStartup ? { opacity: 0, y: 18, scale: 0.945 } : false}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                whileHover={{ y: -2, scale: 1.008, transition: CARD_INTERACTION_SPRING }}
                whileTap={{ scale: 0.985, transition: CARD_INTERACTION_SPRING }}
                transition={heroEntryTransition}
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
                className={`relative z-0 overflow-hidden rounded-[var(--se-tray-radius)] px-5 py-4 sm:px-6 sm:py-5 cursor-pointer transition-[background-color,box-shadow] duration-200 border focus-visible:outline-none focus-visible:ring-2 ${
                  isDark
                    ? 'bg-[#1E1D1C] border-transparent text-stone-100 shadow-[0_3px_8px_rgba(0,0,0,0.32),0_14px_32px_-6px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,255,255,0.05)] hover:bg-[#242321] hover:shadow-[0_4px_12px_rgba(0,0,0,0.38),0_18px_38px_-6px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.07)] focus-visible:ring-stone-400'
                    : 'bg-white border-transparent text-stone-900 shadow-[0_2px_5px_rgba(28,25,23,0.04),0_10px_25px_-4px_rgba(28,25,23,0.11)] hover:bg-stone-50/70 hover:shadow-[0_3px_7px_rgba(28,25,23,0.06),0_14px_30px_-6px_rgba(28,25,23,0.14)] focus-visible:ring-stone-500'
                }`}
              >
                {/* Top Row: Course Code + Name (left) & Co-Star ROOM Readout (right) */}
                <div className="flex justify-between items-start gap-4">
                  <div
                    style={
                      isColdStartup
                        ? ({ '--startup-delay': '240ms' } as React.CSSProperties)
                        : undefined
                    }
                    className={`min-w-0 ${isColdStartup ? 'startup-text-in' : ''}`}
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
                        className={`mt-1.5 text-sm font-normal leading-snug ${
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

                  {renderHeroRoomBlock(event.room)}
                </div>

                {/* Bottom Row: High-Contrast Day & Time Range */}
                <div
                  style={
                    isColdStartup
                      ? ({ '--startup-delay': '280ms' } as React.CSSProperties)
                      : undefined
                  }
                  className={`mt-3 pt-3 border-t flex items-center justify-between gap-2 ${
                    isColdStartup ? 'startup-text-in' : ''
                  } ${
                    isDark ? 'border-white/[0.06]' : 'border-black/5'
                  }`}
                >
                  <span
                    className={`text-[15px] font-semibold font-sans tabular-nums leading-snug ${
                      isDark ? 'text-stone-100' : 'text-stone-900'
                    }`}
                  >
                    {(() => {
                      const timeRange = `${formatTo12Hour(event.startTime)} – ${formatTo12Hour(event.endTime)}`;
                      if (relativeLabel === 'Active Now') {
                        return `Now, today at ${timeRange}`;
                      }
                      if (relativeLabel.startsWith('in ')) {
                        return `Today at ${timeRange} (${relativeLabel})`;
                      }
                      return `${relativeLabel || event.day} at ${timeRange}`;
                    })()}
                  </span>
                  {!isExam && alternating.groupVariant && (
                    <span className="text-[11px] font-semibold uppercase tracking-wide shrink-0 text-stone-400">
                      {alternating.groupVariant}
                    </span>
                  )}
                </div>
              </motion.div>
            );
          })()}

          {/* 2nd and 3rd Upcoming Classes: Enclosed in Tight Crisp Container */}
          {secondaryItems.length > 0 && (
            <div
              className={`relative z-10 mt-2.5 sm:mt-3 overflow-hidden rounded-[var(--se-tray-radius)] border border-transparent transition-[background-color,box-shadow] duration-200 divide-y ${
                isDark
                  ? 'bg-[#1E1D1C] text-stone-100 shadow-[0_1px_4px_rgba(0,0,0,0.22),0_4px_12px_-3px_rgba(0,0,0,0.30),inset_0_1px_0_rgba(255,255,255,0.03)] divide-white/[0.06]'
                  : 'bg-white text-stone-900 shadow-[0_1px_3px_rgba(28,25,23,0.03),0_3px_8px_-2px_rgba(28,25,23,0.05)] divide-black/5'
              }`}
            >
              {secondaryItems.map(({ event, relativeLabel }, index) => {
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

                return (
                  <div
                    key={event.id || `${event.day}-${event.startTime}-${index}`}
                    style={
                      isColdStartup
                        ? ({
                            '--startup-delay': `${Math.round((0.29 + index * 0.045) * 1000)}ms`,
                          } as React.CSSProperties)
                        : undefined
                    }
                    className={`transition-colors duration-200 ease-out ${
                      isDark ? 'hover:bg-white/[0.03]' : 'hover:bg-stone-50/80'
                    } ${isColdStartup ? 'startup-row-in' : ''}`}
                  >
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
                      className={`px-5 py-2.5 sm:px-6 sm:py-3 flex items-center justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset ${
                        isDark ? 'focus-visible:ring-stone-400' : 'focus-visible:ring-stone-500'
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

                      <span
                        className={`text-xs font-sans tabular-nums shrink-0 ${
                          isDark ? 'text-stone-400' : 'text-stone-500'
                        }`}
                      >
                        {event.room || 'TBA'}
                      </span>
                    </motion.div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
});
