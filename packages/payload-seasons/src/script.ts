import type { SeasonRow, Seasons } from './defineSeasons.js'
import { seasonWindows } from './getSeason.js'

export const SEASON_DATA_ID = 'payload-seasons'

/**
 * Same rule as `getSeason`, for the `<head>`. The text never changes with the data, so a
 * strict CSP can allow it by its hash; a test keeps both rules and the hash in step.
 */
export const SEASON_SCRIPT = `(function(){try{var d=JSON.parse(document.getElementById('${SEASON_DATA_ID}').textContent),p={};new Intl.DateTimeFormat('en-US',{timeZone:d.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).forEach(function(x){p[x.type]=x.value});var t=p.year+'-'+p.month+'-'+p.day,s=d.seasons.find(function(x){return x.from<=t&&t<=x.to});if(s)document.documentElement.setAttribute('data-season',s.key)}catch(e){}})()`

/** For the CSP: `script-src '<hash>'`. */
export const SEASON_SCRIPT_HASH = 'sha256-+i5P04iODxppMTuK58z55pgF2dWPs78HtZCrXp4i5Uo='

/** The data for the script, safe inside a `<script>`: nothing in it can close the tag. */
export const seasonData = (
  seasons: Seasons,
  rows: readonly SeasonRow[] | null | undefined,
): string =>
  JSON.stringify({
    timeZone: seasons.timeZone,
    seasons: seasonWindows(seasons, rows),
  }).replace(/</g, '\\u003c')
