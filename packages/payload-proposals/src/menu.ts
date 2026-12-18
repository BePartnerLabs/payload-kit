import type { Proposals } from './defineProposals.js'

/** One proposal in the admin menu. Serializable: it goes from the server to the client. */
export type ProposalsMenuItem = {
  id: string
  /** Name in the menu's language. */
  name: string
  /** Turns it on: its example page with `?proposal=<id>`. */
  href: string
}

/** Everything the menu needs, computed on the server (the cookie is `httpOnly`). */
export type ProposalsMenuData = {
  items: ProposalsMenuItem[]
  /** Id of the proposal that is on, or `null`. */
  current: string | null
  /** Turns it off and stays on the same page (a relative `?proposal=off`). */
  offHref: string
}

export type ProposalsMenuOptions = {
  /** Value of the proposal cookie. */
  cookie?: string | null
  /** Language of the names (`name` per language). Default: the first one listed. */
  locale?: string
  /**
   * A canonical route → the URL to open, for sites whose URLs change per
   * locale (`/products/x` → `/es/productos/x`). Default: the route as is.
   */
  localizePath?: (route: string, locale: string | undefined) => string
}

const pick = (name: string | Record<string, string>, locale: string | undefined) =>
  typeof name === 'string' ? name : ((locale && name[locale]) ?? Object.values(name)[0] ?? '')

/** The admin menu's data. Render it only for a verified session (see `/next`). */
export const proposalsMenu = (
  proposals: Proposals,
  { cookie, locale, localizePath = (route) => route }: ProposalsMenuOptions = {},
): ProposalsMenuData => {
  const query = (value: string) => `?${new URLSearchParams({ [proposals.param]: value })}`
  return {
    items: proposals.proposals.map(({ id, name, example }) => ({
      id,
      name: pick(name, locale),
      href: `${localizePath(example, locale)}${query(id)}`,
    })),
    current: proposals.find(cookie)?.id ?? null,
    offHref: query(proposals.off),
  }
}
