'use client'

import { useSyncExternalStore } from 'react'

// The season is set once, before painting.
const subscribe = () => () => {}
const read = () => document.documentElement.getAttribute('data-season')

/**
 * The key of the current season, or null. Also null on the server and while hydrating,
 * because the cached page doesn't know the date.
 */
export const useSeason = <K extends string = string>(): K | null =>
  useSyncExternalStore(subscribe, read, () => null) as K | null
