/*
 * Pure helpers for contacts (no imports, so node --test can load this file;
 * see tests/contacts-helpers.test.ts).
 */

export type Delimiter = ',' | ';' | '|' | 'tab' | 'new_line'

/** Numbers in pasted text, split the way the server splits them (for the count shown). */
export function countNumbers(text: string, delimiter: Delimiter): number {
  const separator = delimiter === 'new_line' ? /\r?\n/ : delimiter === 'tab' ? /\t/ : delimiter
  return text
    .split(separator)
    .map((part) => part.trim())
    .filter(Boolean).length
}

/**
 * The numbers a blacklist entry would add, cleaned the way EloquentBlacklistsRepository::store
 * cleans them (+, -, brackets and spaces dropped; digits only; at most 14; no repeats).
 */
export function blacklistNumbers(text: string, delimiter: Delimiter): string[] {
  const separator = delimiter === 'new_line' ? '\n' : delimiter === 'tab' ? '\t' : delimiter
  const numbers = text
    .split(separator)
    .map((part) => part.replace(/[\r\n+\-() ]/g, ''))
    .filter((part) => /^\d{1,14}$/.test(part))
  return [...new Set(numbers)]
}

/** "Date of birth" → "DATE_OF_BIRTH", a tag the server keeps as it is. */
export function tagFromLabel(label: string): string {
  return label
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
}

/** The name a contact is shown by: first and last name, else the phone number. */
export function contactName(row: { phone: string; values: Record<string, string | undefined> }): string {
  const name = [row.values.FIRST_NAME, row.values.LAST_NAME].filter(Boolean).join(' ').trim()
  return name || row.phone
}

/** The classic edit page's address, kept by the React app. */
export function editContactPath(group: string, contact: string): string {
  return `/contacts/${group}/edit?contact_id=${encodeURIComponent(contact)}`
}
