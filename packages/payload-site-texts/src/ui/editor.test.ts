import { describe, expect, it } from 'vitest'
import { defineSiteTexts } from '../defineSiteTexts.js'
import { siteTextsFieldData } from '../fieldData.js'
import {
  changedCount,
  describeProblem,
  editingLocale,
  fieldProblem,
  pickLabel,
  setOverride,
  uiLabels,
  visibleSections,
} from './editor.js'

const texts = defineSiteTexts({
  messages: {
    en: {
      nav: { home: 'Home', next: 'Next page' },
      form: { greeting: 'Hi {name}' },
      error: { x: 'X' },
    },
    es: {
      nav: { home: 'Inicio', next: 'Siguiente' },
      form: { greeting: 'Hola {name}' },
      error: { x: 'X' },
    },
  },
  exclude: { sections: ['error'] },
})
const data = siteTextsFieldData(texts, {
  tabs: [
    { id: 'general', label: { en: 'General', es: 'General' }, sections: ['nav'] },
    { id: 'forms', label: 'Forms', sections: ['form'] },
  ],
  uiLabels: { es: { empty: 'Nada.' } },
})
const base = { tab: 'general', query: '', onlyChanged: false, overrides: {}, locale: 'en' }

describe('siteTextsFieldData', () => {
  it('carries only editable keys, with their limits, per locale', () => {
    expect(data.defaults.es).toEqual({
      'nav.home': 'Inicio',
      'nav.next': 'Siguiente',
      'form.greeting': 'Hola {name}',
    })
    expect(data.limits.en?.['nav.home']).toBe(60)
    expect(JSON.parse(JSON.stringify(data))).toEqual(data)
  })
})

describe('editor', () => {
  it('shows the selected tab, and searches across tabs', () => {
    expect(visibleSections(data, base)).toEqual([
      { section: 'nav', keys: ['nav.home', 'nav.next'] },
    ])
    expect(visibleSections(data, { ...base, query: 'hi' })).toEqual([
      { section: 'form', keys: ['form.greeting'] },
    ])
    expect(visibleSections(data, { ...base, locale: 'es', query: 'siguiente' })).toEqual([
      { section: 'nav', keys: ['nav.next'] },
    ])
  })

  it('filters only changed keys across tabs and counts them', () => {
    const overrides = { 'form.greeting': 'Hello {name}' }
    expect(visibleSections(data, { ...base, onlyChanged: true, overrides })).toEqual([
      { section: 'form', keys: ['form.greeting'] },
    ])
    expect(changedCount(data, ['nav', 'form'], overrides)).toBe(1)
  })

  it('sets and clears an override', () => {
    expect(setOverride({ a: 'x' }, 'b', 'y')).toEqual({ a: 'x', b: 'y' })
    expect(setOverride({ a: 'x' }, 'a', '')).toEqual({})
  })

  it('checks against the edited locale and describes problems in the admin language', () => {
    const problem = fieldProblem(data, 'es', 'form.greeting', 'Hola {nombre}')
    expect(problem).toEqual({ type: 'variables', expected: ['name'] })
    expect(fieldProblem(data, 'es', 'form.greeting', '')).toBeNull()
    expect(describeProblem({ type: 'length', max: 60 }, uiLabels(data, 'en'))).toBe(
      '60 characters maximum.',
    )
    expect(uiLabels(data, 'es').empty).toBe('Nada.')
    expect(uiLabels(data, 'es').search).toBe('Search by text or key…')
  })

  it('picks labels and locales with fallbacks', () => {
    expect(pickLabel({ en: 'Forms', es: 'Formularios' }, 'es')).toBe('Formularios')
    expect(pickLabel({ en: 'Forms' }, 'fr')).toBe('Forms')
    expect(pickLabel('Forms', 'es')).toBe('Forms')
    expect(editingLocale(data, 'es')).toBe('es')
    expect(editingLocale(data, 'fr')).toBe('en')
  })
})
