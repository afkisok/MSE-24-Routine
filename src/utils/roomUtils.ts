const DASH_DELIMITER_RE = /[\u002D\u2010-\u2015\u2212]/;

/**
 * Returns only the segment before the first dash for compact/summary views.
 * Handles ASCII hyphen (-), Unicode dashes (–, —, ‐, ‑), and minus (−).
 * Expanded modals should render the raw room string directly.
 */
export function formatCompactRoom(rawRoom?: string, fallback = 'TBA'): string {
  const trimmed = (rawRoom || '').trim();
  if (!trimmed) return fallback;
  const beforeDash = trimmed.split(DASH_DELIMITER_RE)[0]?.trim();
  return beforeDash || trimmed;
}
