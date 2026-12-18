'use client'

import { type ReactNode, useEffect, useRef } from 'react'
import type { ProposalsMenuData } from '../menu.js'
import { useProposalsMenu } from '../react/useProposalsMenu.js'
import './proposals.css'

export type ProposalsMenuLabels = {
  /** Button text when none is on. */
  title: string
  /** Link that turns the current one off. */
  off: string
  /** Prefix before the current proposal's name on the button, e.g. "Viewing:". */
  viewing?: string
}

export type ProposalsMenuProps = {
  /** From `getProposalsMenu`. With `null` (no session) it renders nothing. */
  data: ProposalsMenuData | null
  labels: ProposalsMenuLabels
  /** Renders each link, e.g. with `next/link`. Default: `<a>`. */
  renderLink?: (props: {
    href: string
    children: ReactNode
    className: string
    current?: boolean
  }) => ReactNode
  className?: string
}

const defaultLink: NonNullable<ProposalsMenuProps['renderLink']> = ({
  href,
  children,
  className,
  current,
}) => (
  <a href={href} className={className} aria-current={current ? 'page' : undefined}>
    {children}
  </a>
)

/** Neutral menu to turn proposals on and off. Put it in the admin bar or a corner. */
export const ProposalsMenu = ({ data, ...props }: ProposalsMenuProps) =>
  data && data.items.length > 0 ? <Menu data={data} {...props} /> : null

const Menu = ({
  data,
  labels,
  renderLink = defaultLink,
  className,
}: ProposalsMenuProps & { data: ProposalsMenuData }) => {
  const { items, current, offHref, open, setOpen, toggle } = useProposalsMenu(data)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: Event) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !ref.current?.contains(event.target as Node)
      )
        setOpen(false)
    }
    document.addEventListener('keydown', close)
    document.addEventListener('pointerdown', close)
    return () => {
      document.removeEventListener('keydown', close)
      document.removeEventListener('pointerdown', close)
    }
  }, [open, setOpen])

  return (
    <div
      ref={ref}
      className={['proposals-menu', className].filter(Boolean).join(' ')}
      data-active={current ? '' : undefined}
    >
      <button
        type="button"
        className="proposals-menu__toggle"
        aria-expanded={open}
        onClick={toggle}
      >
        {current ? `${labels.viewing ? `${labels.viewing} ` : ''}${current.name}` : labels.title}
      </button>
      {open && (
        <ul className="proposals-menu__list">
          {items.map((item) => (
            <li key={item.id}>
              {renderLink({
                href: item.href,
                children: item.name,
                className: 'proposals-menu__link',
                current: item.active,
              })}
            </li>
          ))}
          {current && (
            <li>
              {renderLink({
                href: offHref,
                children: labels.off,
                className: 'proposals-menu__link proposals-menu__off',
              })}
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
