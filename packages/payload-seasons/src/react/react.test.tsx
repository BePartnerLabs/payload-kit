// @vitest-environment happy-dom
import { createHash } from 'node:crypto'
import { act } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  defineSeasons,
  getSeason,
  SEASON_SCRIPT,
  SEASON_SCRIPT_HASH,
  type SeasonRow,
} from '../index.js'
import { SeasonScript, useSeason } from './index.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const seasons = defineSeasons({
  keys: { valentines: "Valentine's Day", winter: 'Winter' },
  timeZone: 'America/Santiago',
})
const rows: SeasonRow[] = [
  { key: 'winter', from: '2027-02-05', to: '2027-02-06', active: false },
  { key: 'valentines', from: '2027-02-01', to: '2027-02-14' },
  { key: 'winter', from: '2027-02-10', to: '2027-04-04' },
]
const html = document.documentElement

function Bar() {
  return <p>{useSeason<'valentines'>() ?? 'none'}</p>
}

/** What the browser does with the server's HTML: read the data, run the script. */
const load = (value: SeasonRow[] | null, date: string) => {
  vi.useFakeTimers({ now: new Date(date) })
  document.body.innerHTML = renderToString(<SeasonScript seasons={seasons} value={value} />)
  html.removeAttribute('data-season')
  new Function(SEASON_SCRIPT)()
  return html.getAttribute('data-season')
}

afterEach(() => {
  vi.useRealTimers()
  document.body.replaceChildren()
  html.removeAttribute('data-season')
})

describe('SeasonScript', () => {
  it('decides the same as getSeason, hour by hour', () => {
    const end = Date.parse('2027-04-06T00:00:00Z')
    const found = new Set<string | null>()
    for (let time = Date.parse('2027-01-31T00:00:00Z'); time < end; time += 3_600_000) {
      const date = new Date(time).toISOString()
      const season = load(rows, date)
      expect(season, date).toBe(getSeason(seasons, rows, new Date(time))?.key ?? null)
      found.add(season)
    }
    expect(found).toEqual(new Set([null, 'valentines', 'winter']))
  })

  it('leaves the page without attribute when there is no list', () => {
    expect(load(null, '2027-02-12T15:00:00Z')).toBeNull()
    expect(load([], '2027-02-12T15:00:00Z')).toBeNull()
  })

  it('never throws, not even without its data', () => {
    expect(() => new Function(SEASON_SCRIPT)()).not.toThrow()
  })

  it('nothing from the admin gets into the page but keys and days', () => {
    const attack = '</script><script>alert(1)</script>'
    const markup = renderToString(
      <SeasonScript
        seasons={seasons}
        value={[
          { key: attack, from: '2027-02-01', to: '2027-02-14' },
          {
            key: 'winter',
            from: `2027-02-01${attack}`,
            to: '2027-02-14',
            text: attack,
          } as SeasonRow,
        ]}
      />,
    )
    expect(markup).not.toContain('alert')
    expect(markup.match(/<\/script>/g)).toHaveLength(2)
  })

  it('has the hash a strict CSP needs', () => {
    const hash = createHash('sha256').update(SEASON_SCRIPT).digest('base64')
    expect(SEASON_SCRIPT_HASH).toBe(`sha256-${hash}`)
  })
})

describe('useSeason', () => {
  it('is null in the HTML and gives the season after hydrating, without a mismatch', async () => {
    const container = document.createElement('div')
    container.innerHTML = renderToString(<Bar />)
    expect(container.textContent).toBe('none')
    html.setAttribute('data-season', 'valentines')
    const onRecoverableError = vi.fn()
    const root = await act(async () => hydrateRoot(container, <Bar />, { onRecoverableError }))
    expect(container.textContent).toBe('valentines')
    expect(onRecoverableError).not.toHaveBeenCalled()
    act(() => root.unmount())
  })
})
