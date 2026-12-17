import type { Finding } from './types.js'

/** One line per finding, for a test failure message or a CI log. */
export const formatFindings = (findings: Finding[]): string =>
  findings.length === 0
    ? 'No findings.'
    : findings.map((f) => `[${f.severity}] ${f.code} ${f.target}: ${f.message}`).join('\n')
