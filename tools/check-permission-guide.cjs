'use strict'
// Load the shipped onboarding UI with synthetic permission states. Never
// touches the system permission list, clipboard, account or microphone.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const dir=path.resolve(process.argv[2]||path.join(__dirname,'../app'))
const src=file=>fs.readFileSync(path.join(dir,file),'utf8')
const version=JSON.parse(src('package.json')).version
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
 try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const html=src('index.html')
  const css=html.match(/<link rel="stylesheet"[^>]+>/g).join('')
  await page.setContent('<!doctype html><html lang="zh"><body><dialog id="welcome"></dialog><dialog id="modal"></dialog></body></html>')
  for(const [,file] of css.matchAll(/href="([^"]+)"/g))await page.addStyleTag({content:src(file)})
  await page.addScriptTag({content:`
   let profile={mac:true,packaged:true,version:${JSON.stringify(version)},accelerator:''}
   let phase=false,isCompact=false,modal=document.getElementById('modal')
   const calls=[],permissionFixture={screen:'denied',access:'denied',detail:'请检查权限。'}
   window.light={on(){},invoke:async(name,arg)=>{calls.push(name);return name==='permissions'?{...permissionFixture}:true}}
   ${src('icons.js')}
   ${src('ui.js').split('\n').slice(0,4).join('\n')}
   ${src('welcome.js')}
  `})
  await page.evaluate(()=>startWelcome())
  assert((await page.locator('.dragHint').innerText()).includes(version))
  for(const [width,height] of [[1160,780],[820,600]]){
   await page.setViewportSize({width,height})
   await page.locator('[data-setup="copyBundle"]').click()
   await page.waitForFunction(()=>document.querySelector('#setupStatus').innerText.includes('⇧⌘G'))
   await page.evaluate(()=>checkSetup())
   assert.match(await page.locator('#setupStatus').innerText(),/已复制/)
   assert(await page.locator('#welcome').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
   assert(await page.locator('.setupFootnote button').evaluateAll(bs=>bs.every(b=>b.clientWidth>=b.scrollWidth-1)))
   console.log(width,'px · version, path, passive recheck and layout OK')
  }
  await page.evaluate(async()=>{
   Object.assign(permissionFixture,{access:'granted',screen:'granted',detail:''})
   await checkSetup(true)
  })
  assert(await page.locator('.dragHint').isHidden())
  assert.equal(await page.locator('.permit.granted').count(),2)
  assert.equal(await page.evaluate(()=>calls.filter(n=>n==='copyBundle').length),2)
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
