import type { Config, Plugin } from 'payload'

export type ReadCap = {
  /** Highest `depth` an anonymous REST/GraphQL read gets. Default 2. */
  maxDepth?: number
  /** Highest `limit`; `0` and `pagination=false` ("everything") become this. Default 100. */
  maxLimit?: number
}

type ReadArgs = {
  depth?: number
  limit?: number
  pagination?: boolean
}

type RequestLike = { user?: unknown; payloadAPI?: string } | undefined

const DEFAULT_MAX_DEPTH = 2
const DEFAULT_MAX_LIMIT = 100

/** The same arguments with `depth` and `limit` inside the cap. Pure. */
export const capReadArgs = <T extends ReadArgs>(args: T, cap: ReadCap = {}): T => {
  const maxDepth = cap.maxDepth ?? DEFAULT_MAX_DEPTH
  const maxLimit = cap.maxLimit ?? DEFAULT_MAX_LIMIT
  const capped = { ...args }

  if (typeof capped.depth === 'number' && capped.depth > maxDepth) capped.depth = maxDepth

  const unbounded =
    capped.limit === 0 || (capped.limit === undefined && capped.pagination === false)
  if (unbounded || (typeof capped.limit === 'number' && capped.limit > maxLimit)) {
    capped.limit = maxLimit
  }

  return capped
}

/** No session, and not the Local API (which is how the site itself reads). */
export const isAnonymousRemote = (req: RequestLike): boolean =>
  Boolean(req) && !req?.user && req?.payloadAPI !== 'local'

/**
 * Whether the read comes from server code, even with a visitor's `req`: the Local API always sets
 * `overrideAccess`, REST and GraphQL never do. Payload fills relations this way, with a single
 * `pagination: false` query per collection: capping it would drop related documents silently.
 */
const isServerRead = (args: { overrideAccess?: boolean } | undefined): boolean =>
  args?.overrideAccess !== undefined

export type AnonymousReadCapOptions = ReadCap & {
  /** Collection slugs to cap. Default: all. */
  collections?: string[]
  /** Global slugs to cap. Default: all. */
  globals?: string[]
}

/**
 * Caps `depth` and `limit` on reads made through the public API without a
 * session. Anonymous reads of content are fine (it is what the site shows),
 * but `?depth=10&limit=0` is cheap to send and expensive to answer, and anyone
 * can repeat it.
 *
 * A `beforeOperation` hook rather than `config.maxDepth`: that would also cap
 * the site's own Local API reads, which stay whole even while answering an
 * anonymous request. Logged-in users (the admin) are not capped.
 * It lowers the cost of the worst request, not the number of requests: rate
 * limiting belongs in the platform firewall.
 */
export const anonymousReadCap =
  (options: AnonymousReadCapOptions = {}): Plugin =>
  (config: Config): Config => {
    const { collections, globals, ...cap } = options
    // biome-ignore lint/suspicious/noExplicitAny: one hook for every collection and global; only depth, limit and pagination are read
    const hook = ({ args, operation, req }: any) =>
      operation === 'read' && isAnonymousRemote(req ?? args?.req) && !isServerRead(args)
        ? capReadArgs(args, cap)
        : args

    const applies = (list: string[] | undefined, slug: string) => !list || list.includes(slug)

    return {
      ...config,
      collections: (config.collections ?? []).map((collection) =>
        applies(collections, collection.slug)
          ? {
              ...collection,
              hooks: {
                ...collection.hooks,
                beforeOperation: [...(collection.hooks?.beforeOperation ?? []), hook],
              },
            }
          : collection,
      ),
      globals: (config.globals ?? []).map((global) =>
        applies(globals, global.slug)
          ? {
              ...global,
              hooks: {
                ...global.hooks,
                beforeOperation: [...(global.hooks?.beforeOperation ?? []), hook],
              },
            }
          : global,
      ),
    }
  }
