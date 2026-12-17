/** A messages file: nested sections whose leaves are ICU strings. */
export type MessageTree = { [key: string]: string | MessageTree }

/** What the global stores: dotted key → text. Only what an editor changed. */
export type SiteTextOverrides = Record<string, string>

/** `{ nav: { home: 'Home' } }` → `{ 'nav.home': 'Home' }`. */
export const flattenMessages = (tree: MessageTree, prefix = ''): Record<string, string> => {
  const flat: Record<string, string> = {}
  for (const [key, value] of Object.entries(tree)) {
    if (typeof value === 'string') flat[prefix + key] = value
    else Object.assign(flat, flattenMessages(value, `${prefix}${key}.`))
  }
  return flat
}

/**
 * The file's messages with the overrides on top, key by key. Never mutates
 * `base` (an imported JSON is shared by every request) and only replaces keys
 * that already exist as strings: an override can't add or reshape a message.
 */
export const mergeMessages = <T extends MessageTree>(base: T, overrides: SiteTextOverrides): T => {
  const keys = Object.keys(overrides)
  if (keys.length === 0) return base

  const merged = structuredClone(base) as MessageTree
  for (const key of keys) {
    const path = key.split('.')
    const leaf = path.pop() as string
    let node: MessageTree | undefined = merged
    for (const segment of path) {
      const next: string | MessageTree | undefined = node?.[segment]
      node = next && typeof next === 'object' ? next : undefined
    }
    if (node && typeof node[leaf] === 'string') node[leaf] = overrides[key] as string
  }
  return merged as T
}

export type SiteTextProblem =
  | { type: 'braces' }
  | { type: 'variables'; expected: string[] }
  | { type: 'length'; max: number }

/**
 * Why `value` can't replace `original`, or `null` if it can: braces must close,
 * the variables must be the same, and it can't pass `max` characters. Shared by
 * the save validation and the admin field, so both say the same.
 */
export const textProblem = (
  original: string,
  value: string,
  max: number | false,
): SiteTextProblem | null => {
  const expected = messageVariables(original) ?? []
  const found = messageVariables(value)
  if (found === null) return { type: 'braces' }
  if (found.join() !== expected.join()) return { type: 'variables', expected }
  return max !== false && value.length > max ? { type: 'length', max } : null
}

/**
 * The variables of an ICU message: names that open a brace at the top level.
 * In `{count, plural, one {# item} other {# items}}` the only variable is
 * `count`; what goes inside the branches is text. `null` when braces don't close.
 */
export const messageVariables = (text: string): string[] | null => {
  const names = new Set<string>()
  let depth = 0
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (char === '{') {
      if (depth === 0) {
        const name = /^\s*([A-Za-z_]\w*)/.exec(text.slice(i + 1))?.[1]
        if (name) names.add(name)
      }
      depth++
    } else if (char === '}') {
      depth--
      if (depth < 0) return null
    }
  }
  return depth === 0 ? [...names].sort() : null
}
