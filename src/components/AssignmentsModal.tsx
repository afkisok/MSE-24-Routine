import React from 'react';
import { motion } from 'motion/react';
import { RoutineAssignment } from '../types/routine';
import { BottomSheetModal } from './BottomSheetModal';
import { VIEW_TRANSITION } from '../utils/springs';
import { formatFacultyInline } from '../utils/facultyUtils';

interface AssignmentsModalProps {
  assignments: RoutineAssignment[];
  onClose: () => void;
  theme?: 'light' | 'dark';
}

export const AssignmentsModal: React.FC<AssignmentsModalProps> = ({
  assignments,
  onClose,
  theme = 'light',
}) => {
  const isDark = theme === 'dark';

  const cleanValue = (val?: string) => {
    const trimmed = (val || '').trim();
    if (!trimmed || trimmed === '-' || trimmed.toLowerCase() === 'n/a') return '';
    return trimmed;
  };

  return (
    <BottomSheetModal
      onClose={onClose}
      theme={theme}
      ariaLabelledBy="assignments-modal-title"
      sheetClassName="p-5 sm:p-6 overflow-hidden"
      renderHeader={(grabHandle) => (
        <>
          {grabHandle}

          {/* Flat Uppercase Eyebrow */}
          <div
            className={`flex items-center justify-between pb-4 mb-4 border-b transition-colors ${
              isDark ? 'border-white/[0.075]' : 'border-black/[0.06]'
            }`}
          >
            <span
              className={`text-[11px] font-semibold uppercase tracking-wider ${
                isDark ? 'text-stone-400' : 'text-stone-500'
              }`}
            >
              Coursework
            </span>

            <span
              className={`text-[11px] font-medium font-sans tabular-nums ${
                isDark ? 'text-stone-400' : 'text-stone-500'
              }`}
            >
              {assignments.length} {assignments.length === 1 ? 'task' : 'tasks'}
            </span>
          </div>
        </>
      )}
    >
      <motion.h2
        id="assignments-modal-title"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...VIEW_TRANSITION, delay: 0.04 }}
        className={`text-lg sm:text-xl font-bold tracking-tight leading-snug text-balance mb-4 ${
          isDark ? 'text-stone-100' : 'text-stone-900'
        }`}
      >
        Active Assignments
      </motion.h2>

      {/* Scrollable Assignments List */}
      <div
        data-modal-scrollable="true"
        className="overflow-y-auto no-scrollbar overscroll-contain overscroll-x-none touch-pan-y pb-[env(safe-area-inset-bottom)] sm:pb-0"
        onPointerDown={(e) => {
          if (e.currentTarget.scrollTop > 0) {
            e.stopPropagation();
          }
        }}
      >
        {assignments.length === 0 ? (
          <div
            className={`py-10 text-center text-sm font-sans ${
              isDark ? 'text-stone-400' : 'text-stone-500'
            }`}
          >
            No active assignments
          </div>
        ) : (
          <div
            className={`flex flex-col divide-y ${
              isDark ? 'divide-white/[0.075]' : 'divide-black/[0.06]'
            }`}
          >
            {assignments.map((item, idx) => {
              const syllabusLines = (item.syllabus || '')
                .trim()
                .split('\n')
                .map((s) => s.replace(/^[•\-\*▸]\s*/, '').trim())
                .filter((s) => s.length > 0);

              const teacher = formatFacultyInline(item.teacher);
              const dueParts = Array.from(
                new Set([cleanValue(item.room), cleanValue(item.endTime)].filter(Boolean))
              );
              const metaParts = [teacher, ...dueParts].filter(Boolean);

              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    ...VIEW_TRANSITION,
                    delay: Math.min(idx * 0.035, 0.175),
                  }}
                  className="assignment-row-contain py-4 first:pt-0 last:pb-0"
                >
                  <h3
                    className={`text-sm sm:text-base font-bold tracking-tight leading-snug text-balance ${
                      isDark ? 'text-stone-100' : 'text-stone-900'
                    }`}
                  >
                    {item.subject}
                  </h3>

                  {syllabusLines.length > 0 && (
                    <div
                      className={`mt-2 text-sm font-normal leading-relaxed text-pretty space-y-2 ${
                        isDark ? 'text-stone-300' : 'text-stone-700'
                      }`}
                    >
                      {syllabusLines.map((line, i) => (
                        <p key={i}>{line}</p>
                      ))}
                    </div>
                  )}

                  {metaParts.length > 0 && (
                    <div
                      className={`mt-2 text-xs font-sans tabular-nums flex items-center gap-2 flex-wrap ${
                        isDark ? 'text-stone-400' : 'text-stone-500'
                      }`}
                    >
                      {metaParts.map((part, metaIdx) => (
                        <React.Fragment key={`${item.id}-meta-${metaIdx}`}>
                          {metaIdx > 0 && (
                            <span aria-hidden="true" className="opacity-50">
                              ·
                            </span>
                          )}
                          <span>{part}</span>
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </BottomSheetModal>
  );
};
