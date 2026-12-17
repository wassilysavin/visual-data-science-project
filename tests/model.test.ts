import { beforeEach, describe, expect, it } from 'vitest'
import { arms, contrasts, excluded, mice, sessions, trials, type Trial } from '../src/data'
import { breakdown, distribution, empty, percent, rate, summarize } from '../src/model'
import { useSelection } from '../src/selection'

describe('published measurements', () => {
  it('reconciles all scored trials, exclusions and timings', () => {
    const view = breakdown(empty)
    expect(excluded).toEqual({ blank: 2649, withheld: 1768, ties: 672 })
    expect(view.n + excluded.blank + excluded.ties).toBe(10050)
    expect(view).toMatchObject({
      n: 6729,
      correct: 4860,
      wrong: 446,
      omitted: 1423,
      median: 250,
      rtN: 5270,
      mice: 10,
      sessions: 39,
    })
    expect(view.accuracy).toBeCloseTo(72.224699, 6)
    expect(view.cells).toHaveLength(12)
    expect(view.points).toHaveLength(39)
    expect(view.groups.map((g) => [g.gap, g.n, g.median])).toEqual([
      [25, 1331, 290],
      [50, 2042, 250],
      [75, 1467, 250],
      [100, 1889, 230],
    ])
    for (const group of view.groups) {
      expect((group.correctBox?.n ?? 0) + (group.wrongBox?.n ?? 0)).toBe(group.rtN)
    }
  })

  it('keeps mirrored arms distinct from gap-only selections', () => {
    const [easy, hard] = arms.map((contrast) => breakdown({ ...empty, contrast }))
    expect(easy).toMatchObject({ n: 1467, correct: 1036, wrong: 84, omitted: 347, rtN: 1113 })
    expect(hard).toMatchObject({ n: 617, correct: 415, wrong: 131, omitted: 71, rtN: 543 })
    expect(hard.n).toBeLessThan(breakdown({ ...empty, contrast: contrasts.get('50')! }).n)
  })

  it('preserves zero onset and excludes missing times from latency', () => {
    const sample: Trial[] = [
      { ...trials[0], outcome: 'correct', rt: 0 },
      { ...trials[0], outcome: 'wrong', rt: null },
      { ...trials[0], outcome: 'omitted', rt: null },
    ]
    expect(summarize(sample)).toMatchObject({ n: 3, correct: 1, wrong: 1, omitted: 1, rtN: 1, median: 0 })
    expect(distribution([0, 10, 20, 30, 40])?.values).toEqual([4, 10, 20, 30, 36])
    expect(distribution([])).toBeNull()
  })

  it('explicitly represents an empty selection without NaN', () => {
    expect(summarize([])).toMatchObject({ accuracy: null, median: null, n: 0 })
    expect(percent(rate(0, 0))).toBe('—')
    expect(percent(rate(0, 5))).toBe('0.0%')
  })
})

describe('linked selection', () => {
  const { setMouse, setSession, setContrast, toggleContrast, reset } = useSelection.getState()
  const current = () => useSelection.getState().selection
  beforeEach(reset)

  it('keeps a single contrast filter and clears incompatible sessions', () => {
    setSession(sessions[0].id)
    setMouse(mice[1])
    expect(current().session).toBe('')
    setContrast('50')
    toggleContrast('50/100')
    expect(current().contrast?.key).toBe('50/100')
    toggleContrast('50/100')
    expect(current().contrast).toBeNull()
    reset()
    expect(current()).toEqual(empty)
  })

  it('keeps comparison cells and sessions when drilling down', () => {
    setContrast('100/25')
    setSession(sessions[0].id)
    const view = breakdown(current())
    expect(view.groups).toHaveLength(1)
    expect(view.cells.length).toBeGreaterThan(1)
    expect(view.points.length).toBeGreaterThan(1)
    expect(breakdown({ ...empty, session: '?' }).n).toBe(0)
  })
})
