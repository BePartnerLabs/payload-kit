import type { SeasonRow, Seasons } from '../defineSeasons.js'
import { SEASON_DATA_ID, SEASON_SCRIPT, seasonData } from '../script.js'

export type SeasonScriptProps = {
  seasons: Seasons
  /** The list, as the global returns it. */
  value: readonly SeasonRow[] | null | undefined
}

/**
 * Goes in the `<head>`: sets `data-season` on `<html>` before the page paints, with the
 * visitor's clock and the site's time zone. Without a season there is no attribute.
 */
export function SeasonScript({ seasons, value }: SeasonScriptProps) {
  return (
    <>
      <script
        id={SEASON_DATA_ID}
        type="application/json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: escaped in seasonData
        dangerouslySetInnerHTML={{ __html: seasonData(seasons, value) }}
      />
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a constant of the package */}
      <script dangerouslySetInnerHTML={{ __html: SEASON_SCRIPT }} />
    </>
  )
}
