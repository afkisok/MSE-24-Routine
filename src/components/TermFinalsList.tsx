import React, { useState } from 'react';
import { motion } from 'motion/react';
import { TermFinalExam } from '../types/routine';
import { formatTo12Hour } from '../utils/timeCalculations';
import { CARD_INTERACTION_SPRING } from '../utils/springs';
import { formatCompactRoom } from '../utils/roomUtils';
import {
  isTermFinalPast,
  isTermFinalUpcoming,
  sortTermFinalsChronologically,
} from '../utils/termFinalUtils';

interface TermFinalsListProps {
  termFinals: TermFinalExam[];
  nowMs: number;
  theme?: 'light' | 'dark';
  onSelectExam: (exam: TermFinalExam) => void;
  isInitialStartup?: boolean;
}

interface TermFinalDateGroup {
  dateISO: string;
  displayDate: string;
  weekdayShort: string;
  exams: TermFinalExam[];
}

export const TermFinalsList: React.FC<TermFinalsListProps> = React.memo(({
  termFinals,
  nowMs,
  theme = 'light',
  onSelectExam,
  isInitialStartup = true,
}) => {
  const [useStartupTiming] = useState(isInitialStartup);
  const [hoveredDateISO, setHoveredDateISO] = useState<string | null>(null);
  const baseDelay = useStartupTiming ? 0.28 : 0;
  const isDark = theme === 'dark';
  const sorted = sortTermFinalsChronologically(termFinals);

  // Identify the date of the next chronological upcoming active exam
  const nextUpcomingExam = sorted.find((exam) => isTermFinalUpcoming(exam, nowMs)) || null;
  const nextUpcomingDateISO = nextUpcomingExam?.dateISO || null;

  // Group exams by date while preserving chronological order
  const dateGroups: TermFinalDateGroup[] = [];
  const groupMap = new Map<string, TermFinalDateGroup>();

  for (const exam of sorted) {
    let group = groupMap.get(exam.dateISO);
    if (!group) {
      group = {
        dateISO: exam.dateISO,
        displayDate: exam.displayDate,
        weekdayShort: exam.weekdayShort,
        exams: [],
      };
      groupMap.set(exam.dateISO, group);
      dateGroups.push(group);
    }
    group.exams.push(exam);
  }

  return (
    <div
      style={
        useStartupTiming
          ? ({ '--startup-delay': `${Math.round(baseDelay * 1000)}ms` } as React.CSSProperties)
          : undefined
      }
      className={`rounded-[var(--se-tray-radius)] p-2 select-none transition-colors ${
        useStartupTiming ? 'startup-shell-in' : ''
      } ${
        isDark
          ? 'bg-[#100F0E] border-0 shadow-[inset_0_2px_10px_rgba(0,0,0,0.22),inset_0_8px_28px_rgba(0,0,0,0.18),inset_0_-1px_0_rgba(255,255,255,0.025)]'
          : 'bg-[#EDE0D4] border-0 shadow-[inset_0_2px_10px_rgba(42,26,20,0.03),inset_0_6px_24px_rgba(42,26,20,0.025)]'
      }`}
    >
      <div className="flex flex-col gap-1.5">
        {dateGroups.map((group, groupIdx) => {
          const isNextDate = group.dateISO === nextUpcomingDateISO;
          const isEntireDatePast = group.exams.every(
            (exam) => exam.status !== 'Cancelled' && isTermFinalPast(exam, nowMs)
          );
          const isRowHovered = hoveredDateISO === group.dateISO;
          const rowDelay = baseDelay + 0.03 + Math.min(groupIdx * 0.042, 0.22);

          return (
            <div
              key={group.dateISO}
              className="group/row flex items-stretch gap-2 w-full min-w-0"
            >
              {/* Left Date Badge Tile (Fixed compact w-20, centered vertically) */}
              <div
                style={
                  {
                    '--startup-delay': `${Math.round(rowDelay * 1000)}ms`,
                  } as React.CSSProperties
                }
                className="startup-day-in w-20 shrink-0"
              >
                <motion.div
                  initial={false}
                  animate={{
                    opacity: isEntireDatePast ? (isRowHovered ? 0.8 : 0.45) : 1,
                  }}
                  whileHover={{ scale: 1.015, transition: CARD_INTERACTION_SPRING }}
                  transition={CARD_INTERACTION_SPRING}
                  onHoverStart={() => {
                    setHoveredDateISO(group.dateISO);
                  }}
                  onHoverEnd={() => {
                    setHoveredDateISO((prev) => (prev === group.dateISO ? null : prev));
                  }}
                  aria-current={isNextDate ? 'date' : undefined}
                  className={`w-full h-full rounded-xl px-2.5 py-2.5 flex flex-col items-center justify-center text-center transition-[background-color,border-color,box-shadow] duration-200 ease-out ${
                    isNextDate
                      ? isDark
                        ? 'bg-stone-100 border-0 text-stone-900 shadow-[0_2px_6px_rgba(0,0,0,0.28),0_6px_16px_-4px_rgba(0,0,0,0.28)] group-hover/row:bg-stone-200 hover:bg-stone-200 hover:shadow-[0_3px_8px_rgba(0,0,0,0.36),0_10px_22px_-4px_rgba(0,0,0,0.38)]'
                        : 'bg-stone-900 border-0 text-white shadow-[0_2px_6px_rgba(28,25,23,0.1),0_6px_16px_-4px_rgba(28,25,23,0.12)] group-hover/row:bg-stone-800 hover:bg-stone-800 hover:shadow-[0_3px_8px_rgba(28,25,23,0.12),0_10px_22px_-4px_rgba(28,25,23,0.16)]'
                      : isDark
                      ? 'bg-[#252321] border-0 text-stone-100 shadow-[0_1px_4px_rgba(0,0,0,0.26),0_4px_12px_-3px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.055)] group-hover/row:bg-[#302E2B] hover:bg-[#302E2B] hover:shadow-[0_2px_8px_rgba(0,0,0,0.34),0_8px_22px_-4px_rgba(0,0,0,0.38)]'
                      : 'bg-[#FFFDFB] border-0 text-stone-900 shadow-[0_1px_3px_rgba(42,26,20,0.035),0_4px_12px_-3px_rgba(42,26,20,0.045)] group-hover/row:bg-[#FAF3EC] hover:bg-[#FAF3EC] hover:shadow-[0_2px_6px_rgba(42,26,20,0.045),0_8px_20px_-4px_rgba(42,26,20,0.08)]'
                  }`}
                >
                  <span className="text-sm font-bold tracking-tight leading-none whitespace-nowrap">
                    {group.displayDate}
                  </span>
                  <span className="mt-1.5 text-[12px] font-medium tracking-normal opacity-80 leading-none">
                    {group.weekdayShort}
                  </span>
                </motion.div>
              </div>

              {/* Right Full-Width Exam Card(s) */}
              <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
                {group.exams.map((exam, examIdx) => {
                  const isCancelled = exam.status === 'Cancelled';
                  const isPast = !isCancelled && isTermFinalPast(exam, nowMs);
                  const timeWindow = `${formatTo12Hour(exam.startTime)} – ${formatTo12Hour(exam.endTime)}`;
                  const tileDelayMs = Math.round((rowDelay + 0.03 + examIdx * 0.03) * 1000);

                  return (
                    <div
                      key={exam.id}
                      style={{ '--startup-delay': `${tileDelayMs}ms` } as React.CSSProperties}
                      className="startup-tile-in w-full"
                    >
                    <motion.div
                      initial={false}
                      animate={{ opacity: isPast ? 0.45 : 1 }}
                      whileHover={
                        isCancelled
                          ? { y: -1, scale: 1.004, opacity: 0.9, transition: CARD_INTERACTION_SPRING }
                          : { y: -1.5, scale: 1.007, opacity: isPast ? 0.85 : 1, transition: CARD_INTERACTION_SPRING }
                      }
                      whileTap={{ scale: 0.988, transition: CARD_INTERACTION_SPRING }}
                      transition={CARD_INTERACTION_SPRING}
                      onHoverStart={() => {
                        setHoveredDateISO(group.dateISO);
                      }}
                      onHoverEnd={() => {
                        setHoveredDateISO((prev) => (prev === group.dateISO ? null : prev));
                      }}
                      onClick={() => onSelectExam(exam)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectExam(exam);
                        }
                      }}
                      aria-label={[
                        isCancelled ? 'Canceled' : isPast ? 'Past' : null,
                        exam.courseCode,
                        exam.courseTitle || null,
                        'Term Final',
                        `${group.weekdayShort}, ${group.displayDate}, ${timeWindow}`,
                        !isCancelled ? (exam.room ? `Room ${formatCompactRoom(exam.room)}` : 'Room TBA') : null,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                      className={`group/exam w-full rounded-xl p-4 sm:px-5 sm:py-3.5 transition-[background-color,border-color,box-shadow,color] duration-200 ease-out cursor-pointer focus-visible:outline-none focus-visible:ring-1 ${
                        isDark ? 'focus-visible:ring-stone-100' : 'focus-visible:ring-stone-900'
                      } ${
                        isCancelled
                          ? isDark
                            ? 'bg-transparent border border-dashed border-stone-700 text-stone-500 hover:bg-white/[0.035] hover:border-stone-500 hover:text-stone-400'
                            : 'bg-transparent border border-dashed border-stone-300 text-stone-400 hover:bg-black/[0.03] hover:border-stone-400 hover:text-stone-500'
                          : isDark
                          ? 'bg-[#252321] border-0 text-stone-100 shadow-[0_1px_4px_rgba(0,0,0,0.26),0_4px_12px_-3px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.055)] hover:bg-[#302E2B] hover:shadow-[0_2px_8px_rgba(0,0,0,0.34),0_8px_22px_-4px_rgba(0,0,0,0.38),inset_0_1px_0_rgba(255,255,255,0.075)]'
                          : 'bg-[#FFFDFB] border-0 text-stone-900 shadow-[0_1px_3px_rgba(42,26,20,0.035),0_4px_12px_-3px_rgba(42,26,20,0.045)] hover:bg-[#FAF3EC] hover:shadow-[0_2px_6px_rgba(42,26,20,0.045),0_8px_20px_-4px_rgba(42,26,20,0.08)]'
                      }`}
                    >
                      {/* 1. Top Metadata Line: Time Window */}
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-medium font-sans tabular-nums transition-colors duration-200 ${
                            isCancelled
                              ? isDark
                                ? 'text-stone-500 group-hover/exam:text-stone-400'
                                : 'text-stone-400 group-hover/exam:text-stone-500'
                              : isDark
                              ? 'text-stone-400 group-hover/exam:text-stone-300'
                              : 'text-stone-500 group-hover/exam:text-stone-600'
                          }`}
                        >
                          {timeWindow}
                        </span>

                        {isCancelled && (
                          <span
                            className={`text-[11px] font-semibold uppercase tracking-wider shrink-0 ${
                              isDark ? 'text-stone-500' : 'text-stone-400'
                            }`}
                          >
                            Canceled
                          </span>
                        )}
                      </div>

                      {/* 2. Primary Focus: Bold Course Code & Course Title */}
                      <div className="mt-1.5 min-w-0">
                        <div
                          className={`text-base font-bold tracking-tight leading-snug ${
                            isCancelled
                              ? 'line-through'
                              : isDark
                              ? 'text-stone-100'
                              : 'text-stone-900'
                          }`}
                        >
                          {exam.courseCode}
                        </div>
                        {exam.courseTitle && (
                          <div
                            className={`mt-0.5 text-sm font-medium leading-snug text-balance transition-colors duration-200 ${
                              isCancelled
                                ? 'line-through opacity-80'
                                : isDark
                                ? 'text-stone-300 group-hover/exam:text-stone-200'
                                : 'text-stone-600 group-hover/exam:text-stone-700'
                            }`}
                          >
                            {exam.courseTitle}
                          </div>
                        )}
                      </div>

                      {/* 3. Bottom Location Line: Room Assignment */}
                      {!isCancelled && (
                        <div
                          className={`mt-3 pt-2.5 border-t text-xs font-medium font-sans tabular-nums transition-colors duration-200 ${
                            isDark
                              ? 'border-white/[0.075] text-stone-400 group-hover/exam:border-white/[0.11] group-hover/exam:text-stone-300'
                              : 'border-black/[0.06] text-stone-600 group-hover/exam:border-black/[0.09] group-hover/exam:text-stone-700'
                          }`}
                        >
                          {exam.room ? `Room ${formatCompactRoom(exam.room)}` : 'Room TBA'}
                        </div>
                      )}
                    </motion.div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
