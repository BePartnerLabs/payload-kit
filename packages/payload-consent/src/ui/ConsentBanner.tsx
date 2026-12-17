'use client'

import type { ReactNode } from 'react'
import { useConsent } from '../react/ConsentProvider.js'
import './consent.css'

export type ConsentBannerLabels = {
  /** Accessible name of the banner. */
  title: string
  description: string
  acceptAll: string
  reject: string
  preferences: string
  save: string
  /** The always-on row. */
  necessary: string
  necessaryDescription?: string
  /** Text of the policy link. Needed with `policyHref`. */
  policy?: string
}

export type ConsentBannerProps = {
  /** Every text, from the site (site texts, next-intl…). The banner ships none. */
  labels: ConsentBannerLabels
  /** Label and description of each category. */
  categories: Record<string, { label: string; description?: string }>
  /** Link to the cookie policy, already localized by the site. */
  policyHref?: string
  /** Renders the policy link, e.g. with next/link. Default: a plain `<a>`. */
  renderLink?: (props: { href: string; className: string; children: ReactNode }) => ReactNode
  className?: string
}

/**
 * The consent banner: reject, preferences and accept, with reject as easy to
 * reach as accept. Preferences show one switch per category, all off until
 * the visitor turns one on. Renders nothing once the visitor decided.
 */
export const ConsentBanner = ({
  labels,
  categories,
  policyHref,
  renderLink = ({ href, className, children }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  className,
}: ConsentBannerProps) => {
  const consent = useConsent()
  if (!consent.open) return null

  return (
    <section
      className={['consent-banner', className].filter(Boolean).join(' ')}
      data-anchor={consent.reopened ? 'start' : 'end'}
      aria-label={labels.title}
    >
      <p className="consent-banner__text">
        {labels.description}
        {policyHref && labels.policy && (
          <>
            {' '}
            {renderLink({
              href: policyHref,
              className: 'consent-banner__link',
              children: labels.policy,
            })}
          </>
        )}
      </p>

      {consent.expanded ? (
        <div className="consent-banner__preferences">
          <label className="consent-banner__switch">
            <input type="checkbox" role="switch" aria-checked checked disabled readOnly />
            <span className="consent-banner__switch-text">
              <span className="consent-banner__switch-label">{labels.necessary}</span>
              {labels.necessaryDescription && (
                <span className="consent-banner__switch-description">
                  {labels.necessaryDescription}
                </span>
              )}
            </span>
          </label>
          {consent.categories.map((category) => (
            <label key={category} className="consent-banner__switch">
              <input
                type="checkbox"
                role="switch"
                aria-checked={consent.draft[category] === true}
                checked={consent.draft[category] === true}
                onChange={(event) => consent.setDraft(category, event.target.checked)}
              />
              <span className="consent-banner__switch-text">
                <span className="consent-banner__switch-label">
                  {categories[category]?.label ?? category}
                </span>
                {categories[category]?.description && (
                  <span className="consent-banner__switch-description">
                    {categories[category]?.description}
                  </span>
                )}
              </span>
            </label>
          ))}
          <div className="consent-banner__actions">
            <button type="button" className="consent-banner__button" onClick={consent.reject}>
              {labels.reject}
            </button>
            <button
              type="button"
              className="consent-banner__button consent-banner__button--primary"
              onClick={consent.save}
            >
              {labels.save}
            </button>
          </div>
        </div>
      ) : (
        <div className="consent-banner__actions">
          <button type="button" className="consent-banner__button" onClick={consent.reject}>
            {labels.reject}
          </button>
          <button type="button" className="consent-banner__button" onClick={consent.expand}>
            {labels.preferences}
          </button>
          <button
            type="button"
            className="consent-banner__button consent-banner__button--primary"
            onClick={consent.acceptAll}
          >
            {labels.acceptAll}
          </button>
        </div>
      )}
    </section>
  )
}
