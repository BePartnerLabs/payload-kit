'use client'

import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react'
import type { Consent, ConsentState } from '../defineConsent.js'

export type ConsentContextValue<C extends string = string> = {
  categories: readonly C[]
  /** The current decision, or `null` while the visitor hasn't decided. */
  state: ConsentState<C> | null
  decided: boolean
  /** The banner is showing. */
  open: boolean
  /** The banner shows the per-category switches. */
  expanded: boolean
  /** Opened again from the preferences button (the banner can sit next to it). */
  reopened: boolean
  /** Switches being edited: the current decision, or all off. */
  draft: Record<C, boolean>
  setDraft: (category: C, value: boolean) => void
  acceptAll: () => void
  reject: () => void
  /** Stores the switches as they are. */
  save: () => void
  expand: () => void
  /** Opens the banner again with the switches showing. */
  reopen: () => void
}

const ConsentContext = createContext<ConsentContextValue | null>(null)

export type ConsentProviderProps<C extends string> = {
  /** The definition from `defineConsent`, the same one the plugin and the server read use. */
  consent: Consent<C>
  /** The decision read on the server (`getConsent`), so the banner doesn't flash on load. */
  initial: ConsentState<C> | null
  /** The plugin's record endpoint. Default `/api/consent-logs/record`; `false` to skip the log. */
  endpoint?: string | false
  /** After each decision, e.g. `() => router.refresh()` so the server loads or drops analytics. */
  onChange?: (state: ConsentState<C>) => void
  children: ReactNode
}

const allOff = <C extends string>(categories: readonly C[]) =>
  Object.fromEntries(categories.map((c) => [c, false])) as Record<C, boolean>

/**
 * Consent state and actions, without UI. Each decision writes the cookie (the
 * visitor's source of truth) and sends the log without waiting for it: the
 * banner never hangs on the network.
 */
export const ConsentProvider = <C extends string>({
  consent,
  initial,
  endpoint = '/api/consent-logs/record',
  onChange,
  children,
}: ConsentProviderProps<C>) => {
  const [state, setState] = useState(initial)
  const [open, setOpen] = useState(initial === null)
  const [expanded, setExpanded] = useState(false)
  const [reopened, setReopened] = useState(false)
  // Switches start off: an optional category is never pre-accepted.
  const [draft, setDraftState] = useState(initial?.choices ?? allOff(consent.categories))

  const persist = useCallback(
    (choices: Partial<Record<string, boolean>>) => {
      const next = consent.decide(choices)
      // biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is not in every browser yet
      document.cookie = consent.cookie(next, { secure: location.protocol === 'https:' })
      setState(next)
      setDraftState(next.choices)
      setOpen(false)
      setExpanded(false)
      if (endpoint) {
        fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ consentId: next.id, choices: next.choices }),
          keepalive: true,
        }).catch(() => {})
      }
      onChange?.(next)
    },
    [consent, endpoint, onChange],
  )

  const value = useMemo<ConsentContextValue<C>>(
    () => ({
      categories: consent.categories,
      state,
      decided: state !== null,
      open,
      expanded,
      reopened,
      draft,
      setDraft: (category, checked) => setDraftState((d) => ({ ...d, [category]: checked })),
      acceptAll: () => persist(Object.fromEntries(consent.categories.map((c) => [c, true]))),
      reject: () => persist({}),
      save: () => persist(draft),
      expand: () => setExpanded(true),
      reopen: () => {
        setDraftState(state?.choices ?? allOff(consent.categories))
        setExpanded(true)
        setReopened(true)
        setOpen(true)
      },
    }),
    [consent.categories, state, open, expanded, reopened, draft, persist],
  )

  return (
    <ConsentContext.Provider value={value as unknown as ConsentContextValue}>
      {children}
    </ConsentContext.Provider>
  )
}

/** The consent state and actions. Inside a `ConsentProvider`. */
export const useConsent = <C extends string = string>(): ConsentContextValue<C> => {
  const value = useContext(ConsentContext)
  if (!value) throw new Error('useConsent needs a ConsentProvider')
  return value as unknown as ConsentContextValue<C>
}
