'use client'

import { useCallback, useState } from 'react'
import type { ProposalsMenuData, ProposalsMenuItem } from '../menu.js'

export type ProposalsMenuState = {
  items: (ProposalsMenuItem & { active: boolean })[]
  /** The proposal that is on, or `null`. */
  current: ProposalsMenuItem | null
  offHref: string
  open: boolean
  setOpen: (open: boolean) => void
  toggle: () => void
}

/** Headless state of the proposals menu, from the server's `getProposalsMenu`. */
export const useProposalsMenu = ({
  items,
  current,
  offHref,
}: ProposalsMenuData): ProposalsMenuState => {
  const [open, setOpen] = useState(false)
  const toggle = useCallback(() => setOpen((value) => !value), [])
  return {
    items: items.map((item) => ({ ...item, active: item.id === current })),
    current: items.find((item) => item.id === current) ?? null,
    offHref,
    open,
    setOpen,
    toggle,
  }
}
