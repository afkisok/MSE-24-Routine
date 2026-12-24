import { RoutineEvent, TermFinalExam } from '../types/routine';
import { parseAlternatingSchedule } from './alternatingLabEngine';
import { formatFacultyInline } from './facultyUtils';
import { formatTo12Hour, timeToMinutes } from './timeCalculations';
import { sortTermFinalsChronologically } from './termFinalUtils';

export const WHATSAPP_REMINDER_GROUP_URL =
  'https://chat.whatsapp.com/Lck2QQVZb70AOUNZA3LFX4';

export function buildWhatsAppSendUrl(message: string): string {
  return `whatsapp://send?text=${encodeURIComponent(message)}`;
}

const WEEKDAYS_LONG: Array<RoutineEvent['day']> = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const MONTH_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export interface TomorrowReminderResult {
  hasEvents: boolean;
  dateLabel: string;
  summaryLabel: string;
  message: string;
}

function isCancelledStatus(status?: string): boolean {
  const norm = (status || '').trim().toLowerCase();
  return norm === 'cancelled' || norm === 'canceled';
}

function getGroupPriorityRank(variant: 'A' | 'B' | 'A/B' | null): number {
  if (variant === 'A') return 0;
  if (variant === 'B') return 1;
  if (variant === 'A/B') return 2;
  return 3;
}

function formatTimeRange(startTime: string, endTime: string): string {
  const start = formatTo12Hour(startTime);
  const end = formatTo12Hour(endTime);
  if (start && end) return `${start} – ${end}`;
  return start || end || 'TBA';
}

function formatRoomValue(room?: string): string {
  const trimmed = (room || '').trim();
  return trimmed || 'TBA';
}

function buildWeeklySessionBlock(event: RoutineEvent): {
  title: string;
  timeRange: string;
  room: string;
  faculty: string;
  statusNote: string;
  detailLabel: string;
  detailText: string;
  category: 'EXAM' | 'LAB' | 'LECTURE';
  groupTag: string | null;
} {
  const meta = parseAlternatingSchedule(event.type, event.subject, event.syllabus);
  const faculty = formatFacultyInline(event.teacher, event.type);
  const statusTrimmed = (event.status || '').trim();
  const isSpecialStatus =
    statusTrimmed.length > 0 && statusTrimmed.toLowerCase() !== 'normal';

  const syllabus = (event.syllabus || '').trim();
  const detailLabel =
    meta.category === 'LAB'
      ? 'Report / Task'
      : meta.category === 'EXAM'
      ? 'Syllabus'
      : 'Topic';

  return {
    title: event.subject.trim(),
    timeRange: formatTimeRange(event.startTime, event.endTime),
    room: formatRoomValue(event.room),
    faculty,
    statusNote: isSpecialStatus ? statusTrimmed : '',
    detailLabel,
    detailText: syllabus,
    category: meta.category,
    groupTag: meta.groupTag,
  };
}

