/**
 * The page buttons of a table footer: `‹ 1 2 3 … 52 ›`.
 * Shows the first and last page and the current page with its neighbours
 * (the first or last three near the ends); a skipped run becomes 'gap',
 * except a run of one page, which is shown since a gap would be no shorter.
 * No path aliases here: the node test imports this file directly.
 */
export function pageList(current: number, last: number): (number | 'gap')[] {
  if (last <= 1) return [1]
  let start = current - 1
  let end = current + 1
  if (current <= 2) {
    start = 1
    end = 3
  } else if (current >= last - 1) {
    start = last - 2
    end = last
  }
  start = Math.max(1, start)
  end = Math.min(last, end)

  const pages = new Set([1, last])
  for (let page = start; page <= end; page++) pages.add(page)
  const sorted = [...pages].sort((a, b) => a - b)

  const result: (number | 'gap')[] = []
  for (const page of sorted) {
    const previous = result.at(-1)
    if (typeof previous === 'number' && page - previous === 2) result.push(previous + 1)
    else if (typeof previous === 'number' && page - previous > 2) result.push('gap')
    result.push(page)
  }
  return result
}
