import type { Payload, PayloadRequest } from 'payload'
import { inspectEnvelope, verifyTurnstile } from './antibot.js'
import { DEFAULT_ATTACHMENT_TYPES, matchesMimeType, sniffMimeType } from './files.js'
import { type LeadOriginOptions, leadOrigin } from './leadOrigin.js'
import { normalizeSubmission } from './normalize.js'
import {
  type FieldSpec,
  isChecked,
  type SubmissionEntry,
  type ValidationIssue,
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
  /**
   * `false` when the site does not use this package's consent: `secureFormBuilder`
   * adds no `requiresConsent`, `consentGiven` or `consentAt`, and the endpoint
   * neither asks for it nor stores it. Default: true.
   */
  consent?: boolean
  /** After the submission is stored. An error here is logged and never undoes it. */
  afterSubmit?: AfterSubmit[]
  /**
   * Files in the Form Builder's `upload` fields. Off by default: a request
   * with files is refused (`attachmentsDisabled`). `true` takes the defaults.
   */
  attachments?: AttachmentOptions | boolean
}

export interface AttachmentOptions {
  /** Per file. The field's own `maxFileSize` can lower it. Default: 10 MB. */
  maxBytes?: number
  /** Per submission. Default: 5. */
  maxFiles?: number
  /** Real types (by the bytes) accepted. The field's `mimeTypes` can narrow them. Default: JPEG, PNG, WEBP, HEIC and PDF. */
  allowedTypes?: readonly string[]
}

interface PreparedFile {
  field: string
  name: string
  type: string
  bytes: Uint8Array
}

type NodeBuffer = { from(bytes: Uint8Array): Uint8Array }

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
/**
 * Phones name every photo "image.jpg", and two submissions at once would race
 * for the same key in the bucket: a random prefix keeps them apart.
 */
function uniqueName(name: string): string {
  const id =
    globalThis.crypto?.randomUUID?.().slice(0, 8) ?? Math.random().toString(36).slice(2, 10)
  return `${id}-${name}`
}

/** The upload fields a Payload ValidationError points at, as `fileType` issues. */
function fileErrors(err: unknown, uploads: Map<string, FieldSpec>): ValidationIssue[] {
  const errors = (err as { data?: { errors?: { path?: string; field?: string }[] } })?.data?.errors
  if ((err as { name?: string })?.name !== 'ValidationError' || !Array.isArray(errors)) return []
  const fields = new Set(
    errors.map((entry) => entry.path ?? entry.field ?? '').filter((field) => uploads.has(field)),
  )
  return [...fields].map((field) => ({ field, code: 'fileType' as const }))
}

/** Can an anonymous visitor read this collection? Asked once per collection. */
async function isPrivate(payload: Payload, slug: string, cache: Map<string, boolean>) {
  const known = cache.get(slug)
  if (known !== undefined) return known
  const read = payload.collections[slug as 'forms']?.config.access?.read
  let result: unknown = true
  if (payload.collections[slug as 'forms']) {
    try {
      // No read access defined: Payload's default, logged-in users only.
      result = read
        ? await read({ req: { user: null, payload, headers: new Headers() } } as never)
        : false
    } catch {
      // It fails for an anonymous visitor, so it can't read either.
      result = false
    }
  }
  // A where-query is a public read of some documents: not private.
  const isPrivateCollection = !result
  cache.set(slug, isPrivateCollection)
  return isPrivateCollection
}