export function buildTomorrowEarliestReminder({
  events,
  termFinals = [],
  isTermFinalMode = false,
  nowMs,
}: {
  events: RoutineEvent[];
  termFinals?: TermFinalExam[];
  isTermFinalMode?: boolean;
  nowMs?: number;
}): TomorrowReminderResult {
  const now = new Date(nowMs ?? Date.now());
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const yyyy = tomorrow.getFullYear();
  const mm = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const dd = String(tomorrow.getDate()).padStart(2, '0');
  const tomorrowDateISO = `${yyyy}-${mm}-${dd}`;
  const tomorrowWeekday = WEEKDAYS_LONG[tomorrow.getDay()];
  const dateLabel = `${WEEKDAYS_SHORT[tomorrow.getDay()]}, ${
    MONTH_NAMES_SHORT[tomorrow.getMonth()]
  } ${tomorrow.getDate()}`;

  // 1. Term Final mode: check tomorrow's non-cancelled exams first
  if (isTermFinalMode) {
    const activeTomorrowExams = sortTermFinalsChronologically(
      termFinals.filter(
        (exam) =>
          !isCancelledStatus(exam.status) &&
          exam.dateISO === tomorrowDateISO &&
          (exam.subject || exam.courseTitle || exam.courseCode).trim().length > 0
      )
    );

    if (activeTomorrowExams.length === 0) {
      return {
        hasEvents: false,
        dateLabel,
        summaryLabel: 'No exams tomorrow',
        message: `No Term Final exams scheduled for tomorrow (${dateLabel}).`,
      };
    }

    const earliestStartMins = timeToMinutes(activeTomorrowExams[0].startTime);
    const earliestExams = activeTomorrowExams.filter(
      (exam) => timeToMinutes(exam.startTime) === earliestStartMins
    );

    if (earliestExams.length === 1) {
      const exam = earliestExams[0];
      const timeRange = formatTimeRange(exam.startTime, exam.endTime);
      const faculty = formatFacultyInline(exam.teacher, 'Exam');
      const lines = [
        `*Reminder: Tomorrow's Term Final* (${dateLabel})`,
        '',
        `*${exam.subject.trim()}*`,
        `Time: ${timeRange}`,
        `Room: ${formatRoomValue(exam.room)}`,
      ];
      if (faculty) lines.push(`Faculty: ${faculty}`);
      const syllabus = (exam.syllabus || '').trim();
      if (syllabus) lines.push(`Syllabus: ${syllabus}`);

      return {
        hasEvents: true,
        dateLabel,
        summaryLabel: `${formatTo12Hour(exam.startTime)} · ${exam.courseCode || exam.subject}`,
        message: lines.join('\n'),
      };
    }

    const earliestTime = formatTo12Hour(earliestExams[0].startTime);
    const lines = [
      `*Reminder: Tomorrow's Term Finals* (${dateLabel} · ${earliestTime})`,
    ];
    earliestExams.forEach((exam) => {
      const timeRange = formatTimeRange(exam.startTime, exam.endTime);
      const faculty = formatFacultyInline(exam.teacher, 'Exam');
      lines.push('');
      lines.push(`• *${exam.subject.trim()}*`);
      lines.push(`  Time: ${timeRange} · Room: ${formatRoomValue(exam.room)}`);
      if (faculty) lines.push(`  Faculty: ${faculty}`);
      const syllabus = (exam.syllabus || '').trim();
      if (syllabus) lines.push(`  Syllabus: ${syllabus}`);
    });

    return {
      hasEvents: true,
      dateLabel,
      summaryLabel: `${earliestTime} · ${earliestExams.length} exams`,
      message: lines.join('\n'),
    };
  }

  // 2. Weekly Routine mode: find tomorrow's earliest non-cancelled event(s)
  const tomorrowEvents = events
    .filter(
      (evt) =>
        evt.day === tomorrowWeekday &&
        !isCancelledStatus(evt.status) &&
        evt.subject.trim().length > 0
    )
    .sort((a, b) => {
      const startDiff = timeToMinutes(a.startTime) - timeToMinutes(b.startTime);
      if (startDiff !== 0) return startDiff;
      const metaA = parseAlternatingSchedule(a.type, a.subject, a.syllabus);
      const metaB = parseAlternatingSchedule(b.type, b.subject, b.syllabus);
      const grpDiff =
        getGroupPriorityRank(metaA.groupVariant) -
        getGroupPriorityRank(metaB.groupVariant);
      if (grpDiff !== 0) return grpDiff;
      return timeToMinutes(a.endTime) - timeToMinutes(b.endTime);
    });

  if (tomorrowEvents.length === 0) {
    return {
      hasEvents: false,
      dateLabel,
      summaryLabel: 'No classes tomorrow',
      message: `No classes scheduled for tomorrow (${dateLabel}).`,
    };
  }

  const earliestStartMins = timeToMinutes(tomorrowEvents[0].startTime);
  const earliestEvents = tomorrowEvents.filter(
    (evt) => timeToMinutes(evt.startTime) === earliestStartMins
  );

  if (earliestEvents.length === 1) {
    const evt = earliestEvents[0];
    const info = buildWeeklySessionBlock(evt);
    const kindWord =
      info.category === 'EXAM'
        ? 'First Exam'
        : info.category === 'LAB'
        ? 'First Lab'
        : 'First Class';
    const groupSuffix = info.groupTag ? ` (${info.groupTag})` : '';
    const lines = [
      `*Reminder: Tomorrow's ${kindWord}* (${dateLabel})`,
      '',
      `*${info.title}*${groupSuffix}`,
      `Time: ${info.timeRange}`,
      `Room: ${info.room}`,
    ];
    if (info.faculty) lines.push(`Faculty: ${info.faculty}`);
    if (info.statusNote) lines.push(`Status: ${info.statusNote}`);
    if (info.detailText) lines.push(`${info.detailLabel}: ${info.detailText}`);

    return {
      hasEvents: true,
      dateLabel,
      summaryLabel: `${formatTo12Hour(evt.startTime)} · ${info.title}`,
      message: lines.join('\n'),
    };
  }

  const earliestTime = formatTo12Hour(earliestEvents[0].startTime);
  const lines = [
    `*Reminder: Tomorrow's First Sessions* (${dateLabel} · ${earliestTime})`,
  ];

  earliestEvents.forEach((evt) => {
    const info = buildWeeklySessionBlock(evt);
    const groupSuffix = info.groupTag ? ` (${info.groupTag})` : '';
    lines.push('');
    lines.push(`• *${info.title}*${groupSuffix}`);
    lines.push(`  Time: ${info.timeRange} · Room: ${info.room}`);
    if (info.faculty) lines.push(`  Faculty: ${info.faculty}`);
    if (info.statusNote) lines.push(`  Status: ${info.statusNote}`);
    if (info.detailText) lines.push(`  ${info.detailLabel}: ${info.detailText}`);
  });

  return {
    hasEvents: true,
    dateLabel,
    summaryLabel: `${earliestTime} · ${earliestEvents.length} sessions`,
    message: lines.join('\n'),
  };
}

function copyViaExecCommandSync(text: string): boolean {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  const syncCopied = copyViaExecCommandSync(text);

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return syncCopied;
    }
  }

  return syncCopied;
}
