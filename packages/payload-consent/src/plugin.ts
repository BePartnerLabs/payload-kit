import type {
  Access,
  CollectionConfig,
  CollectionSlug,
  Field,
  PayloadRequest,
  Plugin,
} from 'payload'
import { adminOnly } from './adminOnly.js'
import type { Consent } from './defineConsent.js'

export type ConsentPluginOptions = {
  /** The definition from `defineConsent`, shared with the banner. */
  consent: Consent
  /** Slug of the log collection. Default `consent-logs`. */
  slug?: string
  /** Path of the record endpoint, under the collection. Default `/record` (`POST /api/<slug>/record`). */
  endpointPath?: string
  /**
   * `true` when the request must be refused with 429, e.g. the rate limiter of
   * `@be-partner-labs/payload-security`. Default: no limit.
   */
  rateLimit?: (req: PayloadRequest) => boolean | Promise<boolean>
  /** Read and delete of the log. Default: who may enter the admin panel. Create and update are always closed: rows come only from the endpoint and are never edited. */
  access?: { read?: Access; delete?: Access }
  /** Labels of the category checkboxes in the admin. Default: the category key. */
  categoryLabels?: Record<string, string | Record<string, string>>
  /** Any other collection override (labels, admin group…), merged last. */
  overrides?: Partial<Omit<CollectionConfig, 'slug' | 'fields' | 'endpoints'>>
}

/** Ids come from the site's own banner; anything longer is a bug or junk. */
const MAX_LENGTH = 128

const bounded = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, MAX_LENGTH) : undefined
}

const json = (body: unknown, status: number) => Response.json(body, { status })

/**
 * A proof-of-consent log: one row per decision, with the random id the banner
 * also writes in the visitor's cookie, the choices and the policy version. It
 * holds no personal data (no IP, no fingerprint). Rows are only created by the
 * record endpoint, which answers just the id: an anonymous caller can't read
 * back what is stored.
 */
export const consentPlugin =
  ({
    consent,
    slug = 'consent-logs',
    endpointPath = '/record',
    rateLimit,
    access = {},
    categoryLabels = {},
    overrides = {},
  }: ConsentPluginOptions): Plugin =>
  (config) => {
    const choices: Field = {
      name: 'choices',
      type: 'group',
      fields: consent.categories.map((category) => ({
        name: category,
        type: 'checkbox',
        defaultValue: false,
        ...(categoryLabels[category] ? { label: categoryLabels[category] } : {}),
      })),
    }

    const collection: CollectionConfig = {
      slug,
      admin: {
        defaultColumns: ['consentId', 'choices', 'policyVersion', 'createdAt'],
        useAsTitle: 'consentId',
        description:
          'Proof of each cookie decision. No personal data: the id matches the one in the visitor’s cookie.',
      },
      // A record never changes. Payload 4 would keep a second copy of each one by default.
      versions: false,
      ...overrides,
      access: {
        read: adminOnly,
        delete: adminOnly,
        ...access,
        create: () => false,
        update: () => false,
      },
      fields: [
        {
          name: 'consentId',
          type: 'text',
          required: true,
          unique: true,
          index: true,
          maxLength: MAX_LENGTH,
        },
        choices,
        { name: 'policyVersion', type: 'text', maxLength: MAX_LENGTH },
      ],
      endpoints: [
        {
          path: endpointPath,
          method: 'post',
          handler: async (req) => {
            if (rateLimit && (await rateLimit(req))) {
              return json({ error: 'Too many requests. Please try again shortly.' }, 429)
            }

            let body: Record<string, unknown>
            try {
              const parsed = await req.json?.()
              if (!parsed || typeof parsed !== 'object') throw new Error('not an object')
              body = parsed as Record<string, unknown>
            } catch {
              return json({ error: 'Invalid JSON body.' }, 400)
            }

            const consentId = bounded(body.consentId)
            if (!consentId) return json({ error: 'Missing consentId.' }, 400)

            const received =
              body.choices && typeof body.choices === 'object'
                ? (body.choices as Record<string, unknown>)
                : {}

            try {
              const log = await req.payload.create({
                collection: slug as CollectionSlug,
                data: {
                  consentId,
                  choices: Object.fromEntries(
                    consent.categories.map((category) => [category, received[category] === true]),
                  ),
                  policyVersion: bounded(body.policyVersion) ?? consent.policyVersion,
                },
                // Create is closed to the REST API on purpose; this endpoint is the only way in.
                overrideAccess: true,
                req,
              })
              return json({ id: log.id }, 201)
            } catch {
              // A repeated id or a value the schema refuses: the caller's problem, not a 500.
              return json({ error: 'Could not record this decision.' }, 400)
            }
          },
        },
      ],
    }

    return { ...config, collections: [...(config.collections ?? []), collection] }
  }
