/**
 * One rule engine for the browser and the server. The browser check is a
 * courtesy; the submission endpoint is public, so the server runs the same
 * rules again. One source means a rule can never tighten on one side only.
 */

/** Needs a dotted domain: "a@b" is not a lead anyone can answer. */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
/** Digits with the separators people type; normalizePhone keeps only + and digits. */
export const PHONE_PATTERN = /^\+?[\d\s().-]{7,25}$/
/** Forgiving about the scheme (people type "example.com"), strict about a dotted domain. */
export const URL_PATTERN = /^(https?:\/\/)?[^\s.]+\.[^\s]{2,}$/
/** What `<input type="date">` and `datetime-local` send (seconds optional). */
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?)?$/

/** What validation reads of a Form Builder field block. */
export interface FieldSpec {
  blockType?: string
  /** Blocks without a name (a message, a site's own address search) send nothing and are skipped. */
  name?: string | null
  required?: boolean | null
  /** On text fields: `text` (default), `phone` or `website`. */
  valueType?: string | null
  /** On upload fields (the Form Builder's `upload` block). */
  maxFileSize?: number | null
  mimeTypes?: { mimeType: string }[] | null
  multiple?: boolean | null
  uploadCollection?: string | null
}

export type ValidationCode =
  | 'required'
  | 'email'
  | 'number'
  | 'phone'
  | 'website'
  | 'date'
  | 'maxLength'
  | 'unknownField'
  | 'fileTooLarge'
  | 'fileType'
  | 'tooManyFiles'

export interface ValidationIssue {
  field: string
  code: ValidationCode
}

export interface ValidationLimits {
  /** Characters of a text field. Default: 200. */
  text?: number
  /** Characters of a textarea. Default: 5000. */
  textarea?: number
}

export interface SubmissionEntry {
  field: string
  value: unknown
}

/**
 * A checkbox as browsers and JSON send it: `true`, or `"on"` (a native
 * checkbox in FormData) or `"true"`. Anything else is unchecked. Validation
 * and storage both read it through here, so a box that passed `required` is
 * never stored as unchecked.
 */
export function isChecked(value: unknown): boolean {
  return value === true || value === 'on' || value === 'true'
}

const isEmpty = (value: unknown) =>
  value === undefined || value === null || value === '' || value === false

/**
 * The problem with one value, as a code (the site translates it), or null.
 * A block type it doesn't know only checks `required`: a site's own field types keep working.
 */
export function validateValue(
  field: FieldSpec,
  value: unknown,
  limits: ValidationLimits = {},
): ValidationCode | null {
  if (field.blockType === 'checkbox') return field.required && !isChecked(value) ? 'required' : null
  if (field.required && isEmpty(value)) return 'required'
  if (isEmpty(value)) return null
  const text = typeof value === 'string' ? value : String(value)
  switch (field.blockType) {
    case 'email':
      return EMAIL_PATTERN.test(text.trim()) ? null : 'email'
    case 'number':
      return text.trim() !== '' && Number.isFinite(Number(text)) ? null : 'number'
    case 'date':
      return DATE_PATTERN.test(text) ? null : 'date'
    case 'textarea':
      return text.length > (limits.textarea ?? 5000) ? 'maxLength' : null
    case 'text':
      if (field.valueType === 'phone') return PHONE_PATTERN.test(text.trim()) ? null : 'phone'
      if (field.valueType === 'website') return URL_PATTERN.test(text.trim()) ? null : 'website'
      return text.length > (limits.text ?? 200) ? 'maxLength' : null
    default:
      return null
  }
}

const named = (fields: readonly FieldSpec[]) =>
  new Map(
    fields
      .filter((field): field is FieldSpec & { name: string } => Boolean(field.name))
      .map((field) => [field.name, field]),
  )

/**
 * A whole submission, on the server. Also refuses fields the form doesn't
 * declare (a script can't invent columns) and catches required fields that
 * were left out of the request entirely.
 */
export function validateSubmission(
  fields: readonly FieldSpec[],
  data: readonly SubmissionEntry[],
  limits: ValidationLimits = {},
): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const byName = named(fields)
  const seen = new Set<string>()
  for (const entry of data) {
    const spec = byName.get(entry.field)
    if (!spec) {
      issues.push({ field: entry.field, code: 'unknownField' })
      continue
    }
    seen.add(entry.field)
    const code = validateValue(spec, entry.value, limits)
    if (code) issues.push({ field: entry.field, code })
  }
  for (const [name, spec] of byName) {
    if (spec.required && !seen.has(name)) issues.push({ field: name, code: 'required' })
  }
  return issues
}
