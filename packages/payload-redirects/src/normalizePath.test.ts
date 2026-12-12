import { describe, expect, it } from 'vitest'
import { createPathNormalizer } from './normalizePath.js'

const { normalizePath, applyLocale } = createPathNormalizer({
  locales: ['en', 'es'],
  defaultLocale: 'en',
})

describe('normalizePath', () => {
  it.each([
    ['/old-page', '/old-page'],
    ['old-page', '/old-page'],
    ['/old-page/', '/old-page'],
    ['/Old-Page', '/old-page'],
    ['//blog//2020//post/', '/blog/2020/post'],
    ['/old-page?utm_source=x#top', '/old-page'],
    ['https://example.com/Old-Page/?a=1', '/old-page'],
    ['', '/'],
    ['/', '/'],
  ])('%s → %s', (input, path) => {
    expect(normalizePath(input).path).toBe(path)
  })

  it('splits off the locale prefix', () => {
    expect(normalizePath('/es/about')).toEqual({ path: '/about', locale: 'es' })
    expect(normalizePath('/ES')).toEqual({ path: '/', locale: 'es' })
  })

  it('does not treat a segment that only starts like a locale as one', () => {
    expect(normalizePath('/espresso')).toEqual({ path: '/espresso', locale: null })
  })

  it('works without locales', () => {
    const single = createPathNormalizer()
    expect(single.normalizePath('/es/about')).toEqual({ path: '/es/about', locale: null })
  })
})

describe('applyLocale', () => {
  it('prefixes relative targets with a non-default locale', () => {
    expect(applyLocale('/about', 'es')).toBe('/es/about')
    expect(applyLocale('/', 'es')).toBe('/es')
  })

  it('leaves default locale, absolute and already-prefixed targets alone', () => {
    expect(applyLocale('/about', 'en')).toBe('/about')
    expect(applyLocale('/about', null)).toBe('/about')
    expect(applyLocale('https://example.com/x', 'es')).toBe('https://example.com/x')
    expect(applyLocale('/es/about', 'es')).toBe('/es/about')
  })
})
