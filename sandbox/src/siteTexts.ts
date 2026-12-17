import { defineSiteTexts } from '@be-partner-labs/payload-site-texts'

// Stand-in for a site's messages files (e.g. messages/en.json).
export const messages = {
  en: {
    nav: { home: 'Home', results: '{count, plural, one {# result} other {# results}}' },
    form: { greeting: 'Hi {name}', submit: 'Send' },
    error: { title: 'Something went wrong' },
  },
}

export const siteTexts = defineSiteTexts({ messages, exclude: { sections: ['error'] } })

export const siteTextsTabs = [
  { id: 'general', label: 'General', sections: ['nav'] },
  { id: 'forms', label: 'Forms', sections: ['form'] },
]