export function createSubmitHandler(options: SubmitOptions) {
  const privacy = new Map<string, boolean>()
  return async (req: PayloadRequest): Promise<Response> => {
    const { payload } = req
    if (options.rateLimit && (await options.rateLimit(req))) {
      return json({ error: 'rateLimited' }, 429)
    }
    const attachments = options.attachments === true ? {} : options.attachments || undefined
    const maxBytes = attachments?.maxBytes ?? 10 * 1024 * 1024
    const maxFiles = attachments?.maxFiles ?? 5
    const files = new Map<string, File[]>()
    let body: Body
    if ((req.headers.get('content-type') ?? '').includes('multipart/form-data')) {
      if (!attachments) return json({ error: 'attachmentsDisabled' }, 400)
      // Refused before reading it: the whole body is read into memory.
      const length = Number(req.headers.get('content-length') ?? 0)
      if (length > maxBytes * maxFiles + 1024 * 1024) return json({ error: 'fileTooLarge' }, 413)
      try {
        const formData = (await (req as { formData?: () => Promise<FormData> }).formData?.()) as
          | FormData
          | undefined
        if (!formData) return json({ error: 'invalidBody' }, 400)
        const raw = formData.get('_payload')
        body = JSON.parse(typeof raw === 'string' ? raw : 'null') as Body
        for (const [name, value] of formData.entries()) {
          // A file input left empty still sends a nameless, empty file.
          if (name === '_payload' || typeof value === 'string' || (!value.size && !value.name)) {
            continue
          }
          files.set(name, [...(files.get(name) ?? []), value])
        }
      } catch {
        return json({ error: 'invalidBody' }, 400)
      }
    } else {
      try {
        body = ((await req.json?.()) ?? {}) as Body
      } catch {
        return json({ error: 'invalidBody' }, 400)
      }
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

    const parsed = entries(body.submissionData ?? [])
    if (!parsed) return json({ error: 'invalidBody' }, 400)
    let data = parsed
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
    const requiresConsent = options.consent !== false && form.requiresConsent === true
    const fields: FieldSpec[] = [
      ...(form.fields ?? []),
      ...(requiresConsent ? [{ blockType: 'checkbox', name: CONSENT_FIELD, required: true }] : []),
    ]
    const uploads = new Map(
      fields
        .filter((field) => field.blockType === 'upload' && field.name)
        .map((field) => [field.name as string, field]),
    )
    const issues: ValidationIssue[] = []
    // An upload field's value in submissionData would be taken by the Form
    // Builder as the id of a file already stored: anyone's. An empty one (an
    // optional file left out, as react-hook-form sends it) is just dropped.
    const blank = (value: unknown) => value === undefined || value === null || value === ''
    for (const entry of data) {
      if (uploads.has(entry.field) && !blank(entry.value)) {
        issues.push({ field: entry.field, code: 'unknownField' })
      }
    }
    data = data.filter((entry) => !(uploads.has(entry.field) && blank(entry.value)))
    issues.push(
      ...validateSubmission(
        fields,
        [
          ...data.filter((entry) => !uploads.has(entry.field)),
          ...[...files.keys()]
            .filter((field) => uploads.has(field))
            .map((field) => ({ field, value: 'file' })),
        ],
        options.limits,
      ),
    )
    const prepared: PreparedFile[] = []
    let count = 0
    for (const [field, list] of files) {
      const spec = uploads.get(field)
      if (!spec) {
        issues.push({ field, code: 'unknownField' })
        continue
      }
      count += list.length
      if (count > maxFiles || (!spec.multiple && list.length > 1)) {
        issues.push({ field, code: 'tooManyFiles' })
        continue
      }
      const limit = Math.min(maxBytes, spec.maxFileSize || Number.POSITIVE_INFINITY)
      const allowed = attachments?.allowedTypes ?? DEFAULT_ATTACHMENT_TYPES
      const declared = (spec.mimeTypes ?? []).map((entry) => entry.mimeType).filter(Boolean)
      for (const upload of list) {
        if (upload.size > limit) {
          issues.push({ field, code: 'fileTooLarge' })
          break
        }
        const bytes = new Uint8Array(await upload.arrayBuffer())
        const type = sniffMimeType(bytes)
        if (
          !type ||
          !allowed.includes(type) ||
          (declared.length > 0 && !matchesMimeType(type, declared))
        ) {
          issues.push({ field, code: 'fileType' })
          break
        }
        prepared.push({ field, name: uniqueName(upload.name || field), type, bytes })
      }
    }
    if (issues.length > 0) return json({ error: 'invalid', issues }, 400)

    // Where the Form Builder will store them has to be private: a lead's files
    // are personal data. Checked as an anonymous visitor would be.
    for (const slug of new Set(
      prepared.map((entry) => uploads.get(entry.field)?.uploadCollection ?? ''),
    )) {
      if (!(await isPrivate(payload, slug, privacy))) {
        payload.logger.error(
          `[payload-forms] refused to store attachments in "${slug}": anonymous visitors can read it`,
        )
        return json({ error: 'attachmentsNotPrivate' }, 500)
      }
    }
    let uploadReq: Record<string, unknown> | undefined
    if (prepared.length > 0) {
      const NodeBuffer = (globalThis as { Buffer?: NodeBuffer }).Buffer
      if (!NodeBuffer) return json({ error: 'fileNotStored' }, 503)
      const byField: Record<string, unknown[]> = {}
      for (const entry of prepared) {
        // What the Form Builder's upload hook reads from req.files, with the real type.
        byField[entry.field] = [
          ...(byField[entry.field] ?? []),
          {
            name: entry.name,
            data: NodeBuffer.from(entry.bytes),
            mimetype: entry.type,
            size: entry.bytes.byteLength,
          },
        ]
      }
      uploadReq = {
        files: Object.fromEntries(
          Object.entries(byField).map(([field, list]) => [
            field,
            list.length === 1 ? list[0] : list,
          ]),
        ),
      }
    }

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
        // A fresh one, not the visitor's: it only carries the files.
        ...(uploadReq ? { req: uploadReq as never } : {}),
      })) as SubmittedEvent['submission']
    } catch (err) {
      // The Form Builder (or Payload's upload) refused a file: an invalid file
      // (a PDF without its trailer, say), not a storage failure. Retrying won't help.
      const refused = fileErrors(err, uploads)
      if (prepared.length > 0 && refused.length > 0) {
        return json({ error: 'invalid', issues: refused }, 400)
      }
      payload.logger.error({ err }, '[payload-forms] could not store a submission')
      return prepared.length > 0
        ? json({ error: 'fileNotStored' }, 503)
        : json({ error: 'notStored' }, 500)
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
      formData: () => request.formData(),
    } as unknown as PayloadRequest
    return endpoint.handler(req)
  }
}
