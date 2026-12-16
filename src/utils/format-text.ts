/**
 * Display helpers for person / product names.
 */

/**
 * Title-case each word: "sulayman ibrahim" → "Sulayman Ibrahim".
 * Capitalises the first letter after the start, a space, an apostrophe or a
 * hyphen, and works on accented letters ("élodie" → "Élodie").
 */
export function toTitleCase(value: unknown): string {
  if (value == null) return '';
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/(^|[\s'’-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

/**
 * Display rule for PEOPLE (users, owners, staff, cashiers, assignees, authors,
 * customers): Title Case with collapsed whitespace.
 *   'sulayman  IBRAHIM' → 'Sulayman Ibrahim'
 *   'o\'brien-smith'   → 'O\'Brien-Smith'
 * Use this for every name you DISPLAY. Form inputs keep the raw value.
 */
export function formatPersonName(value: unknown): string {
  if (value == null) return '';
  return toTitleCase(String(value).replace(/\s+/g, ' '));
}

/** MUI sx snippet for capitalized display of names / product titles */
export const capitalizeSx = { textTransform: 'capitalize' as const };
