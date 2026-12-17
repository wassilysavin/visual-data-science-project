import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { arms, effects as results, excluded, mice, sessions, trials } from './data'
import { fmt, ms, percent, rate, type Snapshot } from './model'
import { useSelection } from './selection'

const [easier, harder] = arms
const number = (n: number) => Math.abs(n).toFixed(1)
const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + number(n)
const rows = [
  ['Accuracy', 'pp', results.accuracy],
  ['Wrong side', 'pp', results.error],
  ['No response', 'pp', results.omission],
  ['Reaction time', 'ms', results.rt],
] as const

function Stimuli({ arm }: { arm: typeof easier }) {
  const { selection, toggleContrast } = useSelection()
  return (
    <button
      aria-pressed={selection.contrast === arm}
      onClick={() => toggleContrast(arm.key)}
      aria-label={`Compare ${arm.high}% and ${arm.low}% contrast`}
      title="Filter both orientations"
    >
      {[arm.high, arm.low].map((value) => (
        <span key={value}>
          <i className="stimulus" style={{ opacity: value / 100 }} />
          {value}%
        </span>
      ))}
    </button>
  )
}

function Filtered({ view }: { view: Snapshot }) {
  const s = view.selection
  const selectedSession = sessions.find((t) => t.id === s.session)
  const subject = [selectedSession?.mouse || s.mouse || 'All mice', s.session.slice(0, 10)].filter(Boolean)
  const contrast = s.contrast?.label ?? 'All contrasts'
  return (
    <div>
      <div className="eyebrow">Filtered trials</div>
      <h1>{[...subject, contrast].join(' · ')}</h1>
      <p>
        {view.n ? (
          <>
            {fmt(view.correct)} of {fmt(view.n)} trials were correct. {fmt(view.wrong)} wrong-side choices and{' '}
            {fmt(view.omitted)} missed responses.{' '}
            {view.rtN ? 'Median reaction time was ' + ms(view.median) + '.' : 'No timed responses.'}
          </>
        ) : (
          'No matching trials. Select another condition or reset the filters.'
        )}
      </p>
    </div>
  )
}

export function Summary({ view, methods }: { view: Snapshot; methods: () => void }) {
  const scoped = Object.values(view.selection).some(Boolean)
  return (
    <>
      <section className="summary" aria-live="polite">
        {scoped ? (
          <Filtered view={view} />
        ) : (
          <div>
            <button className="eyebrow" onClick={methods}>
              Paired comparison · {results.error.mice} mice <ArrowUpRight size={13} />
            </button>
            <h1>Mice chose the wrong side more often and skipped fewer trials</h1>
            <p>
              With a smaller contrast gap, wrong choices rose {number(results.error.estimate)} percentage
              points and omissions fell {number(results.omission.estimate)}. Changes in accuracy and reaction
              time were inconclusive.
            </p>
          </div>
        )}
        <div className="stimuli">
          <Stimuli arm={easier} />
          <ArrowRight size={18} />
          <Stimuli arm={harder} />
        </div>
      </section>
      <dl className="metrics">
        <div>
          <dt>Trials</dt>
          <dd>
            <strong data-testid="trial-count">{fmt(view.n)}</strong>
            <span>
              {view.mice} {view.mice === 1 ? 'mouse' : 'mice'} · {view.sessions}{' '}
              {view.sessions === 1 ? 'session' : 'sessions'}
            </span>
          </dd>
        </div>
        <div>
          <dt>Accuracy</dt>
          <dd>
            <strong>{percent(view.accuracy)}</strong>
            <span>{fmt(view.correct)} correct</span>
          </dd>
        </div>
        <div>
          <dt>Wrong side</dt>
          <dd>
            <strong>{percent(rate(view.wrong, view.n))}</strong>
            <span>{fmt(view.wrong)} trials</span>
          </dd>
        </div>
        <div>
          <dt>No response</dt>
          <dd>
            <strong>{percent(rate(view.omitted, view.n))}</strong>
            <span>{fmt(view.omitted)} trials</span>
          </dd>
        </div>
        <div>
          <dt>Median reaction time</dt>
          <dd>
            <strong>{ms(view.median)}</strong>
            <span>{fmt(view.rtN)} timed</span>
          </dd>
        </div>
      </dl>
    </>
  )
}

export function Methods() {
  const { blank, withheld, ties } = excluded
  return (
    <div className="article">
      <p>
        Mice turned a wheel to choose the higher-contrast grating. On a blank screen they were rewarded for
        keeping the wheel still. The contrast gap is the absolute difference between the two percentages. A
        smaller gap can make the choice harder.
      </p>
      <h3>What changed when the gap narrowed?</h3>
      <p>
        The main comparison holds the stronger stimulus at {harder.high}%. It compares {harder.low}% on the
        other side ({fmt(harder.n)} trials) with {easier.low}% ({fmt(easier.n)} trials). The table always
        shows the full sample, pooling left and right orientations.
      </p>
      <table>
        <thead>
          <tr>
            <th>Measure</th>
            <th>Change</th>
            <th>95% interval</th>
            <th>Mice with increase</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, unit, effect]) => (
            <tr key={name}>
              <td>{name}</td>
              <td>
                {signed(effect.estimate)} {unit}
              </td>
              <td>
                {effect.ci.map(signed).join(' to ')} {unit}
              </td>
              <td>
                {effect.positive} / {effect.mice}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Each mouse contributes one difference in rates or median times. Intervals use {fmt(results.draws)}{' '}
        paired bootstrap samples of mice, seed {results.seed}. The intervals for accuracy and time include
        zero. The data do not establish that the two conditions are equivalent. “pp” means percentage points.
      </p>
      <h3>How to read the dashboard</h3>
      <p>
        The scorecard and charts pool selected trials. Mice contributing more trials therefore have more
        weight here than in the paired comparison. The stimulus buttons select either contrast pair in both
        orientations. The matrix retains neighboring cells for context and the session plot keeps other
        sessions visible.
      </p>
      <p>
        <b>Accuracy.</b> Correct choices divided by all {fmt(trials.length)} unequal-contrast trials before
        filtering. A wrong side and a missed response both count as unsuccessful. Excluded separately were{' '}
        {fmt(ties)} nonzero ties with random rewards and {fmt(blank)} blank trials ({fmt(withheld)} successful
        withholds).
      </p>
      <p>
        <b>Timing.</b> The first 10 ms bin at or after stimulus onset with at least five wheel ticks in either
        direction. Reaction time requires a detected movement and a recorded choice. Boxes show the middle
        50%, with a median line and 10th to 90th percentile whiskers.
      </p>
      <h3>Study and scope</h3>
      <p>
        Steinmetz et al. (2019), <i>Nature</i> 576, 266–273. DOI 10.1038/s41586-019-1787-x. Neuromatch Academy
        release, {mice.length} mice, {sessions.length} sessions. Descriptive analysis by Vasili Savin and
        Daniil Krechko · Group 099.
      </p>
    </div>
  )
}
