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
  | 'attachmentsDisabled'
  | 'attachmentsNotPrivate'
  | 'fileNotStored'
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
  /**
   * Times to send again when the network fails (not when the server answers
   * an error), keeping when the form was shown. Default: 0. A network error
   * can also come after the server stored the submission (the answer is what
   * got lost), so a retry can store it twice and run `afterSubmit` twice.
   * Never with Turnstile: its token works once.
   */
  retries?: number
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

const isFile = (value: unknown): value is File =>
  typeof File !== 'undefined' && value instanceof File

/** Fields and files apart: files go as multipart parts, named after their field. */
const split = (values: Record<string, unknown> | readonly SubmissionEntry[]) => {
  const raw: SubmissionEntry[] = Array.isArray(values)
    ? [...(values as SubmissionEntry[])]
    : Object.entries(values).map(([field, value]) => ({ field, value }))
  const data: SubmissionEntry[] = []
  const files: [string, File][] = []
  for (const { field, value } of raw) {
    if (RESERVED_INPUTS.includes(field)) continue
    const list = Array.isArray(value) ? value : [value]
    if (list.length > 0 && list.every(isFile)) {
      // A file input left empty still sends a nameless, empty file.
      for (const upload of list) if (upload.size || upload.name) files.push([field, upload])
      continue
    }
    data.push({ field, value: Array.isArray(value) ? value.join(', ') : value })
  }
  return { data, files }
}

interface Reply {
  status: number
  body: { id?: number | string; error?: SubmissionError; issues?: ValidationIssue[] }
}

/** fetch can't report upload progress; XMLHttpRequest can. */
function sendWithProgress(url: string, body: FormData, onProgress: (percent: number) => void) {
  return new Promise<Reply>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', url)
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    xhr.onload = () => {
      let parsed: Reply['body'] = {}
      try {
        parsed = JSON.parse(xhr.responseText) as Reply['body']
      } catch {}
      resolve({ status: xhr.status, body: parsed })
    }
    xhr.onerror = () => reject(new TypeError('network'))
    xhr.send(body)
  })
}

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
  const [progress, setProgress] = useState<number | undefined>()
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
      const { form, endpoint, locale, turnstile, fetch: doFetch, retries = 0 } = latest.current
      const base = endpoint ?? '/api/form-submissions/submit'
      const url = locale
        ? `${base}${base.includes('?') ? '&' : '?'}locale=${encodeURIComponent(locale)}`
        : base
      setStatus('sending')
      setError(undefined)
      setIssues([])
      const fail = (code: SubmissionError, found: ValidationIssue[] = []): SubmitResult => {
        setStatus('error')
        setProgress(undefined)
        setError(code)
        setIssues(found)
        return { ok: false, error: code, issues: found }
      }
      try {
        const { data, files } = split(values)
        const envelope = {
          form,
          submissionData: data,
          honeypot: honeypot.current?.value ?? '',
          renderedAt: renderedAt.current,
          turnstileToken: turnstile?.token,
        }
        const send = async (): Promise<Reply> => {
          if (files.length > 0) {
            // Multipart: the same envelope as JSON in `_payload`, one part per file.
            const body = new FormData()
            body.append('_payload', JSON.stringify(envelope))
            for (const [field, upload] of files) body.append(field, upload, upload.name)
            setProgress(0)
            return sendWithProgress(url, body, setProgress)
          }
          const response = await (doFetch ?? fetch)(url, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify(envelope),
          })
          return {
            status: response.status,
            body: (await response.json().catch(() => ({}))) as Reply['body'],
          }
        }
        let reply: Reply | undefined
        for (let attempt = 0; !reply; attempt++) {
          try {
            reply = await send()
          } catch (error) {
            // Sent whole again; the token of a used Turnstile wouldn't pass twice.
            if (attempt >= retries || turnstile?.token) throw error
          }
        }
        if (reply.status >= 200 && reply.status < 300) {
          setStatus('done')
          return { ok: true, id: reply.body.id }
        }
        return fail(
          reply.body.error ?? (reply.status === 429 ? 'rateLimited' : 'notStored'),
          reply.body.issues,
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
    setProgress(undefined)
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
    /** Upload progress (0-100) while files are sent; undefined without files. */
    progress,
    /** The code of one field, or undefined. */
    issueFor: (field: string) => issues.find((issue) => issue.field === field)?.code,
    honeypotProps,
    reset,
  }
}
