// Tab order: the tabs listed in BOARD_FIRST_TABS first, in that order, then the others alphabetically,
// then the « Autres » tab. A listed tab with no note is not shown.
export function orderTabs(keys: string[], firstTabs: string[], othersKey: string): string[] {
  const present = new Set(keys)
  const first = firstTabs.filter((key, index) => present.has(key) && firstTabs.indexOf(key) === index)
  const rest = keys
    .filter((key) => key !== othersKey && !first.includes(key))
    .sort((a, b) => a.localeCompare(b, 'fr'))
  return [...first, ...rest, ...(present.has(othersKey) ? [othersKey] : [])]
}
