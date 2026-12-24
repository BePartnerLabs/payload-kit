import type { Payload, PayloadRequest } from 'payload'
import { inspectEnvelope, verifyTurnstile } from './antibot.js'
import { type LeadOriginOptions, leadOrigin } from './leadOrigin.js'
import { normalizeSubmission } from './normalize.js'
import {
  type FieldSpec,
  isChecked,
  type SubmissionEntry,
  type ValidationLimits,
  validateSubmission,
} from './validation.js'

/** Name of the consent checkbox the form renders when it `requiresConsent`. */
export const CONSENT_FIELD = 'consent'

export interface SubmittedEvent {
  payload: Payload
  req: PayloadRequest
  /** The stored submission. */
  submission: { id: number | string } & Record<string, unknown>
  /** The form, read with its fields. */
  form: Record<string, unknown>
}

export type AfterSubmit = (event: SubmittedEvent) => unknown

export interface SubmitOptions {
  /** Slug of the forms collection. Default: `forms`. */
  formsSlug: string
  /** Slug of the submissions collection. Default: `form-submissions`. */
  submissionsSlug: string
  /** True when the request should be refused (429). Pass the site's rate limiter. */
  rateLimit?: (req: PayloadRequest) => boolean | Promise<boolean>
  /** The Turnstile secret, or a function that reads it (e.g. from a global). None: Turnstile off. */
  turnstileSecret?:
    | string
    | ((req: PayloadRequest) => string | undefined | Promise<string | undefined>)
  /** Faster than this is a script. Default: 3000 ms. */
  minFillMs?: number
  limits?: ValidationLimits
  /** The page and campaign of the lead. `false` to leave them out. */
  leadOrigin?: LeadOriginOptions | false
  /** After the submission is stored. An error here is logged and never undoes it. */
  afterSubmit?: AfterSubmit[]
}

interface Body {
  form?: unknown
  submissionData?: unknown
  honeypot?: unknown
  renderedAt?: unknown
  turnstileToken?: unknown
}

const json = (body: unknown, status: number) => Response.json(body, { status })

/** The visitor's IP as the proxy in front reports it. */
export function clientIp(headers: Headers): string | undefined {
  return (
    headers.get('cf-connecting-ip') ??
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    headers.get('x-real-ip') ??
    undefined
  )
}

const entries = (value: unknown): SubmissionEntry[] | undefined => {
  if (!Array.isArray(value)) return undefined
  const out: SubmissionEntry[] = []
  for (const entry of value) {
    if (
      !entry ||
      typeof entry !== 'object' ||
      typeof (entry as { field?: unknown }).field !== 'string'
    ) {
      return undefined
    }
    out.push({ field: (entry as SubmissionEntry).field, value: (entry as SubmissionEntry).value })
  }
  return out
}

/**
 * The one way in for a submission: rate limit, the cheap anti-bot checks,
 * Turnstile, validation against the form's own fields, then the create (with
 * access overridden: the collection itself refuses public creates, so nobody
 * can walk around these checks), then the site's `afterSubmit`.
 * Answers `{ ok: true, id }`; never the stored document.
 */
