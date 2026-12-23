import { type AuditOptions, auditConfig, formatFindings } from '@be-partner-labs/payload-audit'
import config from '@payload-config'
import { describe, expect, it } from 'vitest'

// What the sandbox exposes on purpose, the way a site declares it in its CI test.
const declared: AuditOptions = {
  public: {
    pages: { read: 'open' },
    redirects: { read: 'open' },
  },
  reviewedEndpoints: {
    'form-submissions:POST /submit':
      'payload-forms: public on purpose; rate limit, anti-bot, validation against the form',
    'submissions:GET /:id/file-url':
      'createSignedUrlEndpoint: 401 without a user, read access checked',
    'root:POST /plugin-seo/generate-title': 'plugin-seo authorizeGenerate: needs a user',
    'root:POST /plugin-seo/generate-description': 'plugin-seo authorizeGenerate: needs a user',
    'root:POST /plugin-seo/generate-url': 'plugin-seo authorizeGenerate: needs a user',
    'root:POST /plugin-seo/generate-image': 'plugin-seo authorizeGenerate: needs a user',
    'consent-logs:POST /record':
      'payload-consent: public on purpose, bounded fields, answers only the id, rate limited',
  },
  // Sandbox only: no serverURL, and GraphQL left on.
  allow: { graphQL: true, emptyCsrf: true },
}

describe('payload-audit against the sandbox config', () => {
  it('finds nothing when everything public is declared', async () => {
    const findings = await auditConfig(config, declared)
    expect(findings, formatFindings(findings)).toEqual([])
  })

  it('catches an undeclared public collection and an unreviewed endpoint', async () => {
    const { 'submissions:GET /:id/file-url': _, ...reviewed } = declared.reviewedEndpoints ?? {}
    const findings = await auditConfig(config, {
      ...declared,
      public: { redirects: { read: 'open' } },
      reviewedEndpoints: reviewed,
    })
    expect(findings.map((f) => `${f.code} ${f.target}`)).toEqual([
      'public-access pages.read',
      'endpoint-unreviewed submissions:GET /:id/file-url',
    ])
  })

  it('reports the global settings a real site has to decide on', async () => {
    const findings = await auditConfig(config, { ...declared, allow: {} })
    expect(findings.map((f) => f.code)).toEqual(['graphql-enabled', 'csrf-empty'])
  })
})
