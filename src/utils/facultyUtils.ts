export interface FacultyMember {
  initials: string;
  fullName: string;
  display: string;
}

const PLACEHOLDER_VALUES = new Set(['tba', 'n/a', 'na', 'not designated', '-', 'none']);

const HONORIFICS = new Set([
  'dr',
  'dr.',
  'prof',
  'prof.',
  'mr',
  'mr.',
  'ms',
  'ms.',
  'mrs',
  'mrs.',
  'engr',
  'engr.',
  'md',
  'md.',
]);

function isUppercaseCode(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && /^[A-Z0-9\s&/.,-]+$/.test(trimmed) && /[A-Z]/.test(trimmed);
}

export interface ParsedFacultyResult {
  members: FacultyMember[];
  connectors: Array<'&' | 'or'>;
}

/**
 * Returns true when an event type represents a Lecture (not Exam/CT/TF or Lab/Sessional).
 */
export function isLectureEventType(eventType?: string): boolean {
  const raw = (eventType || '').trim().toLowerCase();
  if (!raw) return false;
  if (
    raw.includes('exam') ||
    raw === 'ct' ||
    raw.startsWith('test') ||
    raw === 'tf' ||
    raw.includes('final') ||
    raw.includes('lab') ||
    raw.includes('sessional')
  ) {
    return false;
  }
  return raw.includes('lecture') || raw === 'class' || raw === 'theory';
}

/**
 * Splits a string on top-level `/` or `&` (outside parentheses) and records each separator
 * so `/` can be rendered as `or` for Lectures and `&` for Exams/Labs.
 */
function splitTopLevelWithConnectors(input: string): {
  parts: string[];
  connectors: Array<'/' | '&'>;
} {
  const parts: string[] = [];
  const connectors: Array<'/' | '&'> = [];
  let current = '';
  let depth = 0;
  let pendingSep: '/' | '&' | null = null;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '(') {
      depth++;
      current += ch;
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (depth === 0 && (ch === '/' || ch === '&')) {
      const trimmed = current.trim();
      if (trimmed) {
        if (parts.length > 0 && pendingSep) {
          connectors.push(pendingSep);
        }
        parts.push(trimmed);
      }
      pendingSep = ch;
      current = '';
    } else {
      current += ch;
    }
  }

  const tail = current.trim();
  if (tail) {
    if (parts.length > 0 && pendingSep) {
      connectors.push(pendingSep);
    }
    parts.push(tail);
  }
  return { parts, connectors };
}

function deriveInitialsFromName(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return '';
  if (isUppercaseCode(cleaned)) return cleaned;

  const rawWords = cleaned.split(/\s+/).filter(Boolean);
  const filteredWords = rawWords.filter((w) => !HONORIFICS.has(w.toLowerCase()));
  const sourceWords = filteredWords.length > 0 ? filteredWords : rawWords;

  const initials = sourceWords
    .map((word) => {
      // Handle dotted initials like "S.M." -> "SM"
      if (/^([A-Za-z]\.){2,}$/.test(word)) {
        return word.replace(/\./g, '').toUpperCase();
      }
      // Preserve standalone trailing digits like "Faculty 1" -> "F1"
      if (/^\d+$/.test(word)) {
        return word;
      }
      const match = word.match(/[A-Za-z0-9]/);
      return match ? match[0].toUpperCase() : '';
    })
    .join('');

  return initials || cleaned;
}

