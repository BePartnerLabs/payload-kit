import type { FieldSpec, SubmissionEntry } from './validation.js'

/** Only `+` and digits: what a CRM's phone column accepts. */
export function normalizePhone(value: string): string {
  const digits = value.replace(/[^\d+]/g, '')
  return digits.startsWith('+')
    ? `+${digits.slice(1).replace(/\+/g, '')}`
    : digits.replace(/\+/g, '')
}

/** Adds the scheme people leave out. */
export function normalizeWebsite(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return trimmed
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

/**
 * The values as they should be stored: trimmed text, phones and websites
 * normalized, and `''` instead of null (an untouched radio group sends null,
 * and a NOT NULL column would refuse the whole submission over it).
 */
export function normalizeSubmission(
  fields: readonly FieldSpec[],
  data: readonly SubmissionEntry[],
): SubmissionEntry[] {
  const byName = new Map(fields.filter((f) => f.name).map((f) => [f.name as string, f]))
  return data.map((entry) => {
    const value = entry.value ?? ''
    if (typeof value !== 'string') return { field: entry.field, value }
    const spec = byName.get(entry.field)
    if (spec?.blockType === 'text' && spec.valueType === 'phone') {
      return { field: entry.field, value: normalizePhone(value) }
    }
    if (spec?.blockType === 'text' && spec.valueType === 'website') {
      return { field: entry.field, value: normalizeWebsite(value) }
    }
    return { field: entry.field, value: value.trim() }
  })
}
