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

/**
 * Splits a string on top-level `/` or `&` (outside parentheses) so multi-faculty entries
 * like "AH (S.M. Arif Hossen)/FA (Farhana Afroj)" or "Faculty 1/Faculty 2" stay intact per member.
 */
function splitTopLevelSeparators(input: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;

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
      if (trimmed) parts.push(trimmed);
      current = '';
    } else {
      current += ch;
    }
  }

  const tail = current.trim();
  if (tail) parts.push(tail);
  return parts;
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
 * Parses a raw Google Sheet teacher/faculty string into all attending faculty members.
 * Slash (`/`) and ampersand (`&`) denote co-attending faculty (e.g. "Faculty 1/Faculty 2"
 * or "RA/FA (Dr. S.M. Rabiul Alam / Farhana Afroj)").
 */
export function parseFacultyList(rawTeacher?: string): FacultyMember[] {
  const trimmed = (rawTeacher || '').trim();
  if (!trimmed || PLACEHOLDER_VALUES.has(trimmed.toLowerCase())) {
    return [];
  }

  // Grouped trailing parentheses pattern:
  // e.g. "RA/FA (Dr. S.M. Rabiul Alam / Farhana Afroj)", "ARH & NMN (Arman Hossain & Nadim Mahmood Nayeem)",
  // "Dr. S.M. Rabiul Alam / Farhana Afroj (RA/FA)", or "MSM & AIK (MSE)"
  const groupedParenMatch = trimmed.match(/^([^()]+?)\s*\(([^()]+)\)$/);
  if (groupedParenMatch) {
    const prefix = groupedParenMatch[1].trim();
    const inner = groupedParenMatch[2].trim();
    const prefixParts = splitTopLevelSeparators(prefix);
    const innerParts = splitTopLevelSeparators(inner);

    // 1-to-1 zipped pair or multi-pair (e.g. 2 initials + 2 full names)
    if (prefixParts.length > 0 && prefixParts.length === innerParts.length) {
      const zipped: FacultyMember[] = [];
      for (let i = 0; i < prefixParts.length; i++) {
        const member = parseSingleFaculty(`${prefixParts[i]} (${innerParts[i]})`);
        if (member) zipped.push(member);
      }
      if (zipped.length > 0) return zipped;
    }

    // Multiple initials sharing a single uppercase department tag, e.g. "MSM & AIK (MSE)"
    if (prefixParts.length > 1 && innerParts.length === 1 && isUppercaseCode(innerParts[0])) {
      const sharedDept = innerParts[0];
      const members = prefixParts
        .map((part) => parseSingleFaculty(`${part} (${sharedDept})`))
        .filter((m): m is FacultyMember => m !== null);
      if (members.length > 0) return members;
    }
  }

  // Per-faculty entries separated at top level by `/` or `&`:
  // e.g. "Faculty 1/Faculty 2", "AH (S.M. Arif Hossen)/FA (Farhana Afroj)", "RA/FA"
  const chunks = splitTopLevelSeparators(trimmed);
  const members: FacultyMember[] = [];
  for (const chunk of chunks) {
    const parsed = parseSingleFaculty(chunk);
    if (parsed) members.push(parsed);
  }
  return members;
}

/**
 * Joins a list of strings naturally with `&` (e.g., ["A", "B"] -> "A & B", ["A", "B", "C"] -> "A, B & C").
 */
export function joinFacultyLabels(items: string[]): string {
  const clean = items.map((s) => s.trim()).filter(Boolean);
  if (clean.length === 0) return '';
  if (clean.length === 1) return clean[0];
  if (clean.length === 2) return `${clean[0]} & ${clean[1]}`;
  return `${clean.slice(0, -1).join(', ')} & ${clean[clean.length - 1]}`;
}

/**
 * Compact initials string for unexpanded tiles and At a Glance cards (e.g., "RA & FA").
 */
export function formatFacultyInitials(rawTeacher?: string): string {
  const members = parseFacultyList(rawTeacher);
  return joinFacultyLabels(members.map((m) => m.initials));
}

/**
 * Clean inline display string for compact metadata rows such as AssignmentsModal
 * (e.g., "RA (Dr. S.M. Rabiul Alam) & FA (Farhana Afroj)" or "Faculty 1 & Faculty 2").
 */
export function formatFacultyInline(rawTeacher?: string): string {
  const members = parseFacultyList(rawTeacher);
  return joinFacultyLabels(members.map((m) => m.display));
}
