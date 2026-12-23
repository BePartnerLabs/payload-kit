'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

interface TurnstileApi {
  render: (
    element: HTMLElement,
    options: {
      sitekey: string
      callback: (token: string) => void
      'expired-callback'?: () => void
      'error-callback'?: () => void
    },
  ) => string
  reset: (widgetId: string) => void
  remove: (widgetId: string) => void
}

export const TURNSTILE_SCRIPT =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

let loading: Promise<TurnstileApi | undefined> | undefined

const api = () => (window as unknown as { turnstile?: TurnstileApi }).turnstile

/** The Cloudflare script, once per page. */
function loadTurnstile(): Promise<TurnstileApi | undefined> {
  if (api()) return Promise.resolve(api())
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = TURNSTILE_SCRIPT
    script.async = true
    script.onload = () => resolve(api())
    script.onerror = () => {
      loading = undefined
      reject(new Error('Turnstile script failed to load'))
    }
    document.head.appendChild(script)
  })
  return loading
}

export interface UseTurnstileOptions {
  /**
   * Render the widget only once the form is being used. A page with several
   * forms (modals, drawers) would otherwise load one challenge per form.
   * Default: true.
   */
  active?: boolean
}

/**
 * A Cloudflare Turnstile widget: `<div ref={ref} />` where it goes, and pass
 * the result to `useFormSubmission({ turnstile })`. Without a site key it does
 * nothing and the form sends no token (Turnstile is off). If the script can't
 * load, the form can still be sent: the server decides.
 */
export function useTurnstile(siteKey: string | undefined, options: UseTurnstileOptions = {}) {
  const active = options.active ?? true
  const ref = useRef<HTMLDivElement | null>(null)
  const widget = useRef<string | undefined>(undefined)
  const [token, setToken] = useState<string | undefined>()

  useEffect(() => {
    if (!siteKey || !active || !ref.current || widget.current) return
    let cancelled = false
    loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !turnstile || !ref.current) return
        widget.current = turnstile.render(ref.current, {
          sitekey: siteKey,
          callback: setToken,
          'expired-callback': () => setToken(undefined),
          'error-callback': () => setToken(undefined),
        })
      })
      .catch((error) => console.error('[payload-forms]', error))
    return () => {
      cancelled = true
      if (widget.current) api()?.remove(widget.current)
      widget.current = undefined
    }
  }, [siteKey, active])

  const reset = useCallback(() => {
    if (widget.current) api()?.reset(widget.current)
    setToken(undefined)
  }, [])

  return { ref, token, reset, enabled: Boolean(siteKey) }
}
