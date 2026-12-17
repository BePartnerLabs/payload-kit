import { describe, expect, it } from 'vitest'
import { checkTabs, resolveTabs } from './tabs.js'

const texts = { sections: { nav: ['nav.a'], form: ['form.a'], faq: ['faq.a'] } }

describe('checkTabs', () => {
  it('passes when every section is in exactly one tab', () => {
    const tabs = [
      { id: 'general', label: 'General', sections: ['nav', 'faq'] },
      { id: 'forms', label: 'Forms', sections: ['form'] },
    ]
    expect(checkTabs(texts, tabs, { en: { nav: 'Nav', form: 'Forms', faq: 'FAQ' } })).toEqual({
      unlisted: [],
      duplicated: [],
      unknown: [],
      unlabeled: [],
    })
  })

  it('reports unlisted, duplicated, unknown and unlabeled sections', () => {
    const tabs = [
      { id: 'a', label: 'A', sections: ['nav', 'old'] },
      { id: 'b', label: 'B', sections: ['nav'] },
    ]
    expect(checkTabs(texts, tabs, { es: { nav: 'Navegación' } })).toEqual({
      unlisted: ['form', 'faq'],
      duplicated: ['nav'],
      unknown: ['old'],
      unlabeled: ['es:form', 'es:faq'],
    })
  })
})

describe('resolveTabs', () => {
  it('puts unlisted sections in the first tab and drops unknown or repeated ones', () => {
    const tabs = [
      { id: 'a', label: 'A', sections: ['nav', 'old'] },
      { id: 'b', label: 'B', sections: ['nav', 'form'] },
    ]
    expect(resolveTabs(texts, tabs).map((tab) => tab.sections)).toEqual([['nav', 'faq'], ['form']])
  })

  it('falls back to one tab with every section', () => {
    expect(resolveTabs(texts, [])).toEqual([
      { id: 'texts', label: 'Texts', sections: ['nav', 'form', 'faq'] },
    ])
  })
})
