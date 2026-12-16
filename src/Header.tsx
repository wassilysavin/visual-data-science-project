import { BookOpen, ChevronDown, RotateCcw } from 'lucide-react'
import { gaps, levels, mice, sessions, useSelection } from './model'

function Mark() {
  return <svg viewBox="0 0 42 38" width="38" aria-hidden="true">
    <defs>
      <clipPath id="field"><circle cx="20" cy="19" r="17" /></clipPath>
    </defs>
    <g clipPath="url(#field)">
      <path d="M20 2a17 17 0 1 0 0 34Z" fill="#58d2bc"/>
      {[23, 28, 33, 38].map(x => <path key={x} d={'M' + x + ' 0v38'} stroke="#e1fff7" strokeWidth="2.6"/>)}
      <circle cx="20" cy="19" r="8" fill="#102941" />
      <circle cx="20" cy="19" r="4" fill="white" />
    </g>
  </svg>
}

export function Header({ methods }: { methods: () => void }) {
  const { selection: s, setMouse, setSession, setGap, setPair, reset } = useSelection()
  const changed = Boolean(s.mouse || s.session || s.gap || s.pair)
  return <header>
    <div className="brand"><Mark />Visual Decisions <span>in Mice</span></div>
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
