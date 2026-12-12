/** Prefixes `base` only when `url` is relative: media on a CDN is often absolute already. */
export const absoluteUrl = (url: string, base: string): string => {
  if (/^https?:\/\//.test(url)) return url
  const root = base.replace(/\/+$/, '')
  return `${root}${url.startsWith('/') ? '' : '/'}${url}`
}

/**
 * JSON.stringify for `<script type="application/ld+json">` bodies. Escapes `<`
 * so text typed in the CMS (`</script>`) can never close the tag.
 */
export const jsonLdString = (value: unknown): string =>
  JSON.stringify(value).replace(/</g, '\\u003c')
