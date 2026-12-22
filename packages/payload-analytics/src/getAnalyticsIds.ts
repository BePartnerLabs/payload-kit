import type { GlobalSlug, Payload } from 'payload'
import { type AnalyticsIds, cleanIds } from './browser/ids.js'

/**
 * The ids for the page, read on the server (skips access: the global stays
 * closed to the API). Never throws: without settings the site works and isn't
 * measured. The layout calls it on every page, so cache it (README).
 */
export const getAnalyticsIds = async (
  payload: Payload,
  { global = 'analytics', group }: { global?: string; group?: string } = {},
): Promise<AnalyticsIds> => {
  try {
    const data = (await payload.findGlobal({
      slug: global as GlobalSlug,
      overrideAccess: true,
      depth: 0,
    })) as Record<string, unknown>
    const fields = (group ? data?.[group] : data) as Record<string, unknown> | undefined
    return cleanIds({ ga4: fields?.ga4MeasurementId, metaPixel: fields?.metaPixelId })
  } catch (error) {
    payload.logger.error(
      { err: error },
      `[analytics] could not read "${global}": nothing is measured`,
    )
    return {}
  }
}