function parseSingleFaculty(chunk: string): FacultyMember | null {
  const trimmed = chunk.trim();
  if (!trimmed || PLACEHOLDER_VALUES.has(trimmed.toLowerCase())) {
    return null;
  }

  // Pattern 1: "Initials - Full Name" or "Full Name - Initials"
  const hyphenMatch = trimmed.match(/^(.+?)\s*[-–—]\s*(.+)$/);
  if (hyphenMatch) {
    const left = hyphenMatch[1].trim();
    const right = hyphenMatch[2].trim();
    const leftIsCode = isUppercaseCode(left);
    const rightIsCode = isUppercaseCode(right);
    if (leftIsCode && !rightIsCode) {
      return { initials: left, fullName: right, display: `${left} (${right})` };
    }
    if (rightIsCode && !leftIsCode) {
      return { initials: right, fullName: left, display: `${left} (${right})` };
    }
  }

  // Pattern 2: "Initials (Full Name)", "Full Name (Initials)", or "Initials (Dept)"
  const parenMatch = trimmed.match(/^([^()]+?)\s*\(([^()]+)\)$/);
  if (parenMatch) {
    const prefix = parenMatch[1].trim();
    const inner = parenMatch[2].trim();
    const prefixIsCode = isUppercaseCode(prefix);
    const innerIsCode = isUppercaseCode(inner);

    if (prefixIsCode && /[a-z]/.test(inner)) {
      return { initials: prefix, fullName: inner, display: `${prefix} (${inner})` };
    }
    if (innerIsCode && /[a-z]/.test(prefix)) {
      return { initials: inner, fullName: prefix, display: `${prefix} (${inner})` };
    }
    if (prefixIsCode) {
      // e.g. "MSM (MSE)"
      return { initials: prefix, fullName: '', display: `${prefix} (${inner})` };
    }
  }

  // Pattern 3: Pure uppercase initials/code
  if (isUppercaseCode(trimmed)) {
    return { initials: trimmed, fullName: '', display: trimmed };
  }

  // Pattern 4: Plain full name (e.g. "Faculty 1", "Arman Hossain")
  return {
    initials: deriveInitialsFromName(trimmed),
    fullName: trimmed,
    display: trimmed,
  };
}

/**
 * Parses a raw Google Sheet teacher/faculty string into attending/alternative faculty members
 * alongside resolved connectors (`or` for `/` on Lectures; `&` for `/` on Exams/Labs and `&`).
 */
export function parseFacultySchedule(rawTeacher?: string, eventType?: string): ParsedFacultyResult {
  const trimmed = (rawTeacher || '').trim();
  if (!trimmed || PLACEHOLDER_VALUES.has(trimmed.toLowerCase())) {
    return { members: [], connectors: [] };
  }

  const slashMeansOr = isLectureEventType(eventType);
  const resolveConnector = (rawSep: '/' | '&'): '&' | 'or' =>
    rawSep === '/' && slashMeansOr ? 'or' : '&';

  // Grouped trailing parentheses pattern:
  // e.g. "RA/FA (Dr. S.M. Rabiul Alam / Farhana Afroj)", "ARH & NMN (Arman Hossain & Nadim Mahmood Nayeem)",
  // "Dr. S.M. Rabiul Alam / Farhana Afroj (RA/FA)", or "MSM & AIK (MSE)"
  const groupedParenMatch = trimmed.match(/^([^()]+?)\s*\(([^()]+)\)$/);
  if (groupedParenMatch) {
    const prefix = groupedParenMatch[1].trim();
    const inner = groupedParenMatch[2].trim();
    const { parts: prefixParts, connectors: prefixSeps } = splitTopLevelWithConnectors(prefix);
    const { parts: innerParts, connectors: innerSeps } = splitTopLevelWithConnectors(inner);

    // 1-to-1 zipped pair or multi-pair (e.g. 2 initials + 2 full names)
    if (prefixParts.length > 0 && prefixParts.length === innerParts.length) {
      const zipped: FacultyMember[] = [];
      const zippedConnectors: Array<'&' | 'or'> = [];
      for (let i = 0; i < prefixParts.length; i++) {
        const member = parseSingleFaculty(`${prefixParts[i]} (${innerParts[i]})`);
        if (member) {
          if (zipped.length > 0 && i > 0) {
            const pSep = prefixSeps[i - 1] ?? '/';
            const iSep = innerSeps[i - 1] ?? '/';
            const rawSep: '/' | '&' = pSep === '&' || iSep === '&' ? '&' : '/';
            zippedConnectors.push(resolveConnector(rawSep));
          }
          zipped.push(member);
        }
      }
      if (zipped.length > 0) {
        return { members: zipped, connectors: zippedConnectors };
      }
    }

    // Multiple initials sharing a single uppercase department tag, e.g. "MSM & AIK (MSE)"
    if (prefixParts.length > 1 && innerParts.length === 1 && isUppercaseCode(innerParts[0])) {
      const sharedDept = innerParts[0];
      const members: FacultyMember[] = [];
      const deptConnectors: Array<'&' | 'or'> = [];
      prefixParts.forEach((part, i) => {
        const member = parseSingleFaculty(`${part} (${sharedDept})`);
        if (member) {
          if (members.length > 0 && i > 0) {
            deptConnectors.push(resolveConnector(prefixSeps[i - 1] ?? '&'));
          }
          members.push(member);
        }
      });
      if (members.length > 0) {
        return { members, connectors: deptConnectors };
      }
    }
  }

  // Per-faculty entries separated at top level by `/` or `&`:
  // e.g. "Faculty 1/Faculty 2", "AH (S.M. Arif Hossen)/FA (Farhana Afroj)", "RA/FA"
  const { parts: chunks, connectors: rawSeps } = splitTopLevelWithConnectors(trimmed);
  const members: FacultyMember[] = [];
  const resolvedConnectors: Array<'&' | 'or'> = [];
  chunks.forEach((chunk, i) => {
    const parsed = parseSingleFaculty(chunk);
    if (parsed) {
      if (members.length > 0 && i > 0) {
        resolvedConnectors.push(resolveConnector(rawSeps[i - 1] ?? '&'));
      }
      members.push(parsed);
    }
  });
  return { members, connectors: resolvedConnectors };
}

