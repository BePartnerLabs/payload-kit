// @vitest-environment happy-dom
// @vitest-environment-options {"settings":{"handleDisabledFileLoadingAsSuccess":true}}
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HONEYPOT_NAME, TURNSTILE_SCRIPT, useFormSubmission, useTurnstile } from './index.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

type Hook = ReturnType<typeof useFormSubmission>
let root: Root
let container: HTMLElement
let hook: Hook

const reply = (status: number, body: unknown) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status }))

function Form(props: Parameters<typeof useFormSubmission>[0]) {
  hook = useFormSubmission(props)
  return <input {...hook.honeypotProps} />
}

let widget: ReturnType<typeof useTurnstile>
function Widget({ siteKey, active }: { siteKey?: string; active?: boolean }) {
  widget = useTurnstile(siteKey, { active })
  return <div ref={widget.ref} />
}

const sent = (fetchMock: ReturnType<typeof vi.fn>) =>
  JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string)

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  document.head.replaceChildren()
  Reflect.deleteProperty(window, 'turnstile')
})

describe('useFormSubmission', () => {
  it('sends the values with the honeypot, when it was shown and the token', async () => {
    const fetchMock = reply(201, { ok: true, id: 7 })
    const resetToken = vi.fn()
    act(() =>
      root.render(
        <Form form={3} fetch={fetchMock} turnstile={{ token: 't0k', reset: resetToken }} />,
      ),
    )
    let result: unknown
    await act(async () => {
      result = await hook.submit({ email: 'ana@example.cl', interests: ['a', 'b'] })
    })
    expect(result).toEqual({ ok: true, id: 7 })
    expect(hook.status).toBe('done')
    const [url] = fetchMock.mock.calls[0] as unknown as [string]
    expect(url).toBe('/api/form-submissions/submit')
    const body = sent(fetchMock)
    expect(body).toMatchObject({
      form: 3,
      honeypot: '',
      turnstileToken: 't0k',
      submissionData: [
        { field: 'email', value: 'ana@example.cl' },
        { field: 'interests', value: 'a, b' },
      ],
    })
    expect(typeof body.renderedAt).toBe('number')
    // A token works once.
    expect(resetToken).toHaveBeenCalledOnce()
  })

  it('renders a hidden field a bot fills, and sends what it typed', async () => {
    const fetchMock = reply(201, { ok: true })
    act(() => root.render(<Form form={3} fetch={fetchMock} />))
    const input = container.querySelector('input') as HTMLInputElement
    expect(input.name).toBe(HONEYPOT_NAME)
    expect(input.tabIndex).toBe(-1)
    expect(input.getAttribute('aria-hidden')).toBe('true')
    input.value = 'http://spam'
    await act(async () => {
      await hook.submit([{ field: 'email', value: 'x@y.cl' }])
    })
    expect(sent(fetchMock).honeypot).toBe('http://spam')
  })

  it('leaves the honeypot and the Turnstile input out of the fields (FormData has both)', async () => {
    const fetchMock = reply(201, { ok: true })
    act(() => root.render(<Form form={3} fetch={fetchMock} />))
    await act(async () => {
      await hook.submit({ email: 'x@y.cl', [HONEYPOT_NAME]: '', 'cf-turnstile-response': 'tok' })
    })
    expect(sent(fetchMock).submissionData).toEqual([{ field: 'email', value: 'x@y.cl' }])
  })

  it('reset() keeps when the form was shown: a quick retry is not taken for a script', async () => {
    const fetchMock = reply(500, { error: 'notStored' })
    act(() => root.render(<Form form={3} fetch={fetchMock} />))
    await act(async () => {
      await hook.submit({})
    })
    const first = sent(fetchMock).renderedAt
    await new Promise((resolve) => setTimeout(resolve, 5))
    act(() => hook.reset())
    await act(async () => {
      await hook.submit({})
    })
    const second = JSON.parse(
      (fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].body as string,
    )
    expect(second.renderedAt).toBe(first)
  })

  it('sends the locale so the e-mails go out in the page language', async () => {
    const fetchMock = reply(201, { ok: true })
    act(() =>
      root.render(<Form form={3} fetch={fetchMock} locale="es" endpoint="/forms/submit?x=1" />),
    )
    await act(async () => {
      await hook.submit({})
    })
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe('/forms/submit?x=1&locale=es')
  })

  it('sends files as multipart with upload progress', async () => {
    const sentBodies: FormData[] = []
    class FakeXhr {
      status = 0
      responseText = ''
      upload: {
        onprogress?: (event: { lengthComputable: boolean; loaded: number; total: number }) => void
      } = {}
      onload?: () => void
      onerror?: () => void
      url = ''
      open(_method: string, url: string) {
        this.url = url
      }
      send(body: FormData) {
        sentBodies.push(body)
        this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 })
        this.status = 201
        this.responseText = JSON.stringify({ ok: true, id: 4 })
        this.onload?.()
      }
    }
    vi.stubGlobal('XMLHttpRequest', FakeXhr)
    try {
      const fetchMock = reply(201, { ok: true })
      act(() => root.render(<Form form={3} fetch={fetchMock} />))
      const photo = new File([new Uint8Array([1, 2, 3])], 'photo.png', { type: 'image/png' })
      const empty = new File([], '')
      let result: unknown
      await act(async () => {
        result = await hook.submit({ email: 'x@y.cl', photo, cv: empty })
      })
      expect(result).toEqual({ ok: true, id: 4 })
      expect(fetchMock).not.toHaveBeenCalled()
      const body = sentBodies[0] as FormData
      const envelope = JSON.parse(body.get('_payload') as string)
      expect(envelope.submissionData).toEqual([{ field: 'email', value: 'x@y.cl' }])
      expect((body.get('photo') as File).name).toBe('photo.png')
      // An empty file input sends nothing.
      expect(body.get('cv')).toBeNull()
      expect(hook.progress).toBe(50)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('sends again when the network fails only if the site asks (retries), keeping the render time', async () => {
    let calls = 0
    const fetchMock = vi.fn(async () => {
      calls++
      if (calls === 1) throw new TypeError('Failed to fetch')
      return new Response(JSON.stringify({ ok: true, id: 5 }), { status: 201 })
    })
    act(() => root.render(<Form form={3} fetch={fetchMock} retries={1} />))
    let result: unknown
    await act(async () => {
      result = await hook.submit({})
    })
    expect(result).toEqual({ ok: true, id: 5 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const bodies = (fetchMock.mock.calls as unknown as [string, RequestInit][]).map(
      ([, init]) => JSON.parse(init.body as string).renderedAt,
    )
    expect(bodies[0]).toBe(bodies[1])
  })

  it('no retry by default, and never with a Turnstile token', async () => {
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    act(() => root.render(<Form form={3} fetch={offline} />))
    await act(async () => {
      await hook.submit({})
    })
    expect(offline).toHaveBeenCalledTimes(1)
    act(() => root.render(<Form form={3} fetch={offline} retries={2} turnstile={{ token: 't' }} />))
    await act(async () => {
      await hook.submit({})
    })
    expect(offline).toHaveBeenCalledTimes(2)
    expect(hook.error).toBe('network')
  })

  it('progress is cleared after a failed upload', async () => {
    class FailingXhr {
      status = 0
      responseText = ''
      upload: {
        onprogress?: (event: { lengthComputable: boolean; loaded: number; total: number }) => void
      } = {}
      onload?: () => void
      open() {}
      send() {
        this.upload.onprogress?.({ lengthComputable: true, loaded: 100, total: 100 })
        this.status = 400
        this.responseText = JSON.stringify({
          error: 'invalid',
          issues: [{ field: 'photo', code: 'fileType' }],
        })
        this.onload?.()
      }
    }
    vi.stubGlobal('XMLHttpRequest', FailingXhr)
    try {
      act(() => root.render(<Form form={3} />))
      await act(async () => {
        await hook.submit({ photo: new File([new Uint8Array([1])], 'a.pdf') })
      })
      expect([hook.status, hook.progress, hook.issueFor('photo')]).toEqual([
        'error',
        undefined,
        'fileType',
      ])
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('gives back the issues per field as codes', async () => {
    const fetchMock = reply(400, { error: 'invalid', issues: [{ field: 'email', code: 'email' }] })
    act(() => root.render(<Form form={3} fetch={fetchMock} />))
    await act(async () => {
      await hook.submit({ email: 'ana@' })
    })
    expect(hook.status).toBe('error')
    expect(hook.error).toBe('invalid')
    expect(hook.issueFor('email')).toBe('email')
    expect(hook.issueFor('name')).toBeUndefined()
    act(() => hook.reset())
    expect([hook.status, hook.issues]).toEqual(['idle', []])
  })

  it('a 429 without a body, and no network, are codes too', async () => {
    const limited = vi.fn(async () => new Response('slow down', { status: 429 }))
    act(() => root.render(<Form form={3} fetch={limited} />))
    await act(async () => {
      await hook.submit({})
    })
    expect(hook.error).toBe('rateLimited')
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    act(() => root.render(<Form form={3} fetch={offline} />))
    await act(async () => {
      await hook.submit({})
    })
    expect(hook.error).toBe('network')
  })
})

describe('useTurnstile', () => {
  it('without a site key does nothing: no script, no token', () => {
    act(() => root.render(<Widget />))
    expect(document.querySelector('script')).toBeNull()
    expect(widget.enabled).toBe(false)
    expect(widget.token).toBeUndefined()
  })

  it('waits until the form is used and loads the script once per page', () => {
    act(() => root.render(<Widget siteKey="0x4AAA" active={false} />))
    expect(document.querySelector('script')).toBeNull()
    act(() =>
      root.render(
        <>
          <Widget siteKey="0x4AAA" />
          <Widget siteKey="0x4AAA" />
        </>,
      ),
    )
    const scripts = document.querySelectorAll('script')
    expect([...scripts].map((s) => s.src)).toEqual([TURNSTILE_SCRIPT])
  })

  it('renders the widget, keeps the token, resets it and removes the widget', async () => {
    const render = vi.fn((_el: HTMLElement, opts: { callback: (t: string) => void }) => {
      opts.callback('tok-1')
      return 'w1'
    })
    const api = { render, reset: vi.fn(), remove: vi.fn() }
    Object.assign(window, { turnstile: api })
    await act(async () => root.render(<Widget siteKey="0x4AAA" />))
    expect(render).toHaveBeenCalledOnce()
    expect(widget.token).toBe('tok-1')

    act(() => widget.reset())
    expect(api.reset).toHaveBeenCalledWith('w1')
    expect(widget.token).toBeUndefined()

    act(() => root.unmount())
    expect(api.remove).toHaveBeenCalledWith('w1')
    root = createRoot(container)
  })
})
