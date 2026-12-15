import { describe, expect, it } from 'vitest'
import { createPathGate, parsePathList } from './pathGate.js'

describe('parsePathList', () => {
  it('normalizes slashes and spaces', () => {
    expect(parsePathList(' /es, machines/ ,, /')).toEqual(['/es', '/machines', '/'])
    expect(parsePathList(undefined)).toEqual([])
  })
})

describe('createPathGate', () => {
  const gate = createPathGate({ paths: ['/es', 'machines/'] })

  it('gates on segment boundaries', () => {
    expect(gate.isGated('/es')).toBe(true)
    expect(gate.isGated('/es/faq')).toBe(true)
    expect(gate.isGated('/estadisticas')).toBe(false)
    expect(gate.isGated('/machines/zeta')).toBe(true)
    expect(gate.isGated('/')).toBe(false)
  })

  it('gates nothing with no paths', () => {
    expect(createPathGate({ paths: [] }).isGated('/es')).toBe(false)
  })

  it('looks for the session cookie by name', () => {
    expect(gate.hasSession(['theme', 'payload-token'])).toBe(true)
    expect(gate.hasSession(['theme'])).toBe(false)
    expect(createPathGate({ paths: [], cookieName: 'sid' }).hasSession(['sid'])).toBe(true)
  })
})
