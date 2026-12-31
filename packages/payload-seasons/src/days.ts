/** A calendar day, `YYYY-MM-DD`. Compared as text, so no clock change can move it. */
const DAY = /^\d{4}-\d{2}-\d{2}/

/**
 * The day of a stored date, or null if it is not one. Payload keeps a day as an ISO
 * date at noon UTC; what counts is the day that is written, not an instant.
 */
export const toDay = (value: unknown): string | null => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10)
  }
  const day = typeof value === 'string' ? DAY.exec(value)?.[0] : undefined
  if (!day) return null
  // Date rolls 2027-02-30 over to March: a real day comes back as it was written.
  const date = new Date(`${day}T12:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day) ? day : null
}

/** Noon UTC, like Payload's day picker: the admin shows the same day in any time zone. */
export const storedDay = (day: string): string => `${day}T12:00:00.000Z`

/** The local day of an instant in an IANA time zone. */
export const dayIn = (date: Date, timeZone: string): string => {
  const parts: Record<string, string> = {}
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  for (const { type, value } of format.formatToParts(date)) parts[type] = value
  return `${parts.year}-${parts.month}-${parts.day}`
}
