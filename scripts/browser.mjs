import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { preview } from 'vite'

const data = JSON.parse(await readFile(new URL('../reports/results.json', import.meta.url), 'utf8'))
const server = await preview({ preview: { host: '127.0.0.1', port: 4192, open: false } })
let browser
try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (!r.ok() && r.status() !== 304) errors.push(r.status() + ' ' + r.url()) })
  page.on('request', r => { if (!r.url().startsWith(server.resolvedUrls.local[0])) errors.push(r.url()) })
  page.setDefaultTimeout(5000)
  await page.goto(server.resolvedUrls.local[0])
  await page.evaluate(() => document.fonts.ready)
  const count = n => page.waitForFunction(value =>
    document.querySelector('[data-testid=trial-count]')?.textContent === value, n.toLocaleString('en-US'))
  const reset = async () => {
    await page.getByTestId('reset').click()
    await count(data.overall.n)
  }
  for (const [width, height] of [[1920,1080], [1280,720], [1366,768]]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(() => {
      const charts = [...document.querySelectorAll('[data-chart] svg')]
      return charts.length === 4 && charts.every(s => {
        const rect = s.getBoundingClientRect()
        return s.querySelector('path') && rect.height > 100 && rect.bottom < innerHeight &&
          Math.abs(s.clientWidth - s.closest('[data-chart]').clientWidth) < 2
      })
    })
    assert.deepEqual(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]), [width, height])
    console.log(width, height, 'four charts, no scroll')
  }
  const mouse = page.getByTestId('mouse-filter')
  const session = page.getByLabel('Session', { exact: true })
  const contrast = page.getByLabel('Contrast', { exact: true })
  for (const row of data.by_mouse) {
    await mouse.selectOption(row.mouse)
    await count(row.n)
    assert.equal(await session.locator('option').count(), data.by_session.filter(s => s.mouse === row.mouse).length + 1)
  }
  await reset()
  for (const row of data.by_session) {
    await session.selectOption(row.session)
    await count(row.n)
  }
  await reset()
  for (const row of data.by_contrast) {
    await contrast.selectOption(row.left + '/' + row.right)
    await count(row.n)
  }
  await reset()
  console.log('All mice, sessions and contrast pairs matched')
  for (const [value, arm] of [[25, 'easy'], [50, 'hard']]) {
    const button = page.getByRole('button', { name: 'Compare 100% and ' + value + '% contrast' })
    await button.click()
    await count(data.primary.pooled[arm].n)
    await button.click()
    await count(data.overall.n)
  }
  const heat = page.locator('[data-chart=heatmap] svg')
  const cell = heat.getByText('75.2%', { exact: true })
  await cell.hover()
  await page.getByText('Left 100% · Right 0%', { exact: true }).waitFor()
  await cell.click()
  await count(data.by_contrast.find(t => t.left === 100 && t.right === 0).n)
  await cell.click()
  await count(data.overall.n)
  await page.locator('[data-chart=composition] svg').getByText('64%', { exact: true }).click()
  await count(data.by_gap.find(t => t.gap === 25).n)
  await reset()
  const box = page.locator('[data-chart=boxes] svg path').filter({ visible: true })
  const boxIndex = await box.evaluateAll(paths => paths.findIndex(p => p.getAttribute('fill') === '#a0ded3'))
  assert.ok(boxIndex >= 0)
  await box.nth(boxIndex).click()
  await count(data.by_gap[0].n)
  await reset()
  const dots = page.locator('[data-chart=scatter] svg path[fill-opacity="0.92"]')
  const outermost = await dots.evaluateAll(nodes => {
    const x = nodes.map(node => node.getBoundingClientRect().right)
    return x.indexOf(Math.max(...x))
  })
  assert.ok(outermost >= 0)
  await dots.nth(outermost).click()
  const selected = await session.inputValue()
  await count(data.by_session.find(t => t.session === selected).n)
  await reset()
  console.log('Both arms and all four chart interactions passed')
  for (const button of await page.getByRole('button', { name: /^Expand / }).all()) {
    await button.click()
    await page.locator('dialog [data-chart] svg').waitFor()
    if (await page.locator('dialog [data-chart=scatter]').count()) {
      const plot = page.locator('dialog [data-chart=scatter]')
      const range = await plot.locator('svg text').allTextContents()
      await plot.hover()
      await page.mouse.wheel(0, -180)
      await page.waitForFunction(old => {
        const labels = Array.from(document.querySelectorAll('dialog [data-chart=scatter] svg text'), t => t.textContent)
        return labels.join('|') !== old.join('|')
      }, range)
    }
    await page.keyboard.press('Escape')
    await page.locator('dialog').waitFor({ state: 'hidden' })
  }
  await page.getByText('Methods', { exact: true }).click()
  assert.equal(await page.locator('dialog tbody tr').count(), 4)
  await page.keyboard.press('Escape')
  await page.locator('dialog').waitFor({ state: 'hidden' })
  await mouse.focus()
  await page.keyboard.press('c')
  await count(data.by_mouse[0].n)
  await reset()
  assert.deepEqual(errors, [])
  console.log('Dialogs, keyboard, reset and local-only resources passed on', browser.version())
} finally {
  await browser?.close()
  await server.close()
}
