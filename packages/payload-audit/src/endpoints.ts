/**
 * Endpoints Payload adds by itself (3.x and 4.x), by scope. Anything else on a collection,
 * global or the config is custom: Payload does not authenticate custom endpoints,
 * so each one has to be reviewed by a person.
 */
const COLLECTION = [
  'get /count',
  'post /',
  'delete /',
  'delete /:id',
  'post /access/:id?',
  'get /versions',
  'post /:id/duplicate',
  'get /',
  'get /:id',
  'get /versions/:id',
  'post /versions/:id',
  'patch /',
  'patch /:id',
]
const AUTH = [
  'post /forgot-password',
  'get /init',
  'post /login',
  'post /logout',
  'get /me',
  'post /refresh-token',
  'post /first-register',
  'post /reset-password',
  'post /unlock',
  'post /verify/:id',
  'post /:id/api-key/reveal',
]
const UPLOAD = ['get /paste-url/:id?', 'get /file/:filename']
const GLOBAL = [
  'post /access',
  'get /',
  'get /versions/:id',
  'get /versions',
  'post /versions/:id',
  'post /',
]
const PREFERENCES = ['get /:key', 'delete /:key', 'post /:key']
const ROOT = ['get /access']

/** Added by Payload 4. In a site on 3 the same path is the site's own, so it is still reported. */
const V4 = {
  collection: ['post /validate', 'post /:id/validate', 'post /:id/rename'],
  global: ['post /validate'],
  root: [
    'post /upload-instructions',
    'put /upload-instructions/:uploadId',
    'delete /upload-instructions/:uploadId',
  ],
}

type EndpointLike = { method?: string; path?: string }
type Owner = {
  slug: string
  access?: unknown
  auth?: unknown
  upload?: unknown
  endpoints?: unknown
}

const signature = (e: EndpointLike) => `${(e.method ?? '').toLowerCase()} ${e.path ?? ''}`
const key = (scope: string, e: EndpointLike) =>
  `${scope}:${(e.method ?? '').toUpperCase()} ${e.path ?? ''}`

const custom = (endpoints: unknown, defaults: Set<string>, scope: string): string[] =>
  Array.isArray(endpoints)
    ? (endpoints as EndpointLike[])
        .filter((e) => !defaults.has(signature(e)))
        .map((e) => key(scope, e))
    : []

/** Payload 4 gives every collection a `validate` access; 3 has no such operation. */
export const isV4 = (collections: Owner[] = []) =>
  collections.some((c) => typeof (c.access as { validate?: unknown })?.validate === 'function')

/** Keys (`<scope>:<METHOD> <path>`) of every custom endpoint in a sanitized config. */
export const customEndpoints = (config: {
  collections?: Owner[]
  globals?: Owner[]
  endpoints?: unknown
}): string[] => {
  const v4 = isV4(config.collections)
  return [
    ...custom(config.endpoints, new Set([...ROOT, ...(v4 ? V4.root : [])]), 'root'),
    ...(config.collections ?? []).flatMap((c) =>
      custom(
        c.endpoints,
        new Set([
          ...COLLECTION,
          ...(v4 ? V4.collection : []),
          ...(c.auth ? AUTH : []),
          ...(c.upload ? UPLOAD : []),
          ...(c.slug === 'payload-preferences' ? PREFERENCES : []),
        ]),
        c.slug,
      ),
    ),
    ...(config.globals ?? []).flatMap((g) =>
      custom(g.endpoints, new Set([...GLOBAL, ...(v4 ? V4.global : [])]), g.slug),
    ),
  ]
}