/**
 * Parses a raw Google Sheet teacher/faculty string into all faculty members.
 */
export function parseFacultyList(rawTeacher?: string, eventType?: string): FacultyMember[] {
  return parseFacultySchedule(rawTeacher, eventType).members;
}

/**
 * Joins a list of strings using resolved connectors (`&` or `or`),
 * e.g., ["A", "B"] -> "A & B" or "A or B"; ["A", "B", "C"] -> "A, B & C" or "A, B or C".
 */
export function joinFacultyLabels(items: string[], connectors?: Array<'&' | 'or'>): string {
  const clean = items.map((s) => s.trim()).filter(Boolean);
  if (clean.length === 0) return '';
  if (clean.length === 1) return clean[0];

  if (!connectors || connectors.length < clean.length - 1) {
    if (clean.length === 2) return `${clean[0]} & ${clean[1]}`;
    return `${clean.slice(0, -1).join(', ')} & ${clean[clean.length - 1]}`;
  }

  const relevant = connectors.slice(0, clean.length - 1);
  if (clean.length === 2) {
    return `${clean[0]} ${relevant[0]} ${clean[1]}`;
  }

  const allSame = relevant.every((c) => c === relevant[0]);
  if (allSame) {
    return `${clean.slice(0, -1).join(', ')} ${relevant[0]} ${clean[clean.length - 1]}`;
  }

  let out = clean[0];
  for (let i = 0; i < relevant.length; i++) {
    out += ` ${relevant[i]} ${clean[i + 1]}`;
  }
  return out;
}

/**
 * Compact initials string for unexpanded tiles and At a Glance cards
 * (e.g., "RA & FA" for Lab/Exam, "MH or ARH" for Lecture `/`).
 */
export function formatFacultyInitials(rawTeacher?: string, eventType?: string): string {
  const { members, connectors } = parseFacultySchedule(rawTeacher, eventType);
  return joinFacultyLabels(
    members.map((m) => m.initials),
    connectors
  );
}

/**
 * Clean inline display string for compact metadata rows such as AssignmentsModal
 * (e.g., "RA (Dr. S.M. Rabiul Alam) & FA (Farhana Afroj)" or "MH (Md Mehidi Hasan) or ARH (Arman Hossain)").
 */
export function formatFacultyInline(rawTeacher?: string, eventType?: string): string {
  const { members, connectors } = parseFacultySchedule(rawTeacher, eventType);
  return joinFacultyLabels(
    members.map((m) => m.display),
    connectors
  );
}
