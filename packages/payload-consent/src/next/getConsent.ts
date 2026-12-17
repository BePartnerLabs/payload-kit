import { cookies } from 'next/headers.js'
import type { Consent, ConsentState } from '../defineConsent.js'

/**
 * The visitor's decision, read on the server from the request cookie, e.g. in
 * the layout to load analytics only with consent. `null` until they decide
 * (or after the policy version changes).
 *
 * @example
 * const state = await getConsent(consent)
 * const loadAnalytics = hasConsent(state, 'analytics')
 */
export const getConsent = async <C extends string>(
  consent: Consent<C>,
): Promise<ConsentState<C> | null> => {
  const store = await cookies()
  return consent.parse(store.get(consent.cookieName)?.value)
}
