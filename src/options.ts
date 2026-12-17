import { scaleLinear } from 'd3-scale'
import { max, min } from 'd3-array'
import { levels, mice } from './data'
import { fmt, ms, percent, type Snapshot } from './model'

export const colors = {
  correct: '#007f78',
  wrong: '#bd5328',
  omitted: '#aab8ca',
  ink: '#152c47',
  muted: '#4d6177',
  grid: '#e5ebf0',
}
const palette = [
  '#146b98',
  '#ce7332',
  '#7572c2',
  '#20866b',
  '#b94773',
  '#895735',
  '#419bb2',
  '#8e8f36',
  '#b969b1',
  '#405487',
]
export const mouseColor = (name: string) => palette[mice.indexOf(name) % palette.length]
const heat = scaleLinear<string>()
  .domain([0, 50, 70, 85, 100])
  .range(['#f4f7f9', '#d2ebe8', '#79c9bb', '#168f85', '#075458'])
  .clamp(true)
const font = 'Inter Variable, Arial, sans-serif'
const axisLabel = { color: colors.muted, fontFamily: font, fontSize: 11, margin: 8, hideOverlap: true }
const gridLines = { lineStyle: { color: colors.grid, type: 'dashed' } }
const axis = {
  axisTick: { show: false },
  axisLine: { show: false },
  axisLabel,
  nameLocation: 'middle',
  nameTextStyle: { color: colors.muted, fontWeight: 500, fontSize: 11 },
}
const base = {
  animation: false,
  textStyle: { fontFamily: font, color: colors.ink },
  grid: { top: 10, bottom: 45, left: 67, right: 22, outerBoundsMode: 'none' },
  tooltip: {
    renderMode: 'html',
    trigger: 'item',
    appendTo: (el: HTMLElement) => el.closest('dialog') || document.body,
    enterable: false,
    showDelay: 0,
    transitionDuration: 0,
    borderWidth: 0,
    backgroundColor: '#112841',
    padding: [11, 14],
    textStyle: { color: '#fff', fontSize: 12, fontFamily: font },
    extraCssText:
      'line-height:1.75; border-radius:8px; box-shadow:0 6px 22px #19344a24; pointer-events:none;',
  },
}
const tip = (title: string, lines: string[]) => '<strong>' + title + '</strong><br>' + lines.join('<br>')
const fmtPct = (v: number) => v + '%'
const bottom = { ...axis, nameGap: 28 }
const side = { ...axis, nameGap: 43 }
const pctAxis = { ...axisLabel, formatter: fmtPct }
const gapText = 'Contrast gap (percentage points)'
const shared = (c: Snapshot['cells'][number] | Snapshot['points'][number]) => [
  fmt(c.correct) + ' / ' + fmt(c.n) + ' correct · ' + percent(c.accuracy),
  'Median time ' + ms(c.median) + ' · n = ' + fmt(c.rtN),
]

function heatmap({ cells, selection }: Snapshot) {
  const values = levels.flatMap((left, y) =>
    levels.map((right, x) => {
      const cell = cells.find((c) => c.left === left && c.right === right)
      const active = cell && selection.contrast?.matches(cell)
      const faded = selection.contrast && !active
      return {
        value: [x, y, cell?.accuracy ?? -1],
        filter: cell?.id,
        cursor: cell ? 'pointer' : 'default',
        label: {
          show: true,
          fontWeight: 600,
          fontSize: 12,
          formatter: cell ? percent(cell.accuracy) : '—',
          color: cell ? ((cell.accuracy ?? 0) >= 81 ? '#fff' : colors.ink) : '#9aabba',
        },
        itemStyle: {
          opacity: faded ? 0.3 : 1,
          borderColor: active ? '#0c3851' : '#fff',
          borderWidth: 3,
          borderRadius: 4,
        },
        tooltip: {
          formatter: () =>
            tip(
              'Left ' + left + '% · Right ' + right + '%',
              cell
                ? [...shared(cell), fmt(cell.wrong) + ' wrong · ' + fmt(cell.omitted) + ' no response']
                : [
                    left !== right
                      ? 'No selected trials'
                      : left === 0
                        ? 'Blank screen · withholding task'
                        : 'Equal contrast · random reward',
                  ],
            ),
        },
      }
    }),
  )
  return {
    ...base,
    visualMap: {
      show: false,
      min: 0,
      max: 100,
      seriesIndex: 0,
      dimension: 2,
      outOfRange: { color: '#f1f4f7' },
      inRange: { color: Array.from({ length: 21 }, (_, i) => heat(i * 5)) },
    },
    xAxis: { ...bottom, type: 'category', name: 'Right contrast', data: levels, axisLabel: pctAxis },
    yAxis: { ...side, type: 'category', name: 'Left contrast', data: levels, axisLabel: pctAxis },
    series: [
      { type: 'heatmap', data: values, emphasis: { itemStyle: { borderColor: colors.ink, borderWidth: 2 } } },
    ],
  }
}

