import { group, median, quantileSorted } from 'd3-array'
import { byPair, type Contrast, type Trial, trials } from './data'

export interface Selection {
  mouse: string
  session: string
  contrast: Contrast | null
}
export const empty: Selection = { mouse: '', session: '', contrast: null }

const integers = new Intl.NumberFormat('en-US')
export const fmt = (n: number) => integers.format(n)
export const percent = (n: number | null, decimals = 1) => (n === null ? '—' : n.toFixed(decimals) + '%')
export const ms = (n: number | null) => (n === null ? '—' : Number(n.toFixed(1)) + ' ms')
export const rate = (count: number, total: number) => (total ? (100 * count) / total : null)

export function distribution(values: number[]) {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const quantiles = [0.1, 0.25, 0.5, 0.75, 0.9].map((p) => quantileSorted(sorted, p)!)
  return { values: quantiles, n: sorted.length }
}

export function summarize(rows: Trial[]) {
  const times: number[] = []
  let correct = 0
  let wrong = 0
  for (const { outcome, rt } of rows) {
    if (outcome === 'correct') correct++
    if (outcome === 'wrong') wrong++
    if (rt !== null) times.push(rt)
  }
  const n = rows.length
  return {
    n,
    correct,
    wrong,
    omitted: n - correct - wrong,
    accuracy: rate(correct, n),
    median: median(times) ?? null,
    rtN: times.length,
  }
}

function gapSummary([gap, rows]: [number, Trial[]]) {
  const correct: number[] = []
  const wrong: number[] = []
  for (const t of rows) {
    if (t.rt === null) continue
    if (t.outcome === 'correct') correct.push(t.rt)
    if (t.outcome === 'wrong') wrong.push(t.rt)
  }
  const counts = summarize(rows)
  return { gap, ...counts, correctBox: distribution(correct), wrongBox: distribution(wrong) }
}

export function breakdown(selection: Selection) {
  const { mouse, session, contrast } = selection
  const cohort: Trial[] = []
  const comparison: Trial[] = []
  const rows: Trial[] = []

  // Preserve the other conditions in the matrix and the other sessions in the scatterplot.
  for (const t of trials) {
    if (mouse && t.mouse !== mouse) continue
    const inSession = !session || t.session === session
    if (inSession) cohort.push(t)
    if (contrast && !contrast.matches(t)) continue
    comparison.push(t)
    if (inSession) rows.push(t)
  }

  const cells = [...group(cohort, byPair)].map(([id, entries]) => {
    const { left, right } = entries[0]
    return { id, left, right, ...summarize(entries) }
  })
  const points = [...group(comparison, (t) => t.session)].flatMap(([session, entries]) => {
    const stats = summarize(entries)
    if (stats.median === null || stats.accuracy === null) return []
    return [{ ...stats, median: stats.median, accuracy: stats.accuracy, session, mouse: entries[0].mouse }]
  })
  const groups = [...group(rows, (t) => t.gap)].sort(([a], [b]) => a - b).map(gapSummary)
  return {
    ...summarize(rows),
    selection,
    cells,
    points,
    groups,
    mice: new Set(rows.map((t) => t.mouse)).size,
    sessions: new Set(rows.map((t) => t.session)).size,
  }
}

export type Snapshot = ReturnType<typeof breakdown>
