import { beforeEach, describe, expect, it } from 'vitest'
import { blanks, breakdown, distribution, empty, mice, select, sessions, summarize, ties, trial, trials, useSelection } from '../src/model'
import report from '../reports/results.json'

describe('measurement parity', () => {
  it('reconciles all records, exclusions and timings with Python', () => {
    const view = breakdown(empty)
    expect(view.n + blanks.length + ties).toEqual(report.audit.records)
    expect(view.n).toEqual(report.overall.n)
    expect(view.median).toEqual(report.overall.median_rt_ms)
    expect(view.accuracy).toBeCloseTo(report.overall.accuracy_pct, 10)
    expect(view.rtN).toEqual(report.overall.rt_n)
    expect(view.omitted).toEqual(report.overall.no_response)
    expect(view.correct + view.wrong + view.omitted).toEqual(view.n)
    expect(view.points.length).toEqual(sessions.length)
    expect(view.mice).toEqual(mice.length)
  })

  it('matches every heatmap cell and gap', () => {
    const view = breakdown(empty)
    for (const cell of report.by_contrast) {
      expect(view.cells.find(c => c.left === cell.left && c.right === cell.right)).toMatchObject({
        n: cell.n, correct: cell.correct, wrong: cell.wrong, median: cell.median_rt_ms,
      })
    }
    for (const g of report.by_gap) {
      const row = view.groups.find(t => t.gap === g.gap)!
      expect(row).toMatchObject({ n: g.n, omitted: g.no_response, median: g.median_rt_ms })
      expect((row.rightBox?.n ?? 0) + (row.wrongBox?.n ?? 0)).toEqual(g.rt_n)
    }
  })

  it('matches every session and every mouse', () => {
    for (const r of [...report.by_session, ...report.by_mouse]) {
      const s = { ...empty, mouse: r.mouse, session: 'session' in r ? r.session as string : '' }
      expect(summarize(select(trials, s))).toMatchObject({ n: r.n, correct: r.correct,
        wrong: r.wrong, median: r.median_rt_ms, rtN: r.rt_n })
    }
  })

  it('keeps mirrored arms distinct from gap-only selections', () => {
    const hard = breakdown({ ...empty, pair: '100~50' })
    const easy = breakdown({ ...empty, pair: '100~25' })
    expect(hard.n).toEqual(report.primary.pooled.hard.n)
    expect(easy.n).toEqual(report.primary.pooled.easy.n)
    expect(hard.n).toBeLessThan(breakdown({ ...empty, gap: 50 }).n)
  })

  it('excludes omissions and undetected movements while preserving zero', () => {
    const sample = [trial(['A', 'a', 1, 25, 100, 'N', -1, 30, 0]),
      trial(['A', 'a', 2, 25, 100, 'R', 1, 0, 0]), trial(['A', 'a', 3, 25, 100, 'L', -1, null, 0])]
    expect(summarize(sample)).toMatchObject({ n: 3, correct: 1, wrong: 1, omitted: 1, rtN: 1, median: 0 })
    expect(summarize([]).median).toBeNull()
    expect(distribution([0, 10, 20, 30, 40])?.values).toEqual([4, 10, 20, 30, 36])
    expect(distribution([])).toBeNull()
  })
})

describe('linked selection', () => {
  beforeEach(() => useSelection.getState().reset())
  it('clears incompatible controls and restores all trials', () => {
    const { setMouse, setSession, setGap, setPair, reset } = useSelection.getState()
    const current = () => useSelection.getState().selection
    setSession(sessions[0].id)
    setMouse(mice[1])
    expect(current().session).toBe('')
    setGap(50)
    setPair('50/100')
    expect(current().gap).toEqual(0)
    setGap(25)
    expect(current().pair).toEqual('')
    reset()
    expect(current()).toEqual(empty)
  })
  it('preserves context in each interactive view', () => {
    const view = breakdown({ ...empty, pair: '100/25', session: sessions[0].id })
    expect(view.groups.length).toBeLessThanOrEqual(1)
    expect(view.cells.length).toBeGreaterThan(1)
    expect(view.points.length).toBeGreaterThan(1)
    expect(breakdown({ ...empty, session: '?' }).n).toBe(0)
  })
})
