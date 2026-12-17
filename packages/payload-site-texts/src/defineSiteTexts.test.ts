import { describe, expect, it } from 'vitest'
import { defineSiteTexts } from './defineSiteTexts.js'
import { messageVariables } from './messages.js'

const en = {
  nav: { home: 'Home', results: '{count, plural, one {# result} other {# results}}' },
  form: { greeting: 'Hi {name}', submit: 'Send' },
  error: { title: 'Something went wrong' },
  meta: { metaTitle: 'Site' },
}
const es = {
  nav: { home: 'Inicio', results: '{count, plural, one {# resultado} other {# resultados}}' },
  form: { greeting: 'Hola {name}', submit: 'Enviar' },
  error: { title: 'Algo falló' },
  meta: { metaTitle: 'Sitio' },
}

const texts = defineSiteTexts({
  messages: { en, es },
  exclude: { sections: ['error'], keys: /\.metaTitle$/ },
})

describe('messageVariables', () => {
  it('reads top-level ICU variables only', () => {
    expect(messageVariables('{count, plural, one {# x} other {# {thing}s}}')).toEqual(['count'])
    expect(messageVariables('Hi {name}, {age}')).toEqual(['age', 'name'])
  })

  it('returns null when braces do not close', () => {
    expect(messageVariables('Hi {name')).toBeNull()
    expect(messageVariables('Hi name}')).toBeNull()
  })
})

describe('defineSiteTexts', () => {
  it('lists editable keys by section, without excluded sections or keys', () => {
    expect(texts.keys).toEqual(['nav.home', 'nav.results', 'form.greeting', 'form.submit'])
    expect(texts.sections).toEqual({
      nav: ['nav.home', 'nav.results'],
      form: ['form.greeting', 'form.submit'],
    })
    expect(texts.isEditable('error.title')).toBe(false)
    expect(texts.isEditable('meta.metaTitle')).toBe(false)
    expect(texts.isEditable('nav.missing')).toBe(false)
  })

  it('accepts a function to exclude keys', () => {
    const t = defineSiteTexts({
      messages: { en },
      exclude: { keys: (key) => key.startsWith('form.') },
    })
    expect(t.keys).toEqual(['nav.home', 'nav.results', 'error.title', 'meta.metaTitle'])
  })

  it('cleans: drops unknown, excluded, empty and non-string values, and trims', () => {
    expect(
      texts.clean({
        'nav.home': '  Start ',
        'nav.gone': 'x',
        'error.title': 'x',
        'form.submit': '   ',
        'form.greeting': 3,
      }),
    ).toEqual({ 'nav.home': 'Start' })
    expect(texts.clean(null)).toEqual({})
    expect(texts.clean(['x'])).toEqual({})
  })

  it('checks braces, variables against the same locale, and length', () => {
    expect(texts.problem('form.greeting', 'Hola {name}!', 'es')).toBeNull()
    expect(texts.problem('form.greeting', 'Hola {name', 'es')).toEqual({ type: 'braces' })
    expect(texts.problem('form.greeting', 'Hola {nombre}', 'es')).toEqual({
      type: 'variables',
      expected: ['name'],
    })
    expect(texts.problem('form.submit', 'x'.repeat(61), 'en')).toEqual({ type: 'length', max: 60 })
  })

  it('allows a custom max length, or none', () => {
    const t = defineSiteTexts({ messages: { en }, maxLength: () => false })
    expect(t.problem('form.submit', 'x'.repeat(500), 'en')).toBeNull()
  })

  it('resolves an unknown locale to the default one', () => {
    expect(texts.resolveLocale('es')).toBe('es')
    expect(texts.resolveLocale('fr')).toBe('en')
    expect(texts.resolveLocale(undefined)).toBe('en')
  })

  it('merges clean overrides without touching the base', () => {
    const merged = texts.merge(en, {
      'nav.home': 'Start',
      'error.title': 'x',
      'nav.home.deep': 'x',
    })
    expect(merged.nav.home).toBe('Start')
    expect(merged.error.title).toBe('Something went wrong')
    expect(en.nav.home).toBe('Home')
    expect(texts.merge(en, {})).toBe(en)
  })

  it('needs the default locale in messages', () => {
    expect(() => defineSiteTexts({ messages: { en }, defaultLocale: 'es' as 'en' })).toThrow()
  })
})
