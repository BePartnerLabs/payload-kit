'use client'

import { useSeason } from '@be-partner-labs/payload-seasons/react'

export function SeasonDemo() {
  return <p>Season: {useSeason() ?? 'none'}</p>
}
