import dataset from '../data/dashboard.json'

export type Stimulus = { left: number; right: number }
export interface Trial extends Stimulus {
  mouse: string
  session: string
  gap: number
  outcome: 'correct' | 'wrong' | 'omitted'
  rt: number | null
}

export const { effects, excluded } = dataset
export const sessions = dataset.sessions
  .map(({ id, mouse }) => ({ id, mouse }))
  .sort((a, b) => a.id.localeCompare(b.id))
export const mice = [...new Set(sessions.map((s) => s.mouse))].sort()

export const trials = dataset.sessions.flatMap(({ id, mouse, trials: entries }) =>
  entries.map(([left, right, choice, rt], index): Trial => {
    if (
      typeof left !== 'number' ||
      typeof right !== 'number' ||
      left === right ||
      (choice !== 'L' && choice !== 'R' && choice !== 'N') ||
      (rt !== null && (choice === 'N' || typeof rt !== 'number' || rt < 0))
    ) {
      throw new Error(`Invalid observation in ${mouse} / ${id} at index ${index}`)
    }
    const target = left > right ? 'L' : 'R'
    const outcome = choice === 'N' ? 'omitted' : choice === target ? 'correct' : 'wrong'
    return { mouse, session: id, left, right, gap: Math.abs(left - right), outcome, rt }
  }),
)

const sortedUnique = (values: number[]) => [...new Set(values)].sort((a, b) => a - b)
export const levels = sortedUnique(trials.flatMap((t) => [t.left, t.right]))
export const gaps = sortedUnique(trials.map((t) => t.gap))
export const byPair = ({ left, right }: Stimulus) => left + '/' + right

export interface Contrast {
  key: string
  label: string
  matches: (pair: Stimulus) => boolean
}

function arm([high, low]: number[]) {
  const matches = ({ left, right }: Stimulus) =>
    Math.max(left, right) === high && Math.min(left, right) === low
  return {
    high,
    low,
    key: high + '~' + low,
    label: high + '% vs ' + low + '%',
    matches,
    n: trials.filter(matches).length,
  }
}

export const arms = [arm(effects.easy), arm(effects.hard)] as const
const gapFilters = gaps.map(
  (gap): Contrast => ({
    key: String(gap),
    label: gap + ' pp gap',
    matches: ({ left, right }) => Math.abs(left - right) === gap,
  }),
)
const pairs = levels.flatMap((left) =>
  levels
    .filter((right) => left !== right)
    .map(
      (right): Contrast => ({
        key: byPair({ left, right }),
        label: left + '% L · ' + right + '% R',
        matches: (pair) => pair.left === left && pair.right === right,
      }),
    ),
)

export const filters = [
  { title: 'Contrast gap', items: gapFilters },
  { title: 'Both orientations', items: arms },
  { title: 'Left and right contrast', items: pairs },
] as const
export const contrasts = new Map<string, Contrast>(
  [...gapFilters, ...arms, ...pairs].map((filter) => [filter.key, filter]),
)
