import { useEffect, useRef, useState } from 'react'
import { init, use } from 'echarts/core'
import { BarChart, BoxplotChart, HeatmapChart, ScatterChart } from 'echarts/charts'
import {
  DataZoomInsideComponent,
  GridComponent,
  TooltipComponent,
  VisualMapComponent,
} from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'
import { Maximize2 } from 'lucide-react'
import { mice } from './data'
import { type Snapshot } from './model'
import { useSelection } from './selection'
import { colors, options, mouseColor, type ChartName } from './options'

use([
  SVGRenderer,
  DataZoomInsideComponent,
  GridComponent,
  TooltipComponent,
  VisualMapComponent,
  HeatmapChart,
  BoxplotChart,
  BarChart,
  ScatterChart,
])

export const titles = {
  heatmap: 'Accuracy by stimulus contrast',
  boxes: 'Reaction time by difficulty',
  composition: 'Response outcomes',
  scatter: 'Accuracy and speed by session',
}

export const notes = {
  heatmap:
    'Choose a cell to isolate a left and right contrast pair. Gray cells with matching contrasts have no discrimination score.',
  boxes:
    'Each box spans the middle 50% of response times. The center line is the median. Whiskers mark the 10th and 90th percentiles. Choose a box to filter by gap.',
  composition:
    'Every bar includes all trials at that contrast gap. Wrong-side choices and missing responses both reduce accuracy. Choose a segment to filter by gap.',
  scatter:
    'Each dot represents one recording session with valid timing. Scroll to zoom and drag to pan. Choose a dot to inspect a session. Reopen this view to restore the scale.',
}

function chooseDatum(data: unknown) {
  if (!data || typeof data !== 'object') return
  const { selection, toggleContrast, setSession } = useSelection.getState()
  if ('filter' in data && typeof data.filter === 'string') toggleContrast(data.filter)
  if ('session' in data && typeof data.session === 'string') {
    setSession(selection.session === data.session ? '' : data.session)
  }
}

function hasData(name: ChartName, view: Snapshot) {
  switch (name) {
    case 'boxes':
      return view.rtN > 0
    case 'composition':
      return view.n > 0
    case 'scatter':
      return view.points.length > 0
    case 'heatmap':
      return view.cells.length > 0
  }
}

export function Plot({
  name,
  view,
  expanded = false,
}: {
  name: ChartName
  view: Snapshot
  expanded?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const instance = useRef<ReturnType<typeof init> | null>(null)
  const [layout, setLayout] = useState<'compact' | 'regular' | 'large'>('regular')

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const chart = init(element, undefined, { renderer: 'svg' })
    instance.current = chart
    chart.on('click', (event) => chooseDatum(event.data))
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width <= 0 || height <= 0) return
      setLayout(width < 475 ? 'compact' : width > 790 && height > 200 ? 'large' : 'regular')
      chart.resize()
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
      chart.dispose()
      instance.current = null
    }
  }, [])

  useEffect(() => {
    const compact = layout === 'compact'
    const large = layout === 'large'
    const option = options[name](view, compact)
    const size = large ? 13 : 11
    function scaleAxis(axis: typeof option.xAxis | typeof option.yAxis) {
      return {
        ...axis,
        nameGap: axis.nameGap + (large ? 6 : 0),
        axisLabel: { ...axis.axisLabel, fontSize: size },
        nameTextStyle: { ...axis.nameTextStyle, fontSize: size },
      }
    }
    const zoom = expanded && name === 'scatter'
    instance.current?.setOption(
      {
        ...option,
        tooltip: { ...option.tooltip, confine: compact },
        ...(zoom && {
          dataZoom: [
            { type: 'inside', xAxisIndex: 0 },
            { type: 'inside', yAxisIndex: 0 },
          ],
        }),
        grid: { ...option.grid, ...(large && { left: 80, bottom: 56, top: 14 }) },
        xAxis: scaleAxis(option.xAxis),
        yAxis: scaleAxis(option.yAxis),
      },
      { notMerge: true },
    )
  }, [name, view, layout, expanded])

  return (
    <div className="plot-wrap">
      <div
        ref={ref}
        data-chart={name}
        className="plot"
        role="img"
        aria-label={titles[name] + '. ' + notes[name]}
      />
      {!hasData(name, view) && <div className="empty-plot">No eligible observations</div>}
    </div>
  )
}

export function Legend({ name, view }: { name: ChartName; view: Snapshot }) {
  if (name === 'heatmap')
    return (
      <div className="legend" aria-label="Accuracy from 0% to 100%">
        0%
        <i className="ramp" />
        100%
      </div>
    )
  if (name === 'scatter')
    return (
      <div className="legend">
        {view.selection.session ? 'Selected session highlighted' : 'One dot per session'}
      </div>
    )
  return (
    <div className="legend">
      <span>
        <i style={{ background: colors.correct }} />
        Correct
      </span>
      <span>
        <i style={{ background: colors.wrong }} />
        Wrong side
      </span>
      {name === 'composition' && (
        <span>
          <i style={{ background: colors.omitted }} />
          No response
        </span>
      )}
    </div>
  )
}

export function MouseKey({ view }: { view: Snapshot }) {
  const { setMouse, selection } = useSelection()
  return (
    <div className="mouse-key">
      {mice.map((mouse) => (
        <button
          key={mouse}
          onClick={() => setMouse(selection.mouse === mouse ? '' : mouse)}
          aria-pressed={selection.mouse === mouse}
          className={view.points.some((p) => p.mouse === mouse) ? '' : 'muted'}
          title={'Filter by ' + mouse}
        >
          <i style={{ background: mouseColor(mouse) }} />
          {mouse}
        </button>
      ))}
    </div>
  )
}

export function Chart({ name, view, expand }: { name: ChartName; view: Snapshot; expand: () => void }) {
  return (
    <section className={'panel ' + name}>
      <div className="panel-title">
        <h2>{titles[name]}</h2>
        <Legend name={name} view={view} />
        <button
          className="icon-btn"
          onClick={expand}
          aria-label={'Expand ' + titles[name]}
          title="Expand chart"
        >
          <Maximize2 size={15} />
        </button>
      </div>
      <Plot name={name} view={view} />
      {name === 'scatter' && <MouseKey view={view} />}
    </section>
  )
}
