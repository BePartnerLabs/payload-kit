'use client'

import { type CSSProperties, type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import type { SubmissionEntry, ValidationIssue } from '../validation.js'

export type SubmissionStatus = 'idle' | 'sending' | 'done' | 'error'

/** Why a submission failed, as a code the site translates. */
export type SubmissionError =
  | 'invalid'
  | 'rateLimited'
  | 'botCheckFailed'
  | 'unknownForm'
  | 'invalidBody'
  | 'notStored'
  | 'network'

export interface TurnstileHandle {
  token?: string
  reset?: () => void
}

export interface UseFormSubmissionOptions {
  /** Id of the form (the Form Builder document). */
  form: number | string
  /** Default: `/api/form-submissions/submit`. */
  endpoint?: string
  /** The page's language, sent as `?locale=`: the Form Builder's e-mails go out in it. */
  locale?: string
  /** From `useTurnstile`, when the site uses it. The token is single-use: it's reset after each attempt. */
  turnstile?: TurnstileHandle
  fetch?: typeof fetch
}

export type SubmitResult =
  | { ok: true; id?: number | string }
  | { ok: false; error: SubmissionError; issues: ValidationIssue[] }

/** Name of the hidden field. Nothing a person would fill, something a bot does. */
export const HONEYPOT_NAME = 'hp_website'

const hidden: CSSProperties = {
  position: 'absolute',
  left: '-10000px',
  width: 1,
  height: 1,
  overflow: 'hidden',
}

export interface HoneypotProps {
  name: string
  type: 'text'
  tabIndex: -1
  autoComplete: 'off'
  'aria-hidden': true
  defaultValue: ''
  style: CSSProperties
  ref: RefObject<HTMLInputElement | null>
}

/**
 * Inputs a form carries that aren't fields: the honeypot (its value goes in
 * `honeypot`) and the one Turnstile's widget adds (the token goes in
 * `turnstileToken`). `new FormData(form)` includes both; sent as fields, the
 * server would refuse them as unknown.
 */
export const RESERVED_INPUTS: readonly string[] = [HONEYPOT_NAME, 'cf-turnstile-response']

const toEntries = (
  values: Record<string, unknown> | readonly SubmissionEntry[],
): SubmissionEntry[] =>
  (Array.isArray(values)
    ? [...(values as SubmissionEntry[])]
    : Object.entries(values).map(([field, value]) => ({
        field,
        value: Array.isArray(value) ? value.join(', ') : value,
      }))
  ).filter((entry) => !RESERVED_INPUTS.includes(entry.field))

/**
 * Sends a form to the payload-forms endpoint with what tells a person from a
 * script: the hidden field (`<input {...honeypotProps} />` inside the form),
 * when the form was shown, and the Turnstile token. Headless: the markup, the
 * styles and the texts are the site's; errors come back as codes.
 */
export function useFormSubmission(options: UseFormSubmissionOptions) {
  const [status, setStatus] = useState<SubmissionStatus>('idle')
  const [error, setError] = useState<SubmissionError | undefined>()
  const [issues, setIssues] = useState<ValidationIssue[]>([])
  const honeypot = useRef<HTMLInputElement | null>(null)
  const renderedAt = useRef<number | undefined>(undefined)
  const latest = useRef(options)
  latest.current = options

  // On mount, in the browser: when the visitor first saw the form.
  useEffect(() => {
    renderedAt.current = Date.now()
  }, [])

  const submit = useCallback(
    async (values: Record<string, unknown> | readonly SubmissionEntry[]): Promise<SubmitResult> => {
      const { form, endpoint, locale, turnstile, fetch: doFetch } = latest.current
      const base = endpoint ?? '/api/form-submissions/submit'
      const url = locale
        ? `${base}${base.includes('?') ? '&' : '?'}locale=${encodeURIComponent(locale)}`
        : base
      setStatus('sending')
      setError(undefined)
      setIssues([])
      const fail = (code: SubmissionError, found: ValidationIssue[] = []): SubmitResult => {
        setStatus('error')
        setError(code)
        setIssues(found)
        return { ok: false, error: code, issues: found }
      }
      try {
        const response = await (doFetch ?? fetch)(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            form,
            submissionData: toEntries(values),
            honeypot: honeypot.current?.value ?? '',
            renderedAt: renderedAt.current,
            turnstileToken: turnstile?.token,
          }),
        })
        const body = (await response.json().catch(() => ({}))) as {
          id?: number | string
          error?: SubmissionError
          issues?: ValidationIssue[]
        }
        if (response.ok) {
          setStatus('done')
          return { ok: true, id: body.id }
        }
        return fail(
          body.error ?? (response.status === 429 ? 'rateLimited' : 'notStored'),
          body.issues,
        )
      } catch {
        return fail('network')
      } finally {
        turnstile?.reset?.()
      }
    },
    [],
  )

  // Back to idle, ready to retry. Keeps when the form was first shown: a retry
  // within seconds would otherwise look like a script and be dropped silently.
  const reset = useCallback(() => {
    setStatus('idle')
    setError(undefined)
    setIssues([])
  }, [])

  const honeypotProps: HoneypotProps = {
    name: HONEYPOT_NAME,
    type: 'text',
    tabIndex: -1,
    autoComplete: 'off',
    'aria-hidden': true,
    defaultValue: '',
    style: hidden,
    ref: honeypot,
  }

  return {
    submit,
    status,
    error,
    /** Per field, from the server's validation. */
    issues,
    /** The code of one field, or undefined. */
    issueFor: (field: string) => issues.find((issue) => issue.field === field)?.code,
    honeypotProps,
    reset,
  }
}
