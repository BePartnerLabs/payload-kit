'use client'

import type { ReactNode } from 'react'
import { useConsent } from '../react/ConsentProvider.js'
import './consent.css'

export type ConsentPreferencesButtonProps = {
  /** Accessible name and tooltip, e.g. "Cookie preferences". */
  label: string
  /** Content of the button. Default: a neutral icon. */
  children?: ReactNode
  className?: string
}

const Icon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">
    <path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-4-4 4 4 0 0 1-4-4 2 2 0 0 0-2-2Zm-3 7a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm-1 6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm6 1a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z" />
  </svg>
)

/** Reopens the preferences after a decision. Renders nothing before one, or while the banner shows. */
export const ConsentPreferencesButton = ({
  label,
  children,
  className,
}: ConsentPreferencesButtonProps) => {
  const consent = useConsent()
  if (!consent.decided || consent.open) return null

  return (
    <button
      type="button"
      className={['consent-reopen', className].filter(Boolean).join(' ')}
      aria-label={label}
      title={label}
      onClick={consent.reopen}
    >
      {children ?? <Icon />}
    </button>
  )
}
