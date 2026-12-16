import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' })
try {
  const context = await browser.newContext({ offline: true, viewport: { width: 1366, height: 768 } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()) })
  page.setDefaultTimeout(5000)
  await page.goto(pathToFileURL('outputs/VisualDecisions.html').href)
  await page.waitForFunction(() => document.querySelectorAll('[data-chart] svg').length === 4)
  await page.evaluate(() => document.fonts.ready)
  const count = page.getByTestId('trial-count')
  assert.equal(await count.textContent(), '6,729')
  assert.equal(await page.locator('.brand img').evaluate(e => e.naturalWidth > 0), true)
  await page.getByLabel('Contrast', { exact: true }).selectOption('100~50')
  assert.equal(await count.textContent(), '617')
  await page.getByTestId('reset').click()
  assert.equal(await count.textContent(), '6,729')
  assert.deepEqual(errors, [])
  console.log('Offline preview passed')
} finally {
  await browser.close()
}
