import { describe, expect, it } from 'vitest'
import {
  type FieldSpec,
  isChecked,
  normalizeSubmission,
  validateSubmission,
  validateValue,
} from './index.js'

const form: FieldSpec[] = [
  { blockType: 'text', name: 'name', required: true },
  { blockType: 'email', name: 'email', required: true },
  { blockType: 'text', name: 'phone', valueType: 'phone' },
  { blockType: 'text', name: 'site', valueType: 'website' },
  { blockType: 'textarea', name: 'message' },
  { blockType: 'number', name: 'units' },
  { blockType: 'date', name: 'when' },
  { blockType: 'checkbox', name: 'terms', required: true },
  { blockType: 'message' },
  // A site's own field type without a name (an address search): sends nothing.
  { blockType: 'placeSearch' },
]

describe('validateValue', () => {
  it('accepts what a person types', () => {
    expect(validateValue(form[1] as FieldSpec, ' ana@example.cl ')).toBeNull()
    expect(validateValue(form[2] as FieldSpec, '+56 9 1234 5678')).toBeNull()
    expect(validateValue(form[3] as FieldSpec, 'example.com')).toBeNull()
    expect(validateValue(form[5] as FieldSpec, '12')).toBeNull()
    expect(validateValue(form[6] as FieldSpec, '2026-12-23T10:30')).toBeNull()
  })

  it('refuses what a CRM could not use', () => {
    expect(validateValue(form[1] as FieldSpec, 'a@b')).toBe('email')
    expect(validateValue(form[2] as FieldSpec, 'call me')).toBe('phone')
    expect(validateValue(form[3] as FieldSpec, 'localhost')).toBe('website')
    expect(validateValue(form[5] as FieldSpec, 'twelve')).toBe('number')
    expect(validateValue(form[6] as FieldSpec, '23/12/2026')).toBe('date')
    expect(validateValue(form[0] as FieldSpec, 'x'.repeat(201))).toBe('maxLength')
    expect(validateValue(form[4] as FieldSpec, 'x'.repeat(5001))).toBe('maxLength')
  })

  it('required means a value; an unchecked box is empty', () => {
    expect(validateValue(form[0] as FieldSpec, '')).toBe('required')
    expect(validateValue(form[7] as FieldSpec, false)).toBe('required')
    expect(validateValue(form[2] as FieldSpec, '')).toBeNull()
  })

  it('limits can change; an unknown block type only checks required', () => {
    expect(validateValue(form[0] as FieldSpec, 'abcd', { text: 3 })).toBe('maxLength')
    expect(validateValue({ blockType: 'rating', name: 'r', required: true }, '')).toBe('required')
    expect(validateValue({ blockType: 'rating', name: 'r' }, 'anything')).toBeNull()
  })
})

describe('validateSubmission', () => {
  const ok = [
    { field: 'name', value: 'Ana' },
    { field: 'email', value: 'ana@example.cl' },
    { field: 'terms', value: true },
  ]

  it('a complete submission has no issues; blocks without a name are skipped', () => {
    expect(validateSubmission(form, ok)).toEqual([])
  })

  it('refuses fields the form does not declare and catches omitted required ones', () => {
    expect(
      validateSubmission(form, [
        { field: 'email', value: 'bad' },
        { field: 'isAdmin', value: 'true' },
      ]),
    ).toEqual([
      { field: 'email', code: 'email' },
      { field: 'isAdmin', code: 'unknownField' },
      { field: 'name', code: 'required' },
      { field: 'terms', code: 'required' },
    ])
  })
})

describe('normalizeSubmission', () => {
  it('stores clean values', () => {
    expect(
      normalizeSubmission(form, [
        { field: 'name', value: '  Ana ' },
        { field: 'phone', value: '+56 (9) 1234-5678' },
        { field: 'site', value: ' example.com ' },
        { field: 'when', value: null },
        { field: 'terms', value: true },
      ]),
    ).toEqual([
      { field: 'name', value: 'Ana' },
      { field: 'phone', value: '+56912345678' },
      { field: 'site', value: 'https://example.com' },
      { field: 'when', value: '' },
      { field: 'terms', value: true },
    ])
  })
})

describe('checkboxes', () => {
  const consent = { blockType: 'checkbox', name: 'consent', required: true }
  it('reads true, "on" (a native checkbox) and "true" as checked, and stores them the same way', () => {
    for (const value of [true, 'on', 'true']) {
      expect(validateValue(consent, value)).toBeNull()
      expect(normalizeSubmission([consent], [{ field: 'consent', value }])).toEqual([
        { field: 'consent', value: true },
      ])
    }
    for (const value of [false, 'off', 'false', '', 'yes', undefined]) {
      expect(validateValue(consent, value)).toBe('required')
      expect(isChecked(value)).toBe(false)
    }
    expect(validateValue({ ...consent, required: false }, 'off')).toBeNull()
  })
})
