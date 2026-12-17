// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type ConsentState, defineConsent } from '../defineConsent.js'
import { ConsentProvider } from '../react/ConsentProvider.js'
import { ConsentBanner } from './ConsentBanner.js'
import { ConsentPreferencesButton } from './ConsentPreferencesButton.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const consent = defineConsent({ categories: ['analytics', 'marketing'], cookieName: 'c' })
const labels = {
  title: 'Cookies',
  description: 'We use cookies.',
  acceptAll: 'Accept all',
  reject: 'Reject',
  preferences: 'Preferences',
  save: 'Save',
  necessary: 'Necessary',
  policy: 'Cookie policy',
}
const categories = { analytics: { label: 'Analytics', description: 'Usage stats' } }

let root: Root
let container: HTMLElement
const fetchMock = vi.fn(async () => new Response('{}'))
const onChange = vi.fn()

const render = (
  initial: ConsentState<'analytics' | 'marketing'> | null,
  endpoint?: string | false,
) =>
  act(() => {
    root.render(
      <ConsentProvider consent={consent} initial={initial} onChange={onChange} endpoint={endpoint}>
        <ConsentBanner labels={labels} categories={categories} policyHref="/cookies" />
        <ConsentPreferencesButton label="Cookie preferences" />
      </ConsentProvider>,
    )
  })
const button = (name: string) =>
  [...container.querySelectorAll('button')].find(
    (b) => b.textContent === name || b.getAttribute('aria-label') === name,
  ) as HTMLButtonElement | undefined
const click = (name: string) => act(() => button(name)?.click())
const switches = () => [...container.querySelectorAll<HTMLInputElement>('input[role="switch"]')]
const cookie = () =>
  consent.parse(
    document.cookie
      .split('; ')
      .find((c) => c.startsWith('c='))
      ?.slice(2),
  )

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockClear()
  onChange.mockReset()
  // biome-ignore lint/suspicious/noDocumentCookie: test cleanup
  document.cookie = 'c=; max-age=0; path=/'
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.unstubAllGlobals()
})

describe('consent banner', () => {
  it('shows before a decision, with reject next to accept and the policy link', async () => {
    await render(null)
    expect(container.querySelector('section')?.getAttribute('aria-label')).toBe('Cookies')
    expect(button('Reject')).toBeDefined()
    expect(button('Accept all')).toBeDefined()
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/cookies')
    expect(button('Cookie preferences')).toBeUndefined()
  })

  it('accept all writes the cookie, sends the log and hands over to the preferences button', async () => {
    await render(null)
    await click('Accept all')

    const state = cookie()
    expect(state?.choices).toEqual({ analytics: true, marketing: true })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/consent-logs/record',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ consentId: state?.id, choices: state?.choices }),
      }),
    )
    expect(onChange).toHaveBeenCalledWith(state)
    expect(container.querySelector('section')).toBeNull()
    expect(button('Cookie preferences')).toBeDefined()
  })

  it('reject stores everything off', async () => {
    await render(null)
    await click('Reject')
    expect(cookie()?.choices).toEqual({ analytics: false, marketing: false })
  })

  it('preferences start off and save only what was turned on', async () => {
    await render(null)
    await click('Preferences')
    const [necessary, analytics, marketing] = switches()
    expect(necessary?.disabled && necessary.checked).toBe(true)
    expect(analytics?.checked).toBe(false)
    expect(marketing?.checked).toBe(false)
    expect(container.textContent).toContain('Usage stats')

    await act(() => analytics?.click())
    await click('Save')
    expect(cookie()?.choices).toEqual({ analytics: true, marketing: false })
  })

  it('reopens with the current choices, next to the button', async () => {
    await render(consent.decide({ analytics: true }), false)
    expect(container.querySelector('section')).toBeNull()
    await click('Cookie preferences')
    expect(container.querySelector('section')?.dataset.anchor).toBe('start')
    expect(switches().map((s) => s.checked)).toEqual([true, true, false])
  })

  it('skips the log when the endpoint is off', async () => {
    await render(null, false)
    await click('Reject')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(onChange).toHaveBeenCalled()
  })
})
