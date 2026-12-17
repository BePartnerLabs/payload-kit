import type { ReactNode } from 'react'

// Minimal public side of the sandbox, to try the packages' front-end pieces.
export default function FrontendLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
