import { BookOpen, ChevronDown, RotateCcw } from 'lucide-react'
import { filters, mice, sessions } from './data'
import { useSelection } from './selection'

export function Header({ methods }: { methods: () => void }) {
  const { selection, setMouse, setSession, setContrast, reset } = useSelection()
  const { mouse, session, contrast } = selection
  const available = sessions.filter((item) => !mouse || item.mouse === mouse)

  return (
    <header>
      <div className="brand">
        <img src="./mark.svg" width="38" alt="" />
        Visual Decisions <span>in Mice</span>
      </div>
      <nav aria-label="Dashboard controls">
        <label className={mouse ? 'active' : ''}>
          <select
            aria-label="Mouse"
            data-testid="mouse-filter"
            value={mouse}
            onChange={(e) => setMouse(e.target.value)}
          >
            <option value="">All mice</option>
            {mice.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <ChevronDown />
        </label>
        <label className={session ? 'active' : ''}>
          <select aria-label="Session" value={session} onChange={(e) => setSession(e.target.value)}>
            <option value="">All sessions</option>
            {available.map((item) => (
              <option key={item.id} value={item.id}>
                {item.id.slice(0, 10)} · {item.mouse}
              </option>
            ))}
          </select>
          <ChevronDown />
        </label>
        <label className={contrast ? 'active' : ''}>
          <select
            aria-label="Contrast"
            value={contrast?.key ?? ''}
            onChange={(e) => setContrast(e.target.value)}
          >
            <option value="">All contrasts</option>
            {filters.map(({ title, items }) => (
              <optgroup key={title} label={title}>
                {items.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <ChevronDown />
        </label>
        <button
          className="reset"
          data-testid="reset"
          onClick={reset}
          disabled={!mouse && !session && !contrast}
        >
          <RotateCcw />
          Reset
        </button>
        <button className="methods" onClick={methods}>
          <BookOpen />
          Methods
        </button>
      </nav>
    </header>
  )
}
