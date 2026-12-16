import { group, quantileSorted } from 'd3-array'
import { create } from 'zustand'
import raw from '../data/trials.json'

export type Choice = 'L' | 'R' | 'N'
export type Outcome = 'correct' | 'wrong' | 'omitted'
type Row = [string, string, number, number, number, Choice, number, number | null, number]
export interface Trial {
  mouse: string
  session: string
  left: number
  right: number
  gap: number
  outcome: Outcome
  rt: number | null
}

export function trial([mouse, session, , left, right, choice, , rt]: Row): Trial {
  const correct = (left > right && choice === 'L') || (right > left && choice === 'R')
  return {
    mouse, session, left, right, gap: Math.abs(left - right),
    outcome: choice === 'N' ? 'omitted' : correct ? 'correct' : 'wrong',
    rt: choice !== 'N' && rt !== null && rt >= 0 ? rt : null,
  }
}

const all = (raw.rows as Row[]).map(trial)
export const trials = all.filter(t => t.gap > 0)
export const blanks = all.filter(t => !t.left && !t.right)
export const ties = all.length - trials.length - blanks.length
export const mice = [...new Set(trials.map(t => t.mouse))].sort()
export const sessions = [...group(trials, t => t.session)].map(([id, rows]) => ({ id, mouse: rows[0].mouse }))
  .sort((a, b) => a.id.localeCompare(b.id))
export const levels = [...new Set(trials.flatMap(t => [t.left, t.right]))].sort((a, b) => a - b)
export const gaps = [...new Set(trials.map(t => t.gap))].sort((a, b) => a - b)

export const fmt = (n: number) => n.toLocaleString('en-US')
export const percent = (n: number, decimals = 1) => Number.isFinite(n) ? n.toFixed(decimals) + '%' : '—'
export const ms = (n: number | null) => n == null ? '—' : Number(n.toFixed(1)) + ' ms'
export const pairName = (t: Pick<Trial, 'left' | 'right'>) => t.left + '% L · ' + t.right + '% R'
export const byPair = (t: Pick<Trial, 'left' | 'right'>) => t.left + '/' + t.right
export function matchesPair(t: Pick<Trial, 'left' | 'right'>, pair: string) {
  return byPair(t) === pair || Math.max(t.left, t.right) + '~' + Math.min(t.left, t.right) === pair
}

export function distribution(values: number[]) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const [lo, q1, median, q3, hi] = [.1, .25, .5, .75, .9].map(p => quantileSorted(sorted, p)!)
  return { values: [lo, q1, median, q3, hi], median, n: sorted.length }
}

export function summarize(rows: Trial[]) {
  const n = rows.length
  const correct = rows.filter(t => t.outcome === 'correct').length
  const wrong = rows.filter(t => t.outcome === 'wrong').length
  const omitted = n - correct - wrong
  const latencies = rows.flatMap(t => t.rt === null ? [] : [t.rt])
  const accuracy = 100 * correct / n
  return {
    n, correct, wrong, omitted, accuracy,
    median: distribution(latencies)?.median ?? null, rtN: latencies.length,
    mice: new Set(rows.map(t => t.mouse)).size, sessions: new Set(rows.map(t => t.session)).size,
  }
}

export interface Selection { mouse: string; session: string; gap: number; pair: string }
export const empty: Selection = { mouse: '', session: '', gap: 0, pair: '' }

export function select(rows: Trial[], s: Selection) {
  return rows.filter(t => (!s.mouse || t.mouse === s.mouse) && (!s.session || t.session === s.session)
    && (!s.gap || t.gap === s.gap) && (!s.pair || matchesPair(t, s.pair)))
}

interface Store {
  selection: Selection
  setMouse: (mouse: string) => void
  setSession: (session: string) => void
  setGap: (gap: number) => void
  setPair: (pair: string) => void
  reset: () => void
}

export const useSelection = create<Store>(set => ({
  selection: empty,
  setMouse: mouse => set(({ selection }) => ({ selection: { ...selection, mouse, session: '' } })),
  setSession: session => set(({ selection }) => ({ selection: { ...selection, session } })),
  setGap: gap => set(({ selection }) => ({ selection: { ...selection, gap, pair: '' } })),
  setPair: pair => set(({ selection }) => ({ selection: { ...selection, pair, gap: 0 } })),
  reset: () => set({ selection: empty }),
}))

export function breakdown(s: Selection) {
  const rows = select(trials, s)
  const cohort = select(trials, { ...s, gap: 0, pair: '' })
  const acrossSessions = select(trials, { ...s, session: '' })
  const cells = [...group(cohort, byPair)].map(([id, data]) => ({
    ...summarize(data), id, left: data[0].left, right: data[0].right, gap: data[0].gap,
  }))
  const points = [...group(acrossSessions, r => r.session)].map(([session, data]) => ({
    ...summarize(data), session, mouse: data[0].mouse,
  })).filter(p => p.median !== null)
  const groups = gaps.map(gap => {
    const data = rows.filter(r => r.gap === gap)
    const box = (outcome: Outcome) => distribution(data.flatMap(r =>
      r.rt !== null && r.outcome === outcome ? [r.rt] : []))
    return { gap, ...summarize(data), rightBox: box('correct'), wrongBox: box('wrong') }
  }).filter(g => g.n)
  return { ...summarize(rows), selection: s, cells, points, groups }
}

export type Snapshot = ReturnType<typeof breakdown>
