import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = process.env.QTRACK_URL || 'http://127.0.0.1:5174/'
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
})
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('request', request => {
    if (!request.url().startsWith(base)) errors.push(`External request: ${request.url()}`)
  })

  await page.goto(base + '?debug')
  await page.waitForSelector('.render.ready')
  const rail = page.getByRole('navigation', { name: 'Story chapters' })
  const menu = page.getByText('Chapters', { exact: true })
  await page.getByRole('link', { name: 'Begin the story' }).click()
  await page.waitForSelector('.chapter.crowd.active')
  await menu.focus()
  await page.keyboard.press('Enter')
  await rail.waitFor({ state: 'visible' })
  await page.keyboard.press('Escape')
  await rail.waitFor({ state: 'hidden' })
  await menu.click()
  await rail.getByRole('link', { name: 'The line', exact: true }).click()
  await page.waitForFunction(() => document.querySelector('.chapter.line.active'))
  await page.setViewportSize({ width: 1920, height: 1080 })
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 1920)
  await menu.click()
  await rail.getByRole('link', { name: 'The phone', exact: true }).click()
  await page.waitForFunction(() => document.querySelector('.chapter.phone.active'))
  await page.waitForTimeout(1150)
  const atRest = await page.evaluate(() => ({
    scroll: window.scrollY,
    action: Number(document.querySelector('.debug').dataset.actionTime),
  }))
  await page.waitForFunction(action => Number(document.querySelector('.debug').dataset.actionTime) > action + .06, atRest.action)
  assert.equal(await page.evaluate(() => window.scrollY), atRest.scroll)
  await page.setViewportSize({ width: 390, height: 844 })
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
  await page.getByRole('link', { name: 'Skip the animation' }).focus()
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.activeElement?.id === 'finale-title')
  assert.equal(await page.getByRole('link', { name: 'Take a token' }).getAttribute('href'), '/patient')
  assert.equal(await page.getByRole('link', { name: 'Register your clinic' }).getAttribute('href'), '/clinic')
  await page.close()

  const fallback = await browser.newPage({ viewport: { width: 360, height: 800 }, reducedMotion: 'reduce' })
  await fallback.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...options) {
      return type.startsWith('webgl') ? null : original.call(this, type, ...options)
    }
  })
  await fallback.goto(base+'?debug')
  await fallback.waitForSelector('.loader', { state: 'hidden' })
  assert.equal(await fallback.locator('canvas').count(), 0)
  assert.equal(await fallback.evaluate(() => document.documentElement.scrollWidth), 360)
  await fallback.getByRole('link', { name: 'Skip the animation' }).click()
  await fallback.waitForFunction(() => document.querySelector('.chapter.finale.active'))
  const image = await fallback.locator('.poster').evaluate(node => getComputedStyle(node).backgroundImage)
  const posterUrl = image.match(/url\("(.+)"\)/)?.[1]
  assert.ok(posterUrl?.endsWith('/night-mobile-finale.jpg'))
  assert.ok((await fallback.request.get(posterUrl)).ok())
  assert.deepEqual(errors, [])
  console.log('Passed the intro button, chapter menu, Escape, reverse scrolling, scene playback while stopped, keyboard skip and focus, CTA hrefs, 360–1920px layout, reduced-motion WebGL fallback and runtime request checks.')
} finally { await browser.close() }
