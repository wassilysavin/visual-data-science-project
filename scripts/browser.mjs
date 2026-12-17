import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'

const { sessions, effects, excluded } = JSON.parse(
  await readFile(new URL('../data/dashboard.json', import.meta.url), 'utf8'),
)
const all = sessions.flatMap((s) => s.trials)
const mice = Map.groupBy(sessions, (s) => s.mouse)
const pairs = Map.groupBy(all, ([l, r]) => l + '/' + r)
const gaps = Map.groupBy(all, ([l, r]) => Math.abs(l - r))
const correct = ([l, r, choice]) => choice === (l > r ? 'L' : 'R')
const times = (rows) =>
  rows
    .map((row) => row[3])
    .filter(Number.isFinite)
    .sort((a, b) => a - b)
const fmt = (n) => n.toLocaleString('en-US')
const pct = (n, total, digits = 1) => ((100 * n) / total).toFixed(digits) + '%'

function quantile(sorted, p) {
  if (!sorted.length) return '—'
  const pos = (sorted.length - 1) * p
  const lo = sorted[Math.floor(pos)]
  const value = lo + (sorted[Math.ceil(pos)] - lo) * (pos % 1)
  return Number(value.toFixed(1)) + ' ms'
}

const output = process.env.VERIFICATION_DIR
const lines = []
function log(message) {
  lines.push(message)
  console.log(message)
}
if (output) await mkdir(output, { recursive: true })
const target = process.argv[2]
const server = target
  ? null
  : await preview({
      base: '/visual-data-science-project/',
      preview: { host: '127.0.0.1', port: 4192, open: false },
    })
