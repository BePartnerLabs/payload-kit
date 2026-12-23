import type { Payload } from 'payload'

/** What a page needs to render a form; never its notification e-mails or a site's integration keys. */
export const PUBLIC_FORM_FIELDS = [
  'title',
  'fields',
  'submitButtonLabel',
  'confirmationType',
  'confirmationMessage',
  'redirect',
  'requiresConsent',
] as const

/**
 * A form for the page, read on the server (forms are closed to the API).
 * Null when it doesn't exist. `extra` adds fields a site's own render needs.
 */
export async function getPublicForm(
  payload: Payload,
  id: number | string,
  options: { slug?: string; extra?: readonly string[]; locale?: string } = {},
): Promise<Record<string, unknown> | null> {
  const select = Object.fromEntries(
    [...PUBLIC_FORM_FIELDS, ...(options.extra ?? [])].map((name) => [name, true]),
  )
  const form = await payload
    .findByID({
      collection: (options.slug ?? 'forms') as 'forms',
      id,
      depth: 0,
      overrideAccess: true,
      select: select as never,
      ...(options.locale ? { locale: options.locale as never } : {}),
    })
    .catch(() => null)
  return (form as Record<string, unknown> | null) ?? null
}
