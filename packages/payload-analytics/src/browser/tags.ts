import type { AnalyticsIds } from './ids.js'

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void
  loaded: boolean
  push: unknown
  queue: unknown[]
  version: string
}

/** The globals the snippets define. Not declared globally, so they don't clash with a site's. */
export type TagWindow = {
  dataLayer?: unknown[]
  gtag?: (...args: unknown[]) => void
  fbq?: Fbq
  _fbq?: Fbq
}

export const tagWindow = () => window as unknown as TagWindow & Record<string, unknown>

const addScript = (src: string) => {
  const script = document.createElement('script')
  script.async = true
  script.src = src
  document.head.append(script)
}

/**
 * Google's official snippet. GA4 counts client navigations by itself (enhanced
 * measurement). `config` goes to `gtag('config', id, config)`. Loads once.
 */
export function loadGoogleAnalytics(id: string, config?: Record<string, unknown>) {
  const w = tagWindow()
  // Loaded before and stopped by stopTags: accepting again turns it back on.
  w[`ga-disable-${id}`] = false
  if (w.gtag) return
  w.dataLayer ??= []
  w.gtag = function gtag() {
    // gtag.js only reads `arguments` objects, not arrays
    // biome-ignore lint/complexity/noArguments: see above
    w.dataLayer?.push(arguments)
  }
  w.gtag('js', new Date())
  w.gtag('config', id, ...(config ? [config] : []))
  addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`)
}

/**
 * Meta's official snippet with `autoConfig` off: without it the pixel sends every
 * button click and the page's metadata, and only the events you define should go.
 */
export function loadMetaPixel(id: string) {
  const w = tagWindow()
  if (w.fbq) {
    // Loaded before and stopped by stopTags: accepting again turns it back on.
    w.fbq('consent', 'grant')
    return
  }
  const fbq = ((...args: unknown[]) => {
    if (fbq.callMethod) fbq.callMethod(...args)
    else fbq.queue.push(args)
  }) as Fbq
  fbq.push = fbq
  fbq.loaded = true
  fbq.version = '2.0'
  fbq.queue = []
  w.fbq = fbq
  w._fbq ??= fbq
  fbq('set', 'autoConfig', false, id)
  fbq('init', id)
  fbq('track', 'PageView')
  addScript('https://connect.facebook.net/en_US/fbevents.js')
}

/**
 * When consent is revoked: tells the loaded tags to stop sending. A loaded script
 * can't be unloaded; the next full page load comes without it. True if one stopped.
 */
export function stopTags(
  { ga4 }: AnalyticsIds,
  stop: { analytics?: boolean; marketing?: boolean },
): boolean {
  const w = tagWindow()
  const analytics = Boolean(stop.analytics && ga4 && w.gtag)
  const marketing = Boolean(stop.marketing && w.fbq)
  if (analytics) w[`ga-disable-${ga4}`] = true
  if (marketing) w.fbq?.('consent', 'revoke')
  return analytics || marketing
}
