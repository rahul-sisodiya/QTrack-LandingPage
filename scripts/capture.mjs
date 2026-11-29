import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
const initial = process.argv.includes('--sample')
const posters = process.argv.includes('--posters')
const refreshPosters = posters || process.argv.includes('--refresh-posters')
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: process.env.QTRACK_SOFTWARE_GL ? ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] : [],
})
const ids=['hero','crowd','phone','line','desk','doctor','trust','finale']
const only = new Set(process.argv.filter(arg => ids.includes(arg)))
const base=process.env.QTRACK_URL || 'http://127.0.0.1:5174/'
try {
  for (const [name,width,height] of [['desktop',1440,900],['mobile',390,844]]) {
    const page = await browser.newPage({ viewport:{width,height} })
    const errors=[]
    page.on('pageerror',e=>errors.push(e.stack))
    page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))errors.push(m.text())})
    const url = new URL(base)
    url.searchParams.set('debug', '')
    if (process.env.QTRACK_LIGHTING) url.searchParams.set('lighting', process.env.QTRACK_LIGHTING)
    await page.goto(url.href)
    await page.waitForSelector('.render.ready',{timeout:30000})
    if(posters) await page.addStyleTag({content:'.top,.veil,.skip,.chapter,.rail,.debug,.poster,.begin,.story-notification,.lighting-preview{opacity:0!important}'})
    else await page.addStyleTag({content:'.debug{opacity:0}'})
    if (refreshPosters) await mkdir('public/posters',{recursive:true})
    await mkdir(`docs/screens/${name}`,{recursive:true})
    for (const [index,id] of ids.entries()) {
      if (only.size && !only.has(id)) continue
      const stops=initial || posters ? [['middle',.5]] : [['start',.025],['middle',.5],['end',.94]]
      for (const [label,fraction] of stops) {
        await page.evaluate(({id,fraction})=>{
          const section=document.getElementById(id)
          const length=section.offsetHeight-(id==='finale'?innerHeight:0)
          window.scrollTo({top:section.offsetTop+length*fraction,behavior:'instant'})
        },{id,fraction})
        await page.waitForFunction(({index,fraction})=>Math.abs(Number(document.querySelector('.debug').dataset.time)-index-fraction)<.019,{index,fraction},{timeout:12000})
        await page.waitForTimeout(initial?175:500)
        if (!posters) await page.screenshot({path:`docs/screens/${name}/${index}-${id}-${label}.png`,timeout:30000})
        if (refreshPosters && label === 'middle') {
          const hide = await page.addStyleTag({content:'.top,.veil,.skip,.chapter,.rail,.debug,.poster,.begin,.story-notification,.lighting-preview{opacity:0!important}'})
          await page.screenshot({path:`public/posters/${process.env.QTRACK_LIGHTING==='night'&&(id==='hero'||id==='finale')?'night-':''}${name==='mobile'?'mobile-':''}${id}.jpg`,quality:88,timeout:30000})
          await hide.evaluate(node=>node.remove())
        }
        const stats=await page.locator('.debug').textContent()
        console.log(name,label,stats)
      }
    }
    console.log(name,'errors:',Array.from(new Set(errors)).slice(0,4))
    await page.close()
  }
} finally { await browser.close() }
