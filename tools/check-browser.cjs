'use strict'
// Optional smoke tests for a local static build. No signed-in browser or API key.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base=process.argv[2]||'http://127.0.0.1:8000'
async function verify(browser,width,locale){
 const phone=width<600
 const page=await browser.newPage({viewport:{width,height:860},userAgent:phone?'QingQA/1.2 iPhone Mobile':'QingQA/1.2',hasTouch:phone})
 const problems=[]
 page.setDefaultTimeout(9000)
 page.on('pageerror',e=>problems.push(e.message))
 page.on('download',()=>problems.push('Unexpected download'))
 await page.route('**/*',r=>{
  const url=new URL(r.request().url())
  if(url.origin!==new URL(base).origin)return r.abort()
  if(url.pathname.includes('/downloads/')||r.request().method()!=='GET')problems.push('Unexpected request: '+url.pathname)
  return r.continue()
 })
 // Never overwrite a developer's clipboard. Exercise both browser permission paths.
 await page.addInitScript(deny=>{
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{
   if(deny)throw Error('denied')
   window.testCopy=s
  }}})
 },width===320)
 const $=s=>page.locator(s)
 const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),page.url()+' overflow at '+width)
 const prefix=base+'/'+locale
 try{
  await page.goto(prefix,{waitUntil:'domcontentloaded'})
  await fit()
  assert.equal(await $('.hero .primary').getAttribute('href'),'/'+locale+'download/')
  assert.equal(await $('a[download][href^="/downloads/Qing-"]').count(),phone?0:6)
  if(phone){
   await $('#menu').click()
   await page.keyboard.press('Escape')
   assert.equal(await $('#menu').getAttribute('aria-expanded'),'false')
   assert(await $('#menu').evaluate(b=>b===document.activeElement))
   await $('.platforms a').first().click()
  }else await $('.hero .primary').click()
  await page.waitForURL(prefix+'download/')
  await fit()
  assert.equal(await $('.desktop-pass').isVisible(),phone)
  if(phone){
   await $('[data-copy-link]').click()
   const val=width===320?await $('.desktop-pass input:visible').inputValue():await page.evaluate(()=>window.testCopy)
   assert.equal(val,'https://dive.infimind.com/'+locale+'download/')
   await fit()
  }
  const field=$('#check-hash input'),status=$('#check-hash output')
  const hash=await $('.editions article code').first().textContent()
  const name=new URL(await $('.package').first().evaluate(el=>el.href)).pathname.split('/').pop()
  for(const [value,result] of [[hash,'ok'],[hash+'  '+name,'ok'],[hash+' '+name.replace('arm64','x64'),'warn'],[hash+' '+hash,'warn'],['1'+hash,'warn'],[hash.slice(0,63),'warn']]){
   await field.fill(value)
   assert.equal(await status.getAttribute('data-status'),result)
  }
  await $('#verify summary').click()
  await $('.copy-command').first().click()
  const copied=await page.evaluate(()=>window.testCopy||getSelection().toString())
  assert.equal(copied,'shasum -a 256 '+name)
  await fit()
  await page.goto(prefix+'help/chrome-voice-control/?utm_source=github-readme#try',{waitUntil:'domcontentloaded'})
  await $('#try .try-grid').waitFor()
  const pos=()=>$('#position').textContent(),down=$('[data-command]').first(),up=$('[data-command]').nth(1)
  assert.equal(await pos(),'3–6 / 10')
  await down.click()
  assert.equal(await pos(),'4–7 / 10')
  await up.click()
  assert.equal(await pos(),'3–6 / 10')
  assert.match(await $('#trial-state').innerText(),locale?/Canceled 2/:/已取消 2 步/)
  assert(await page.evaluate(()=>document.getElementById('sample-rows').clientWidth > document.querySelector('.sample-list').clientWidth*.75),'sample table is compressed')
  if(process.env.QING_SHOTS){
   await page.evaluate(()=>document.getElementById('try').scrollIntoView({block:'start',behavior:'instant'}))
   await page.waitForTimeout(350)
   await $('#try').screenshot({path:process.env.QING_SHOTS+'/try-'+(locale?'en':'zh')+width+'.jpg'})
  }
  await $('#try summary').click()
  const type=async text=>{await $('#phrase').fill(text);await $('#phrase').press('Enter')}
  await type('向上滚动两次')
  await page.keyboard.press('Escape')
  assert.equal(await pos(),'2–5 / 10')
  await type('点击数据，然后点击筛选')
  await type('向下滚动吗')
  assert.equal(await pos(),'2–5 / 10')
  await fit()
  await down.click()
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
  assert.equal(await $('#try').getAttribute('data-running'),null)
  await $('#reset-trial').click()
  await down.click()
  await up.click()
  await page.waitForTimeout(2400)
  assert.equal(await pos(),'3–6 / 10','a canceled step ran later')
  await type('先停一下')
  await $('#reset-trial').click()
  assert.equal(await $('#phrase').inputValue(),'')
  await $('[data-seek="18"]').click()
  assert.match(page.url(),/utm_source=github-readme&t=18#player/)
  await page.goto(prefix+'help/lab/',{waitUntil:'domcontentloaded'})
  const rows=()=>$('progress').evaluateAll(all=>all.map(el=>el.value))
  const before=await rows()
  assert.equal(before.length,35)
  await $('#lab-data').click()
  await $('#lab-filter').click()
  assert.deepEqual(await rows(),before.filter(v=>v>50))
  assert.deepEqual(problems,[])
  console.log('Passed',locale||'zh',width)
 }finally{await page.close()}
}
;(async()=>{
 const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true})
 try{
  for(const width of [320,390,1390])await Promise.all(['','en/'].map(lang=>verify(browser,width,lang)))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
