import type { Metadata } from 'next'
import { notFound } from 'next/navigation.js'
import type { Payload } from 'payload'

/**
 * Metadata of a variant page: the published page's metadata (canonical
 * included, so it keeps pointing to the real page) plus `noindex`.
 */
export const proposalMetadata = (published: Metadata): Metadata => ({
  ...published,
  robots: { index: false, follow: false },
})

/**
 * Whether the request has a **valid** admin session, checked by Payload. The
 * proxy only sees that the cookie exists; the variant page calls this.
 */
export const verifyProposalSession = async (
  payload: Payload,
  headers: Headers,
): Promise<boolean> => {
  try {
    const { user } = await payload.auth({ headers })
    return Boolean(user)
  } catch {
    return false
  }
}

/**
 * At the top of a variant page: a 404 without a valid session.
 *
 * @example await requireProposalSession(await getPayload({ config }), await headers())
 */
export const requireProposalSession = async (payload: Payload, headers: Headers) => {
  if (!(await verifyProposalSession(payload, headers))) notFound()
}
