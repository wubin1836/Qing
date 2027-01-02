'use strict'
// Headless QA using synthetic daily reports and local assets. No live admin login.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright')
const day=(n,versions)=>({pv:8,uv:4,ips:3,requests:12,downloads:n,platform:{},sources:{},pages:{},patches:n===3?{'1.2.1 → 1.2.2':{'win32-x64':2,bytes:1048576,saved:4194304}}:{},delivery:{},acquisition:{},releases:versions})
const sample={asof:new Date().toISOString(),github:{daily:{}},days:{
 '2027-01-02':day(3,{'1.2.1':{'darwin-arm64':1,'win32-x64':1,assembled:1,partial:2},'1.2.0':{'darwin-x64':1}}),
 '2027-01-01':day(2,{'1.2.0':{'darwin-x64':2}}),
 '2026-12-31':day(4),
}}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
 try{
  for(const width of [320,390,900,1440]){
   const p=await b.newPage({viewport:{width,height:880}}),errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.route('**/*',r=>{
    const name=new URL(r.request().url()).pathname.split('/').at(-1)
    if(name==='stats.json')return r.fulfill({json:sample})
    if(name==='urls.txt')return r.fulfill({body:'https://dive.infimind.com/'})
    if(name==='brand.webp')return r.fulfill({path:'website/assets/brand.webp'})
    if(!['','admin.css','admin.js'].includes(name))return r.abort()
    return r.fulfill({path:'analytics/'+(name||'index.html')})
   })
   await p.goto('https://qing.test/admin/')
   const first=p.locator('#buildTable tbody tr').first().locator('td')
   await first.first().waitFor()
   assert.deepEqual(await first.allTextContents(),['1.2.1','2','40.0%','1','0','1','1','2'])
   assert.match(await p.locator('#buildDates').innerText(),/4 次缺少/)
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   assert.deepEqual(await p.locator('#patchTable tbody td').allTextContents(),['1.2.1 → 1.2.2','2','0','0','2','1.00 MiB','4.00 MiB'])
   const pending=p.waitForEvent('download')
   await p.locator('#exportPatches').click()
   const patchFile=await pending
   assert(fs.readFileSync(await patchFile.path(),'utf8').includes('2027-01-02,1.2.1 → 1.2.2,2,0,0,2,1.00 MiB,4.00 MiB'))
   await patchFile.delete()
   await p.locator('#builds').scrollIntoViewIfNeeded()
   await p.locator('#days button').first().click()
   assert.equal(await first.nth(2).textContent(),'66.7%')
   const event=p.waitForEvent('download')
   await p.locator('#exportBuilds').click()
   const dl=await event
   const csv=fs.readFileSync(await dl.path(),'utf8')
   assert(csv.includes('2027-01-02,1.2.1,2,66.7%,1,0,1,1,2')&&!csv.includes('2027-01-01'))
   await dl.delete()
   await p.locator('#days button').last().click()
   assert(await p.locator('#exportBuilds').isDisabled())
   assert(await p.locator('#exportPatches').isDisabled())
   await p.locator('#span').selectOption('yesterday')
   assert.equal(await first.nth(2).textContent(),'100.0%')
   assert.deepEqual(errors,[])
   console.log('Version stats, dates, fallback, CSV, layout OK',width)
   await p.close()
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
