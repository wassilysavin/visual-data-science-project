import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { chromium } from 'playwright'

const exe = resolve(process.argv[2] ?? 'release/VisualDecisions.exe')
const output = dirname(exe)
const profile = await mkdtemp(join(tmpdir(), 'VisualDecisions-'))
const report = []
function record(message) {
  console.log(message)
  report.push(message)
}

const listener = createServer()
await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve))
const { port } = listener.address()
await new Promise(resolve => listener.close(resolve))
const endpoint = 'http://127.0.0.1:' + port
const app = spawn(exe, ['--smoke', String(port)], {
  cwd: profile,
  stdio: 'inherit',
})

async function connect() {
  const deadline = Date.now() + 45_000
  let targets = []
  while (Date.now() < deadline) {
    assert.equal(app.exitCode, null, 'Application exited during startup')
    targets = await fetch(endpoint + '/json/list', { signal: AbortSignal.timeout(2000) })
      .then(r => r.json()).catch(() => [])
    if (targets.some(t => t.type === 'page' && t.url.includes('wails.localhost'))) {
      return chromium.connectOverCDP(endpoint, { timeout: 15_000 })
    }
    await sleep(250)
  }
  throw new Error('WebView2 did not load the dashboard: ' + JSON.stringify(targets.map(t => t.url)))
}

async function capture(page, session, width, height) {
  await session.send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 1, mobile: false,
  })
  await page.waitForFunction(([w, h]) => {
    const charts = [...document.querySelectorAll('[data-chart]')]
    return innerWidth === w && innerHeight === h && charts.length === 4 &&
      charts.every(chart => [...chart.querySelectorAll('svg')].some(svg => {
        const box = svg.getBoundingClientRect()
        return box.width > 100 && box.height > 60 && svg.querySelector('path') &&
          Math.abs(box.width - chart.clientWidth) <= 1 && Math.abs(box.height - chart.clientHeight) <= 1 &&
          box.top >= -1 && box.left >= -1 && box.bottom <= h + 1 && box.right <= w + 1
      }))
  }, [width, height])
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  const overflow = await page.evaluate(() => ({
    x: document.documentElement.scrollWidth - innerWidth,
    y: document.documentElement.scrollHeight - innerHeight,
  }))
  assert.ok(overflow.x <= 1 && overflow.y <= 1, 'Page scrolls ' + JSON.stringify(overflow))
  const { data } = await session.send('Page.captureScreenshot', {
    format: 'png', captureBeyondViewport: true,
    clip: { x: 0, y: 0, width, height, scale: 1 },
  })
  const png = Buffer.from(data, 'base64')
  assert.equal(png.readUInt32BE(16), width)
  assert.equal(png.readUInt32BE(20), height)
  const size = width + 'x' + height
  await writeFile(join(output, 'dashboard-' + size + '.png'), png)
  record(size + ' | 4 visible SVG charts, no scroll')
}

let browser
try {
  browser = await connect()
  const page = browser.contexts().flatMap(c => c.pages()).find(p => p.url().includes('wails.localhost'))
  assert.ok(page, 'Dashboard not loaded from embedded assets')
  page.setDefaultTimeout(20_000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const origin = new URL(page.url()).origin
  const external = new Set()
  function checkResource(url) {
    if (/^https?:/.test(url) && new URL(url).origin !== origin) external.add(url)
  }
  page.on('request', r => checkResource(r.url()))
  const session = await page.context().newCDPSession(page)
  const mouse = page.getByTestId('mouse-filter')
  await mouse.waitFor()
  assert.equal(await page.title(), 'Visual Decisions')
  record('Commit ' + (process.env.GITHUB_SHA ?? 'local') + ' | WebView2 ' + browser.version())
  await capture(page, session, 1366, 768)
  await capture(page, session, 1920, 1080)

  const { rows } = JSON.parse(await readFile(new URL('../data/trials.json', import.meta.url), 'utf8'))
  const trials = rows.filter(r => r[3] !== r[4])
  const checkCount = async n => page.waitForFunction(expected => {
    const text = document.querySelector('[data-testid="trial-count"]').textContent
    return Number(text.replace(/\D/g, '')) === expected
  }, n)
  await checkCount(trials.length)
  const [name] = await mouse.selectOption({ index: 1 })
  const subset = trials.filter(r => r[0] === name)
  assert.ok(subset.length > 0 && subset.length < trials.length)
  await checkCount(subset.length)
  await page.getByTestId('reset').click()
  await checkCount(trials.length)
  assert.equal(await mouse.evaluate(el => el.selectedIndex), 0)
  record('All ' + trials.length + ' | ' + name + ' ' + subset.length + ' | reset ' + trials.length)
  const resources = await page.evaluate(() => performance.getEntriesByType('resource').map(e => e.name))
  resources.forEach(checkResource)
  assert.deepEqual([...external], [], 'External resource requests')
  assert.deepEqual(errors, [], 'Uncaught JavaScript errors')
  record('No external dashboard requests or uncaught errors')
  await writeFile(join(output, 'smoke.log'), report.join('\n') + '\n')
} finally {
  await browser?.close()
  if (app.exitCode === null) app.kill()
}
