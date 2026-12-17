'use client'

import { useField, useLocale, useTranslation } from '@payloadcms/ui'
import type { JSONFieldClientProps } from 'payload'
import { type ChangeEvent, useMemo, useState } from 'react'
import type { SiteTextsFieldData } from '../fieldData.js'
import type { SiteTextOverrides } from '../messages.js'
import {
  changedCount,
  describeProblem,
  editingLocale,
  fieldProblem,
  pickLabel,
  setOverride,
  uiLabels,
  variablesOf,
  visibleSections,
} from './editor.js'
import './field.css'

export type SiteTextsFieldProps = JSONFieldClientProps & {
  /** Passed by the plugin as `clientProps`. */
  siteTexts: SiteTextsFieldData
}

const LONG_TEXT = 70

/**
 * One input per editable text, in tabs and, inside each tab, by section. **The
 * file's current text is the placeholder**: an empty input shows what the site
 * says today, and typing replaces it. Only what is typed is stored.
 */
export const SiteTextsField = ({ path, siteTexts: data }: SiteTextsFieldProps) => {
  const { value, setValue } = useField<SiteTextOverrides | null>({ path: path as string })
  const currentLocale = useLocale()
  const { i18n } = useTranslation()
  const [query, setQuery] = useState('')
  const [onlyChanged, setOnlyChanged] = useState(false)
  const [tab, setTab] = useState(data.tabs[0]?.id ?? '')

  const language = i18n.language
  const labels = uiLabels(data, language)
  const locale = editingLocale(data, currentLocale?.code)
  const localeName = currentLocale?.label ? pickLabel(currentLocale.label, language) : locale
  const overrides = useMemo(() => value ?? {}, [value])
  const defaults = data.defaults[locale] ?? {}

  const acrossTabs = query.trim() !== '' || onlyChanged
  const sections = visibleSections(data, { tab, query, onlyChanged, overrides, locale })

  return (
    <div className="site-texts">
      <p className="site-texts__locale">
        {labels.editing}: <strong>{localeName}</strong>
      </p>

      <div className="site-texts__toolbar">
        <input
          type="search"
          className="site-texts__search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={labels.search}
          aria-label={labels.search}
        />
        <label className="site-texts__toggle">
          <input
            type="checkbox"
            checked={onlyChanged}
            onChange={(event) => setOnlyChanged(event.target.checked)}
          />
          {labels.onlyChanged} ({Object.keys(overrides).length})
        </label>
      </div>

      {data.tabs.length > 1 && (
        <div className="site-texts__tabs" role="tablist">
          {data.tabs.map((item) => {
            const changed = changedCount(data, item.sections, overrides)
            const selected = !acrossTabs && item.id === tab
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                className={`site-texts__tab${selected ? ' site-texts__tab--selected' : ''}`}
                onClick={() => {
                  setTab(item.id)
                  setQuery('')
                  setOnlyChanged(false)
                }}
              >
                {pickLabel(item.label, language)}
                {changed > 0 && <span className="site-texts__badge">{changed}</span>}
              </button>
            )
          })}
        </div>
      )}

      {sections.length === 0 && <p className="site-texts__empty">{labels.empty}</p>}

      {sections.map(({ section, keys }) => {
        const changed = changedCount(data, [section], overrides)
        return (
          <section key={section} className="site-texts__section">
            <h3 className="site-texts__title">
              <span>{data.sectionLabels[language]?.[section] ?? section}</span>
              <span className="site-texts__count">
                {data.sections[section]?.length ?? 0}
                {changed > 0 && ` · ${changed} ${labels.changed}`}
              </span>
            </h3>

            {keys.map((key) => {
              const current = overrides[key] ?? ''
              const original = defaults[key] ?? ''
              const problem = fieldProblem(data, locale, key, current)
              const variables = variablesOf(data, locale, key)
              const id = `site-text-${key.replace(/\W/g, '-')}`
              const limit = data.limits[locale]?.[key]
              const props = {
                id,
                className: 'site-texts__input',
                value: current,
                placeholder: original,
                // Room to type past the limit and see the error, not a silent cut.
                ...(typeof limit === 'number' ? { maxLength: limit + 20 } : {}),
                'aria-invalid': problem ? true : undefined,
                'aria-describedby': problem ? `${id}-error` : undefined,
                onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                  setValue(setOverride(overrides, key, event.target.value)),
              }

              return (
                <div
                  key={key}
                  className={`site-texts__row${current === '' ? '' : ' site-texts__row--changed'}`}
                >
                  <label htmlFor={id} className="site-texts__key">
                    {key.slice(section.length + 1)}
                  </label>
                  {original.length > LONG_TEXT ? (
                    <textarea {...props} rows={3} />
                  ) : (
                    <input {...props} type="text" />
                  )}
                  {variables.length > 0 && (
                    <p className="site-texts__hint">
                      {labels.keep} {variables.map((name) => `{${name}}`).join(', ')}
                    </p>
                  )}
                  {problem && (
                    <p id={`${id}-error`} className="site-texts__error">
                      {describeProblem(problem, labels)}
                    </p>
                  )}
                </div>
              )
            })}
          </section>
        )
      })}
    </div>
  )
}
