// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineSiteTexts } from '../defineSiteTexts.js'
import { siteTextsFieldData } from '../fieldData.js'

const state = {
  value: null as Record<string, string> | null,
  locale: { code: 'en', label: 'English' },
  language: 'en',
  setValue: vi.fn(),
}

vi.mock('@payloadcms/ui', () => ({
  useField: () => ({ value: state.value, setValue: state.setValue }),
  useLocale: () => state.locale,
  useTranslation: () => ({ i18n: { language: state.language } }),
}))

const { SiteTextsField } = await import('./SiteTextsField.js')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const texts = defineSiteTexts({
  messages: {
    en: { nav: { home: 'Home' }, form: { greeting: 'Hi {name}' }, error: { x: 'X' } },
    es: { nav: { home: 'Inicio' }, form: { greeting: 'Hola {name}' }, error: { x: 'X' } },
  },
  exclude: { sections: ['error'] },
})
const siteTexts = siteTextsFieldData(texts, {
  tabs: [
    { id: 'general', label: { en: 'General', es: 'General' }, sections: ['nav'] },
    { id: 'forms', label: { en: 'Forms', es: 'Formularios' }, sections: ['form'] },
  ],
  sectionLabels: { es: { form: 'Formularios' } },
  uiLabels: { es: { editing: 'Editando' } },
})

let root: Root
let container: HTMLElement

const render = () =>
  act(() => {
    // biome-ignore lint/suspicious/noExplicitAny: the field only reads path from the Payload props
    root.render(<SiteTextsField {...({ path: 'overrides' } as any)} siteTexts={siteTexts} />)
  })
const input = (key: string) =>
  container.querySelector<HTMLInputElement>(`#site-text-${key.replace(/\W/g, '-')}`)
const type = (element: HTMLInputElement, value: string) =>
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(element, value)
    element.dispatchEvent(new Event('input', { bubbles: true }))
  })
const clickTab = (name: string) =>
  act(() => {
    const tab = [...container.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((el) =>
      el.textContent?.includes(name),
    )
    tab?.click()
  })

beforeEach(() => {
  state.value = null
  state.locale = { code: 'en', label: 'English' }
  state.language = 'en'
  state.setValue.mockReset()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('SiteTextsField', () => {
  it("shows the file's text of the edited locale as placeholder, with an empty input", async () => {
    state.locale = { code: 'es', label: 'Español' }
    await render()
    expect(input('nav.home')?.placeholder).toBe('Inicio')
    expect(input('nav.home')?.value).toBe('')
    expect(container.textContent).toContain('Español')
  })

  it('does not offer excluded texts', async () => {
    await render()
    expect(input('error.x')).toBeNull()
  })

  it('stores only the typed key, next to what was there', async () => {
    state.value = { 'form.greeting': 'Hello {name}' }
    await render()
    await type(input('nav.home') as HTMLInputElement, 'Start')
    expect(state.setValue).toHaveBeenCalledWith({
      'form.greeting': 'Hello {name}',
      'nav.home': 'Start',
    })
  })

  it('emptying an input removes the key', async () => {
    state.value = { 'nav.home': 'Start' }
    await render()
    await type(input('nav.home') as HTMLInputElement, '')
    expect(state.setValue).toHaveBeenCalledWith({})
  })

  it('warns next to the input when a variable is missing', async () => {
    state.value = { 'form.greeting': 'Hello {nombre}' }
    await render()
    await clickTab('Forms')
    const field = input('form.greeting') as HTMLInputElement
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(container.querySelector(`#${field.id}-error`)?.textContent).toBe(
      'It must keep exactly these variables: {name}',
    )
  })

  it('uses the admin language for tabs, sections and its own words', async () => {
    state.language = 'es'
    await render()
    await clickTab('Formularios')
    expect(container.querySelector('.site-texts__title')?.textContent).toContain('Formularios')
    expect(container.textContent).toContain('Editando')
  })
})
