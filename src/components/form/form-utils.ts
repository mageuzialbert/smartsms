import { useCallback } from 'react'
import { isAxiosError } from 'axios'
import type { FieldPath, FieldValues, UseFormReturn } from 'react-hook-form'

import { describeError } from '@/lib/api'

/** "1,500.50" in the business separators → 1500.5; null when not a plain number. */
export function parseAmount(text: string, thousand: string, decimal: string, allowNegative = false): number | null {
  let value = text.trim()
  if (thousand) value = value.split(thousand).join('')
  if (decimal && decimal !== '.') value = value.replace(decimal, '.')
  const pattern = allowNegative ? /^-?\d+(\.\d+)?$/ : /^\d+(\.\d+)?$/
  return pattern.test(value) ? Number(value) : null
}

/** Thousand and decimal separators for amounts typed into forms ("1,500.50"). */
const THOUSAND_SEPARATOR = ','
const DECIMAL_SEPARATOR = '.'

/** parseAmount with the platform's separators. */
export function useAmountParser() {
  return useCallback(
    (text: string, allowNegative = false) => parseAmount(text, THOUSAND_SEPARATOR, DECIMAL_SEPARATOR, allowNegative),
    [],
  )
}

/** Every field path of the form values, e.g. "name", "lines.0.quantity". */
function fieldPaths(value: unknown, prefix = ''): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => [`${prefix}${index}`, ...fieldPaths(item, `${prefix}${index}.`)])
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) => [`${prefix}${key}`, ...fieldPaths(item, `${prefix}${key}.`)])
  }
  return []
}

/**
 * Puts the server's validation messages (Laravel 422, keyed like
 * "lines.0.quantity") on the matching fields and focuses the first one.
 * Returns the message to show above the form, or null when every error
 * found its field.
 */
export function applyServerErrors<T extends FieldValues>(form: UseFormReturn<T>, error: unknown, mapField?: (name: string) => string): string | null {
  const info = describeError(error)
  const known = new Set(fieldPaths(form.getValues()))
  let unmatched = false
  let focused = false
  for (const [name, message] of Object.entries(info.fieldErrors)) {
    // The API's field name, moved to where the form keeps it (e.g. "api_key" → "credentials.api_key").
    const field = mapField ? mapField(name) : name
    if (known.has(field)) {
      form.setError(field as FieldPath<T>, { type: 'server', message }, { shouldFocus: !focused })
      focused = true
    } else {
      unmatched = true
    }
  }
  if (info.status === 422 && !unmatched) return null
  // Subscription and quota checks answer 403 with their own explanation.
  const serverMessage = isAxiosError(error) ? (error.response?.data as { message?: string } | undefined)?.message : undefined
  if (info.status === 403 && serverMessage && serverMessage !== 'Unauthorized action.') return serverMessage
  return info.message
}
