import type { Payload } from 'payload'
import type { Proposals } from '../defineProposals.js'
import { type ProposalsMenuData, type ProposalsMenuOptions, proposalsMenu } from '../menu.js'
import { verifyProposalSession } from './page.js'

const readCookie = (headers: Headers, name: string) => {
  for (const part of headers.get('cookie')?.split(';') ?? []) {
    const [key, ...value] = part.trim().split('=')
    if (key === name) return decodeURIComponent(value.join('='))
  }
  return null
}

/**
 * The admin menu's data for this request, or `null` without a valid admin
 * session: the public never gets the list of proposals.
 *
 * @example const menu = await getProposalsMenu(proposals, await getPayload({ config }), await headers(), { locale })
 */
export const getProposalsMenu = async (
  proposals: Proposals,
  payload: Payload,
  headers: Headers,
  options: Omit<ProposalsMenuOptions, 'cookie'> = {},
): Promise<ProposalsMenuData | null> => {
  if (!(await verifyProposalSession(payload, headers))) return null
  return proposalsMenu(proposals, { ...options, cookie: readCookie(headers, proposals.cookieName) })
}