export function createSubmitHandler(options: SubmitOptions) {
  return async (req: PayloadRequest): Promise<Response> => {
    const { payload } = req
    if (options.rateLimit && (await options.rateLimit(req))) {
      return json({ error: 'rateLimited' }, 429)
    }
    let body: Body
    try {
      body = ((await req.json?.()) ?? {}) as Body
    } catch {
      return json({ error: 'invalidBody' }, 400)
    }
    if (!body || typeof body !== 'object') return json({ error: 'invalidBody' }, 400)

    const verdict = inspectEnvelope(body, { minFillMs: options.minFillMs })
    if (!verdict.ok) {
      // As if it worked: a bot that learns what caught it adapts.
      payload.logger.warn(`[payload-forms] discarded a submission (${verdict.reason})`)
      return json({ ok: true }, 201)
    }

    const secret =
      typeof options.turnstileSecret === 'function'
        ? await options.turnstileSecret(req)
        : options.turnstileSecret
    if (secret) {
      const human = await verifyTurnstile({
        token: typeof body.turnstileToken === 'string' ? body.turnstileToken : undefined,
        secret,
        ip: clientIp(req.headers),
        onUnavailable: (err) =>
          payload.logger.error({ err }, '[payload-forms] Turnstile could not be reached'),
      })
      if (!human) return json({ error: 'botCheckFailed' }, 403)
    }

    const data = entries(body.submissionData ?? [])
    if (!data) return json({ error: 'invalidBody' }, 400)
    if ((typeof body.form !== 'string' && typeof body.form !== 'number') || body.form === '') {
      return json({ error: 'unknownForm' }, 400)
    }
    const form = (await payload
      .findByID({
        collection: options.formsSlug as 'forms',
        id: body.form,
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => null)) as (Record<string, unknown> & { fields?: FieldSpec[] }) | null
    if (!form) return json({ error: 'unknownForm' }, 400)

    const locale = typeof req.locale === 'string' ? req.locale : undefined
    const requiresConsent = form.requiresConsent === true
    const fields: FieldSpec[] = [
      ...(form.fields ?? []),
      ...(requiresConsent ? [{ blockType: 'checkbox', name: CONSENT_FIELD, required: true }] : []),
    ]
    const issues = validateSubmission(fields, data, options.limits)
    if (issues.length > 0) return json({ error: 'invalid', issues }, 400)

    const consent = data.find((entry) => entry.field === CONSENT_FIELD)
    const stored = normalizeSubmission(fields, data).filter(
      (entry) => !(requiresConsent && entry.field === CONSENT_FIELD),
    )
    const origin = options.leadOrigin === false ? [] : leadOrigin(req as never, options.leadOrigin)

    let submission: SubmittedEvent['submission']
    try {
      submission = (await payload.create({
        collection: options.submissionsSlug as 'form-submissions',
        data: {
          form: body.form,
          submissionData: [...stored, ...origin].map((entry) => ({
            field: entry.field,
            value: typeof entry.value === 'string' ? entry.value : String(entry.value),
          })),
          ...(requiresConsent
            ? { consentGiven: isChecked(consent?.value), consentAt: new Date().toISOString() }
            : {}),
        } as never,
        overrideAccess: true,
        // The visitor's locale (`?locale=`): the Form Builder's e-mails are per language.
        ...(locale ? { locale: locale as never } : {}),
        // Its own request, so its own transaction, committed before create
        // returns: afterSubmit (a CRM sync) never runs inside it and can't undo the lead.
      })) as SubmittedEvent['submission']
    } catch (err) {
      payload.logger.error({ err }, '[payload-forms] could not store a submission')
      return json({ error: 'notStored' }, 500)
    }

    for (const hook of options.afterSubmit ?? []) {
      try {
        await hook({ payload, req, submission, form })
      } catch (err) {
        payload.logger.error(
          { err },
          '[payload-forms] afterSubmit failed; the submission is stored',
        )
      }
    }
    return json({ ok: true, id: submission.id }, 201)
  }
}

export interface SubmitRouteOptions {
  /** The Payload instance, or how to get it (`() => getPayload({ config })`). */
  payload: Payload | (() => Promise<Payload>)
  /** Slug of the submissions collection. Default: `form-submissions`. */
  collection?: string
  /** Path of the endpoint, as in `secureFormBuilder`. Default: `/submit`. */
  path?: string
}

type Endpoint = {
  path: string
  method: string
  handler: (req: PayloadRequest) => Promise<Response>
}

/**
 * The same submit endpoint as a Next route handler, for a site that serves it
 * outside `/api` (a firewall that closes `/api` during a release, say). It
 * runs the endpoint `secureFormBuilder` registered, with its options: nothing
 * is configured twice.
 *
 * ```ts
 * // app/(frontend)/forms/submit/route.ts
 * export const POST = createSubmitRoute({ payload: () => getPayload({ config }) })
 * ```
 */
export function createSubmitRoute(options: SubmitRouteOptions) {
  const slug = options.collection ?? 'form-submissions'
  const path = options.path ?? '/submit'
  return async (request: Request): Promise<Response> => {
    const payload =
      typeof options.payload === 'function' ? await options.payload() : options.payload
    const endpoints = payload.collections[slug as 'form-submissions']?.config.endpoints
    const endpoint = (Array.isArray(endpoints) ? (endpoints as Endpoint[]) : []).find(
      (candidate) => candidate.path === path && candidate.method === 'post',
    )
    if (!endpoint) {
      throw new Error(
        `[payload-forms] no POST ${path} on "${slug}": is formBuilderPlugin(secureFormBuilder(...)) registered?`,
      )
    }
    const locale = new URL(request.url).searchParams.get('locale') ?? undefined
    const req = {
      payload,
      user: null,
      locale,
      query: locale ? { locale } : {},
      headers: request.headers,
      url: request.url,
      json: () => request.json(),
    } as unknown as PayloadRequest
    return endpoint.handler(req)
  }
}
