export type EventType = 'Lecture' | 'Lab' | 'Exam' | string;
export type EventStatus = 'Normal' | 'Cancelled' | 'Rescheduled' | string;

export const DEFAULT_ROUTINE_CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vQuhn3de25SVIboQsxqjZTcCrZOAYh8omEIF_DO3ZAiU-9htBdcjNm4CJxtA3EcYfUzsKQfSqJ_4L0A/pub?output=csv';

export interface RoutineEvent {
  id?: string;
  day: 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  startTime: string; // "HH:MM" e.g. "10:40"
  endTime: string;   // "HH:MM" e.g. "11:30"
  subject: string;
  teacher: string;
  room: string;
  type: EventType;
  status: EventStatus;
  syllabus?: string;
  marks?: string;
  dateLabel?: string; // Optional formatted exam date e.g. "Sat, Dec 12" for Term Finals
  isOffRoutine?: boolean; // True for Saturday, 5:00 PM+, or extra/makeup/off-routine sessions
}

export interface TermFinalExam {
  id: string;
  rawDate: string;
  dateISO: string;      // Canonical local "YYYY-MM-DD"
  displayDate: string;  // e.g. "Dec 12"
  weekdayShort: string; // e.g. "Sat"
  weekdayLong: 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  startTime: string;
  endTime: string;
  courseCode: string;
  courseTitle: string;
  subject: string;
  room: string;
  teacher: string;
  status: EventStatus;
  syllabus?: string;
  marks?: string;
}

export interface ChangeLogItem {
  id?: string;
  timestamp: string;
  text: string;
}

export interface AssignmentItem {
  id?: string;
  day: 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  subject: string;
  title: string;
  task_details: string;
  marks_weight: string;
}

export interface RoutineAssignment {
  id: string;
  subject: string;
  syllabus: string;
  teacher: string;
  room: string;
  endTime: string;
  status: string;
  marks?: string;
}
