import { useEffect, useRef } from 'react'
import { init, use } from 'echarts/core'
import { BarChart, BoxplotChart, HeatmapChart, ScatterChart } from 'echarts/charts'
import { DataZoomInsideComponent, GridComponent, TooltipComponent, VisualMapComponent } from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'
import { Maximize2 } from 'lucide-react'
import { mice, useSelection, type Snapshot } from './model'
import { colors, options, mouseColor, type ChartName } from './options'

use([SVGRenderer, DataZoomInsideComponent, GridComponent, TooltipComponent, VisualMapComponent,
  HeatmapChart, BoxplotChart, BarChart, ScatterChart])

export const titles = {
  heatmap: 'Accuracy by stimulus contrast',
  boxes: 'Reaction time by difficulty',
  composition: 'Response outcomes',
  scatter: 'Accuracy and speed by session',
}

export const notes = {
  heatmap: 'Choose a cell to isolate a left and right contrast pair. Gray cells with matching contrasts have no discrimination score.',
  boxes: 'Each box spans the middle 50% of response times. The center line is the median. Whiskers mark the 10th and 90th percentiles. Choose a box to filter by gap.',
  composition: 'Every bar includes all trials at that contrast gap. Wrong-side choices and missing responses both reduce accuracy. Choose a segment to filter by gap.',
  scatter: 'Each dot represents one recording session with valid timing. Scroll to zoom and drag to pan. Choose a dot to inspect a session. Reopen this view to restore the scale.',
}

export function Plot({ name, view }: { name: ChartName; view: Snapshot }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = ref.current!
    const chart = init(element, undefined, { renderer: 'svg' })
    const option = options[name](view)
    function render() {
      const large = element.clientWidth > 790 && element.clientHeight > 200
      const size = large ? 13 : 11
      const zoom = name === 'scatter' && element.closest('dialog')
      chart.setOption({
        ...option,
        ...(zoom && { dataZoom: [{ type: 'inside', xAxisIndex: 0 }, { type: 'inside', yAxisIndex: 0 }] }),
        grid: { ...option.grid, ...(large && { left: 80, bottom: 56, top: 14 }) },
        ...Object.fromEntries((['xAxis', 'yAxis'] as const).map(key => {
          const axis = option[key]
          return [key, { ...axis,
            nameGap: axis.nameGap + (large ? 6 : 0),
            axisLabel: { ...axis.axisLabel, fontSize: size },
            nameTextStyle: { ...axis.nameTextStyle, fontSize: size },
          }]
        })),
      })
    }
    render()
    chart.on('click', event => {
      const { selection, setGap, setPair, setSession } = useSelection.getState()
      const target = event.data as { id?: string; gap?: number; session?: string } | undefined
      if (target?.id) setPair(selection.pair === target.id ? '' : target.id)
      if (target?.gap) setGap(selection.gap === target.gap ? 0 : target.gap)
      if (target?.session) setSession(selection.session === target.session ? '' : target.session)
    })
    const observer = new ResizeObserver(() => { chart.resize(); render() })
    observer.observe(element)
    return () => { observer.disconnect(); chart.dispose() }
  }, [name, view])
  const empty = name === 'boxes' ? !view.rtN : name === 'composition' ? !view.n :
    name === 'scatter' ? !view.points.length : !view.cells.length
  return <div className="plot-wrap">
    <div ref={ref} data-chart={name} className="plot" role="img" aria-label={titles[name] + '. ' + notes[name]} />
    {empty && <div className="empty-plot">No eligible observations</div>}
  </div>
}

export function Legend({ name, view }: { name: ChartName; view: Snapshot }) {
  if (name === 'heatmap') return <div className="legend" aria-label="Accuracy from 0% to 100%">
    0%<i className="ramp" />100%
  </div>
  if (name === 'scatter') return <div className="legend">
    {view.selection.session ? 'Selected session highlighted' : 'One dot per session'}
  </div>
  return <div className="legend">
    <span><i style={{ background: colors.correct }} />Correct</span>
    <span><i style={{ background: colors.wrong }} />Wrong side</span>
    {name === 'composition' && <span><i style={{ background: colors.omitted }} />No response</span>}
  </div>
}

export function MouseKey({ view }: { view: Snapshot }) {
  const { setMouse, selection } = useSelection()
  return <div className="mouse-key">
    {mice.map(mouse => <button key={mouse} onClick={() => setMouse(selection.mouse === mouse ? '' : mouse)}
      aria-pressed={selection.mouse === mouse} className={view.points.some(p => p.mouse === mouse) ? '' : 'muted'}
      title={'Filter by ' + mouse}>
      <i style={{ background: mouseColor(mouse) }} />{mouse}
    </button>)}
  </div>
}

export function Chart({ name, view, expand }: { name: ChartName; view: Snapshot; expand: () => void }) {
  return <section className={'panel ' + name}>
    <div className="panel-title">
      <h2>{titles[name]}</h2>
      <Legend name={name} view={view} />
      <button className="icon-btn" onClick={expand} aria-label={'Expand ' + titles[name]} title="Expand chart">
        <Maximize2 size={15} />
      </button>
    </div>
    <Plot name={name} view={view} />
    {name === 'scatter' && <MouseKey view={view} />}
  </section>
}
