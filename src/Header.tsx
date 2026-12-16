import { BookOpen, ChevronDown, RotateCcw } from 'lucide-react'
import { gaps, levels, mice, sessions, useSelection } from './model'

export function Header({ methods }: { methods: () => void }) {
  const { selection: s, setMouse, setSession, setGap, setPair, reset } = useSelection()
  const changed = Boolean(s.mouse || s.session || s.gap || s.pair)
  return <header>
    <div className="brand"><img src="./mark.svg" width="38" alt="" />Visual Decisions <span>in Mice</span></div>
    <nav aria-label="Dashboard controls">
      <label className={s.mouse ? 'active' : ''}>
        <select aria-label="Mouse" data-testid="mouse-filter" value={s.mouse}
          onChange={e => setMouse(e.target.value)}>
          <option value="">All mice</option>
          {mice.map(m => <option key={m}>{m}</option>)}
        </select><ChevronDown />
      </label>
      <label className={s.session ? 'active' : ''}>
        <select aria-label="Session" value={s.session}
          onChange={e => setSession(e.target.value)}>
          <option value="">All sessions</option>
          {sessions.filter(t => !s.mouse || t.mouse === s.mouse).map(t =>
            <option key={t.id} value={t.id}>{t.id.slice(0, 10)} · {t.mouse}</option>)}
        </select><ChevronDown />
      </label>
      <label className={s.gap || s.pair ? 'active' : ''}>
        <select aria-label="Contrast" value={s.pair || s.gap || ''}
          onChange={e => /[~\/]/.test(e.target.value) ? setPair(e.target.value) : setGap(Number(e.target.value))}>
          <option value="">All contrasts</option>
          <optgroup label="Contrast gap">
            {gaps.map(g => <option key={g} value={g}>{g} pp gap</option>)}
          </optgroup>
          <optgroup label="Both orientations">
            <option value="100~25">100% vs 25%</option>
            <option value="100~50">100% vs 50%</option>
          </optgroup>
          <optgroup label="Left and right contrast">
            {levels.flatMap(l => levels.filter(r => r !== l).map(r =>
              <option key={l + '/' + r} value={l + '/' + r}>{l}% L · {r}% R</option>))}
          </optgroup>
        </select><ChevronDown />
      </label>
      <button className="reset" data-testid="reset" onClick={reset} disabled={!changed}>
        <RotateCcw />Reset
      </button>
      <button className="methods" onClick={methods}><BookOpen />Methods</button>
    </nav>
  </header>
}
