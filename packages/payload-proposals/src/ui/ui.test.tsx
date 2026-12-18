// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ProposalsMenuData } from '../menu.js'
import { ProposalsMenu } from './ProposalsMenu.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const labels = { title: 'Proposals', off: 'Back to published', viewing: 'Viewing:' }
const data = (current: string | null): ProposalsMenuData => ({
  items: [
    { id: 'a', name: 'Home A', href: '/?proposal=a' },
    { id: 'b', name: 'Home B', href: '/?proposal=b' },
  ],
  current,
  offHref: '?proposal=off',
})

let root: Root
let container: HTMLElement
const render = (menu: ProposalsMenuData | null) =>
  act(() => root.render(<ProposalsMenu data={menu} labels={labels} />))
const toggle = () => container.querySelector('button') as HTMLButtonElement
const links = () =>
  [...container.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')])

beforeEach(() => {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

describe('ProposalsMenu', () => {
  it('renders nothing without a session or without proposals', () => {
    render(null)
    expect(container.innerHTML).toBe('')
    render({ ...data(null), items: [] })
    expect(container.innerHTML).toBe('')
  })

  it('opens the list of links that turn each one on', () => {
    render(data(null))
    expect(toggle().textContent).toBe('Proposals')
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    act(() => toggle().click())
    expect(toggle().getAttribute('aria-expanded')).toBe('true')
    expect(links()).toEqual([
      ['Home A', '/?proposal=a'],
      ['Home B', '/?proposal=b'],
    ])
  })

  it('shows the current one and a link to turn it off', () => {
    render(data('b'))
    expect(toggle().textContent).toBe('Viewing: Home B')
    act(() => toggle().click())
    expect(links().at(-1)).toEqual(['Back to published', '?proposal=off'])
    expect(container.querySelector('[aria-current="page"]')?.textContent).toBe('Home B')
  })

  it('closes with Escape and with a click outside', () => {
    render(data(null))
    act(() => toggle().click())
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    })
    expect(container.querySelector('ul')).toBeNull()
    act(() => toggle().click())
    act(() => {
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    })
    expect(container.querySelector('ul')).toBeNull()
  })
})
