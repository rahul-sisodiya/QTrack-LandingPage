import { chromium } from 'playwright'

const base = process.env.QTRACK_URL || 'http://127.0.0.1:5174/'
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
})

try {
  for (const [name, width, height] of [['desktop', 1440, 900], ['mobile viewport', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height } })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(base)
    await page.waitForSelector('.render.ready')
    await page.waitForTimeout(1200)
    const pacing = await page.evaluate(async () => {
      const top = document.documentElement.scrollHeight - innerHeight
      const duration = 10000
      const durations = []
      await new Promise(resolve => {
        let start
        let previous
        const sample = now => {
          start ??= now
          if (previous !== undefined) durations.push(now - previous)
          previous = now
          const progress = Math.min((now - start) / duration, 1)
          scrollTo({ top: top * progress, behavior: 'instant' })
          if (progress < 1) requestAnimationFrame(sample)
          else resolve()
        }
        requestAnimationFrame(sample)
      })
      const sorted = [...durations].sort((a, b) => a - b)
      const average = durations.reduce((sum, sample) => sum + sample, 0) / durations.length
      return {
        fps: Math.round(1000 / average),
        p95Milliseconds: Number(sorted[Math.floor(sorted.length * .95)].toFixed(1)),
        framesOver33ms: durations.filter(duration => duration > 33.4).length,
        frames: durations.length,
      }
    })
    console.log(name, pacing, errors.length ? errors : 'No page errors')
    if (errors.length) process.exitCode = 1
    await page.close()
  }
} finally { await browser.close() }
