import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { X, MousePointer2 } from 'lucide-react'
import './style.css'
import { Header } from './Header'
import { breakdown, fmt } from './model'
import { useSelection } from './selection'
import { Chart, Legend, MouseKey, Plot, notes, titles } from './Chart'
import { Summary, Methods } from './Summary'
import { type ChartName } from './options'

const names: ChartName[] = ['heatmap', 'boxes', 'composition', 'scatter']
type Modal = ChartName | 'methods'

function Dashboard() {
  const selection = useSelection((s) => s.selection)
  const view = useMemo(() => breakdown(selection), [selection])
  const [modal, setModal] = useState<Modal | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (modal) dialog.current?.showModal()
    else dialog.current?.close()
  }, [modal])
  return (
    <>
      <Header methods={() => setModal('methods')} />
      <main>
        <Summary view={view} methods={() => setModal('methods')} />
        <div className="charts">
          {names.map((name) => (
            <Chart key={name} name={name} view={view} expand={() => setModal(name)} />
          ))}
        </div>
        <footer>
          <span>
            <MousePointer2 size={13} /> Select a cell, box, bar or dot to filter. Select again to clear.
          </span>
          <span>
            Steinmetz et al. (2019) <b>·</b> Neuromatch Academy <b>·</b> Group 099
          </span>
        </footer>
      </main>
      <dialog
        ref={dialog}
        onClose={() => setModal(null)}
        className={modal === 'methods' ? 'info' : 'expanded'}
        onClick={(e) => {
          if (e.target === e.currentTarget) setModal(null)
        }}
        aria-labelledby="modal-title"
      >
        {modal && (
          <div className="modal-body">
            <div className="panel-title">
              <h2 id="modal-title">{modal === 'methods' ? 'Study design and evidence' : titles[modal]}</h2>
              {modal !== 'methods' && <Legend name={modal} view={view} />}
              <button onClick={() => setModal(null)} className="icon-btn" aria-label="Close">
                <X size={20} />
              </button>
            </div>
            {modal === 'methods' ? (
              <Methods />
            ) : (
              <>
                <p>{notes[modal]}</p>
                <Plot name={modal} view={view} expanded />
                {modal === 'scatter' && <MouseKey view={view} />}
                <div className="modal-hint">
                  {fmt(view.n)} selected trials
                  <button onClick={useSelection.getState().reset}>Reset filters</button>
                </div>
              </>
            )}
          </div>
        )}
      </dialog>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<Dashboard />)
