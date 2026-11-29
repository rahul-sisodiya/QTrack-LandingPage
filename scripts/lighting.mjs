import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const base = process.env.QTRACK_URL || 'http://127.0.0.1:5174/'
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
})
const screenshots = 'docs/screens/lighting'
const cases = [
  ['morning', '2026-11-29T01:30:00Z'],
  ['afternoon', '2026-11-29T07:30:00Z'],
  ['evening', '2026-11-29T13:00:00Z'],
  ['night', '2026-11-29T07:30:00Z'],
]

try {
  await mkdir(screenshots, { recursive:true })
  for (const [name,width,height] of [['desktop',1440,900],['mobile',390,844]]) {
    for (const [part,instant] of cases) {
      const page=await browser.newPage({viewport:{width,height},timezoneId:'Asia/Kolkata'})
      const exceptions=[]
      page.on('pageerror',error=>exceptions.push(error.message))
      await page.clock.setFixedTime(new Date(instant))
      const url = new URL(base)
      const defaultNight = part === 'night'
      if (!defaultNight) url.searchParams.set('lighting','auto')
      await page.goto(url.href)
      await page.waitForSelector('.render.ready')
      assert.equal(await page.locator('html').getAttribute('data-lighting'),part)
      await page.waitForTimeout(550)
      await page.screenshot({path:`${screenshots}/${part}-${name}.png`})
      if(part==='night'){
        await page.getByRole('link',{name:'Skip the animation'}).click()
        await page.waitForSelector('#finale .chapter.active')
        await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight))
        await page.waitForTimeout(850)
        await page.screenshot({path:`${screenshots}/night-finale-${name}.png`})
      }
      assert.deepEqual(exceptions,[])
      await page.close()
    }
    console.log(`${name}: three Auto presets and the Night default verified`)
  }
} finally { await browser.close() }