const url = target || server.resolvedUrls.local[0]
let browser
try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (!r.ok() && r.status() !== 304) errors.push(r.status() + ' ' + r.url())
  })
  page.on('request', (r) => {
    if (!r.url().startsWith(url)) errors.push(r.url())
  })
  page.setDefaultTimeout(10000)
  await page.goto(url)
  await page.getByTestId('trial-count').waitFor()
  await page.locator('.brand img').evaluate((img) => img.decode())
  await page.evaluate(() => document.fonts.ready)
  const mouse = page.getByTestId('mouse-filter')
  const session = page.getByLabel('Session', { exact: true })
  const contrast = page.getByLabel('Contrast', { exact: true })

  async function check(rows) {
    const n = rows.length
    const hits = rows.filter(correct).length
    const omitted = rows.filter((row) => row[2] === 'N').length
    const wrong = n - hits - omitted
    const rt = times(rows)
    await page.waitForFunction(
      (value) => document.querySelector('[data-testid=trial-count]')?.textContent === value,
      fmt(n),
    )
    assert.deepEqual(await page.locator('.metrics dd strong').allTextContents(), [
      fmt(n),
      pct(hits, n),
      pct(wrong, n),
      pct(omitted, n),
      quantile(rt, 0.5),
    ])
    assert.deepEqual((await page.locator('.metrics dd span').allTextContents()).slice(1), [
      fmt(hits) + ' correct',
      fmt(wrong) + ' trials',
      fmt(omitted) + ' trials',
      fmt(rt.length) + ' timed',
    ])
  }
  async function reset() {
    await page.getByTestId('reset').click()
    await check(all)
  }

  await check(all)
  log('Browser ' + browser.version() + ' · ' + fmt(all.length) + ' trials')
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 })
    await page.waitForFunction(() => {
      const plots = [...document.querySelectorAll('[data-chart] svg')]
      return (
        plots.length === 4 &&
        plots.every((plot) => {
          const panel = plot.closest('[data-chart]')
          return plot.clientHeight > 120 && Math.abs(plot.clientWidth - panel.clientWidth) < 2
        })
      )
    })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    if (output && width === 390) {
      await page.screenshot({ path: join(output, 'dashboard-mobile.png'), fullPage: true })
    }
    if (width === 390) {
      const [name, group] = mice.entries().next().value
      await mouse.selectOption(name)
      await check(group.flatMap((s) => s.trials))
      await reset()
      await page.getByText('Methods', { exact: true }).click()
      const dialog = page.locator('dialog[open]')
      await dialog.waitFor()
      assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth))
      await dialog.getByRole('button', { name: 'Close' }).click()
    }
    log(width + 'px · four charts, no horizontal scroll')
  }
  for (const [width, height] of [
    [1920, 1080],
    [1280, 720],
    [1366, 768],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(() => {
      const charts = [...document.querySelectorAll('[data-chart] svg')]
      return (
        charts.length === 4 &&
        charts.every((s) => {
          const rect = s.getBoundingClientRect()
          return (
            s.querySelector('path') &&
            rect.height > 100 &&
            rect.bottom < innerHeight &&
            Math.abs(s.clientWidth - s.closest('[data-chart]').clientWidth) < 2
          )
        })
      )
    })
    assert.deepEqual(
      await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
      ]),
      [width, height],
    )
    const size = width + 'x' + height
    if (output && width !== 1280) await page.screenshot({ path: join(output, 'dashboard-' + size + '.png') })
    log(size + ' · four charts, no scroll')
  }

  for (const [name, group] of mice) {
    await mouse.selectOption(name)
    await check(group.flatMap((s) => s.trials))
    const options = await session.locator('option').evaluateAll((nodes) => nodes.map((n) => n.value))
    assert.deepEqual(options.sort(), ['', ...group.map((s) => s.id)].sort())
  }
  await reset()
  for (const { id, trials } of sessions) {
    await session.selectOption(id)
    await check(trials)
  }
  await reset()
  for (const [key, rows] of [...pairs, ...gaps]) {
    await contrast.selectOption(String(key))
    await check(rows)
  }
  await reset()
  log(
    `Scorecards matched for ${mice.size} mice, ${sessions.length} sessions, ${pairs.size} pairs and ${gaps.size} gaps`,
  )
  for (const [high, low] of [effects.easy, effects.hard]) {
    const button = page.getByRole('button', { name: `Compare ${high}% and ${low}% contrast` })
    await button.click()
    await check(all.filter(([l, r]) => (l === high && r === low) || (l === low && r === high)))
    await button.click()
    await check(all)
  }

  async function accuracyLabel(chart, groups, digits) {
    const plot = page.locator(`[data-chart=${chart}] svg`)
    await plot.locator('text').first().waitFor()
    for (const rows of groups.values()) {
      const label = plot.getByText(pct(rows.filter(correct).length, rows.length, digits), { exact: true })
      if ((await label.count()) === 1) return [label, rows]
    }
    assert.fail('No unique accuracy label in ' + chart)
  }
  const [cell, pair] = await accuracyLabel('heatmap', pairs, 1)
  const [[left, right]] = pair
  await cell.hover()
  await page.getByText(`Left ${left}% · Right ${right}%`, { exact: true }).waitFor()
  await cell.click()
  await check(pair)
  await cell.click()
  await check(all)
  const [bar, group] = await accuracyLabel('composition', gaps, 0)
  await bar.click()
  await check(group)
  await reset()

  async function edgeMark(selector, side) {
    const marks = page.locator(selector)
    await marks.first().waitFor()
    const index = await marks.evaluateAll((nodes, edge) => {
      const xs = nodes.map((node) => node.getBoundingClientRect()[edge])
      return xs.indexOf(edge === 'left' ? Math.min(...xs) : Math.max(...xs))
    }, side)
    return marks.nth(index)
  }
  // ECharts draws a closed box followed by the whiskers and median.
  const box = await edgeMark('[data-chart=boxes] svg path[d*="ZM"]', 'left')
  const gap = Math.min(...gaps.keys())
  const rt = times(gaps.get(gap).filter(correct))
  const bounds = await box.boundingBox()
  const x = bounds.x + bounds.width / 2
  const y = bounds.y + bounds.height / 2
  await page.mouse.move(x, y)
  const title = page.getByText(`Correct · ${gap} pp gap`, { exact: true })
  await title.waitFor()
  const tip = (await title.locator('..').innerText()).replace(/\s+/g, ' ')
  const q = (p) => quantile(rt, p)
  assert.ok(tip.includes(`Median ${q(0.5)} · n = ${fmt(rt.length)}`), tip)
  assert.ok(tip.includes(`${q(0.25)} – ${q(0.75)}`) && tip.includes(`${q(0.1)} – ${q(0.9)}`), tip)
  await page.mouse.click(x, y)
  await check(gaps.get(gap))
  await reset()
  const dot = await edgeMark('[data-chart=scatter] svg :is(circle, path[d*="A"])', 'right')
  await dot.click()
  const selected = await session.inputValue()
  await check(sessions.find((s) => s.id === selected).trials)
  await reset()
  log('Both arms, all four chart interactions and box quantiles matched')

  const expand = page.getByRole('button', { name: /^Expand / })
  assert.equal(await expand.count(), 4)
  for (const button of await expand.all()) {
    await button.click()
    await page.locator('dialog [data-chart] svg').waitFor()
    if (await page.locator('dialog [data-chart=scatter]').count()) {
      const plot = page.locator('dialog [data-chart=scatter]')
      const range = await plot.locator('svg text').allTextContents()
      await plot.hover()
      await page.mouse.wheel(0, -180)
      await page.waitForFunction((old) => {
        const labels = Array.from(
          document.querySelectorAll('dialog [data-chart=scatter] svg text'),
          (t) => t.textContent,
        )
        return labels.join('|') !== old.join('|')
      }, range)
    }
    await page.keyboard.press('Escape')
    await page.locator('dialog').waitFor({ state: 'hidden' })
  }
  await page.getByText('Methods', { exact: true }).click()
  await page.locator('dialog tbody').waitFor()
  assert.equal(await page.locator('dialog tbody tr').count(), 4)
  const methods = await page.locator('dialog').innerText()
  for (const n of Object.values(excluded)) assert.ok(methods.includes(fmt(n)))
  await page.keyboard.press('Escape')
  await page.locator('dialog').waitFor({ state: 'hidden' })
  const first = [...mice.keys()].sort()[0]
  await mouse.press(first[0].toLowerCase())
  assert.equal(await mouse.inputValue(), first)
  await check(mice.get(first).flatMap((s) => s.trials))
  await reset()
  assert.deepEqual(errors, [])
  log('Dialogs, zoom, keyboard, reset and same-site resources passed')
} catch (error) {
  lines.push(error.stack)
  throw error
} finally {
  await browser?.close()
  await server?.close()
  if (output) await writeFile(join(output, 'browser.log'), lines.join('\n') + '\n')
}