function boxes({ groups }: Snapshot) {
  const series = (kind: 'correctBox' | 'wrongBox', name: string, color: string, fill: string) => ({
    name,
    type: 'boxplot',
    boxWidth: [7, 32],
    itemStyle: { color: fill, borderColor: color, borderWidth: 1.8 },
    data: groups.map((g) => {
      const box = g[kind]
      if (!box) return '-'
      const [p10, q1, median, q3, p90] = box.values
      return {
        value: box.values,
        filter: String(g.gap),
        tooltip: {
          formatter: () =>
            tip(name + ' · ' + g.gap + ' pp gap', [
              'Median ' + ms(median) + ' · n = ' + fmt(box.n),
              'Middle 50%  ' + ms(q1) + ' – ' + ms(q3),
              '10th–90th  ' + ms(p10) + ' – ' + ms(p90),
            ]),
        },
      }
    }),
  })
  return {
    ...base,
    xAxis: { ...bottom, type: 'category', data: groups.map((g) => String(g.gap)), name: gapText },
    yAxis: {
      ...side,
      type: 'value',
      name: 'Reaction time (ms)',
      min: 0,
      splitNumber: 4,
      splitLine: gridLines,
    },
    series: [
      series('correctBox', 'Correct', colors.correct, '#a0ded3'),
      series('wrongBox', 'Wrong side', colors.wrong, '#f8c5a5'),
    ],
  }
}

function composition({ groups }: Snapshot, compact = false) {
  const bar = (key: 'correct' | 'wrong' | 'omitted', name: string, color: string) => ({
    type: 'bar',
    name,
    stack: 'outcomes',
    barWidth: '62%',
    barMaxWidth: 36,
    itemStyle: { color },
    data: groups.map((g) => {
      const pct = (100 * g[key]) / g.n
      return {
        value: pct,
        filter: String(g.gap),
        label: {
          show: pct >= (compact ? 12 : 5.5),
          formatter: percent(pct, 0),
          position: 'inside',
          color: key === 'omitted' ? colors.ink : '#fff',
          fontSize: 11,
          fontWeight: 650,
        },
        tooltip: {
          formatter: () =>
            tip(
              g.gap + ' pp gap · ' + fmt(g.n) + ' trials',
              [g.correct, g.wrong, g.omitted].map(
                (n, i) =>
                  ['Correct', 'Wrong side', 'No response'][i] +
                  '  ' +
                  fmt(n) +
                  ' · ' +
                  percent((100 * n) / g.n),
              ),
            ),
        },
      }
    }),
  })
  return {
    ...base,
    grid: { ...base.grid, right: 29 },
    xAxis: {
      ...bottom,
      type: 'value',
      min: 0,
      max: 100,
      interval: 20,
      name: 'Share of trials',
      axisLabel: pctAxis,
      splitLine: gridLines,
    },
    yAxis: {
      ...side,
      nameGap: 40,
      type: 'category',
      inverse: true,
      name: 'Contrast gap (pp)',
      data: groups.map((g) => String(g.gap)),
    },
    series: [
      bar('correct', 'Correct', colors.correct),
      bar('wrong', 'Wrong side', colors.wrong),
      bar('omitted', 'No response', colors.omitted),
    ],
  }
}

function scatter({ points, selection }: Snapshot) {
  const time = points.map((p) => p.median)
  const acc = points.map((p) => p.accuracy)
  const minTime = Math.max(0, Math.floor(((min(time) ?? 0) - 10) / 25) * 25)
  const maxTime = Math.ceil(((max(time) ?? 200) + 10) / 25) * 25
  const minAcc = Math.max(0, Math.floor(((min(acc) ?? 0) - 2) / 10) * 10)
  const maxAcc = Math.min(100, Math.ceil(((max(acc) ?? 100) + 2) / 10) * 10)
  return {
    ...base,
    grid: { ...base.grid, right: 30 },
    xAxis: {
      ...bottom,
      name: 'Median reaction time (ms)',
      type: 'value',
      splitLine: gridLines,
      min: minTime,
      max: maxTime,
      splitNumber: 6,
      axisLabel: { ...axisLabel, showMinLabel: false },
    },
    yAxis: {
      ...side,
      type: 'value',
      axisLabel: pctAxis,
      splitLine: gridLines,
      name: 'Accuracy',
      min: minAcc,
      max: maxAcc,
      splitNumber: 5,
    },
    series: [
      {
        type: 'scatter',
        clip: false,
        data: points.map((p) => {
          const picked = p.session === selection.session
          return {
            value: [p.median, p.accuracy],
            session: p.session,
            symbolSize: picked ? 15 : 11,
            itemStyle: {
              color: mouseColor(p.mouse),
              opacity: selection.session && !picked ? 0.22 : 0.92,
              borderColor: picked ? colors.ink : '#fff',
              borderWidth: picked ? 2 : 1.2,
            },
            tooltip: { formatter: () => tip(p.mouse + ' · ' + p.session.slice(0, 10), shared(p)) },
          }
        }),
      },
    ],
  }
}

export const options = { heatmap, boxes, composition, scatter }
export type ChartName = keyof typeof options
