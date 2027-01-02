'use strict'
// Pass the official previous and current distribution folders. No API keys.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),http=require('node:http')
const {createHash}=require('node:crypto')
const {chromium}=require('playwright')
const root=path.resolve(__dirname,'../website'),[older,dist]=process.argv.slice(2)
const version=require('../app/package.json').version
const from=process.argv.slice(4).find(s=>/^--from=\d+\.\d+\.\d+$/.test(s))
const {updates,previous}=require('./releases/'+version+(from?'.from-'+from.slice(7):'')+'.upgrade.json')
const manifest=require('./releases/'+version+'.json')
const live=process.argv.includes('--production')
let corrupt=false
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://test').pathname
 if(req.method!=='GET'){res.writeHead(405);return res.end()}
 if(u.startsWith('/downloads/')){
  const file=Object.values(updates).find(a=>'/downloads/'+a.name===u)
  if(!file){res.writeHead(404);return res.end()}
  const buf=fs.readFileSync(path.join(dist,file.name))
  if(corrupt)buf[10]^=1
  return res.end(buf)
 }
 const f=path.resolve(root,'.'+u+(u.endsWith('/')?'index.html':''))
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)){res.writeHead(404);return res.end()}
 const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp'}
 res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream',
  'Content-Security-Policy':"default-src 'self'; connect-src http://"+req.headers.host+"/downloads/"})
 fs.createReadStream(f).pipe(res)
})
async function run(){
 assert(older&&dist,'Supply older and current dist folders')
 if(!live)await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const base=live?'https://dive.infimind.com':'http://127.0.0.1:'+server.address().port
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-gpu']})
 try{
  const page=await browser.newPage({viewport:{width:1280,height:904},userAgent:'QingQA/'+version})
  const errors=[],requests=[]
  page.setDefaultTimeout(180000)
  page.on('pageerror',err=>errors.push(err.message))
  page.on('request',r=>{
   if(!r.url().startsWith('http'))return
   const u=new URL(r.url())
   if(u.origin!==base||r.method()!=='GET'||r.postData())errors.push('unexpected '+u.origin+u.pathname)
   if(u.pathname.startsWith('/downloads/'))requests.push(u.pathname)
  })
  const $=s=>page.locator('#quickUpdate '+s)
  const input=$('input'),save=$('a'),status=$('output')
  const ready=async lang=>{
   await page.goto(base+'/'+lang+'download/',{waitUntil:'domcontentloaded'})
   await $('[data-pick]').waitFor()
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  const failed=async()=>{
   await page.waitForFunction(()=>!document.querySelector('#quickUpdate [data-pick]').disabled)
   assert(await save.isHidden())
   assert((await status.innerText()).length>5)
   assert.doesNotMatch(await status.innerText(),/undefined|null/)
  }
  await ready('')
  const config=JSON.parse(await page.locator('#quickUpdate').getAttribute('data-config'))
  for(const base of Object.values(config.updates)){
   assert(!base.baseBlocks)
   assert.match(base.baseRoot,/^[a-f0-9]{64}$/)
  }
  if(process.env.QING_SHOTS)await page.screenshot({path:process.env.QING_SHOTS+'/upgrade.png'})
  const old=arch=>path.resolve(older,'Qing-'+previous+'-'+arch+'.zip')
  const first=Object.keys(updates)[0]
  await input.setInputFiles({name:'other.zip',mimeType:'application/zip',buffer:Buffer.from('other')})
  await failed()
  assert.equal(requests.length,0)
  if(!live){
   const os=require('node:os')
   const dir=fs.mkdtempSync(path.join(os.tmpdir(),'qing-old-'))
   try{
    const bad=path.join(dir,'corrupt.zip')
    fs.writeFileSync(bad,'');fs.truncateSync(bad,fs.statSync(old(first)).size)
    await input.setInputFiles(bad)
    await failed()
    assert.equal(requests.length,0)
   }finally{fs.rmSync(dir,{recursive:true,force:true})}
   await page.evaluate(()=>{const input=document.querySelector('#quickUpdate input');input.addEventListener('change',()=>document.querySelector('#quickUpdate [data-stop]').click(),{once:true})})
   await input.setInputFiles(old(first))
   assert(await save.isHidden())
   assert.equal(requests.length,0)
   corrupt=true
   await input.setInputFiles(old(first))
   await failed()
   assert.equal(requests.length,1)
   assert.match(await status.innerText(),/失败/)
   corrupt=false
   console.log('Invalid old file, corrupt bytes, cancellation and corrupt patch rejected')
  }
  for(const [arch,spec] of Object.entries(updates)){
   await ready(arch==='darwin-x64'?'en/':'')
   requests.length=0
   const now=Date.now()
   await input.setInputFiles(old(arch))
   await page.waitForFunction(()=>!document.querySelector('#quickUpdate [data-pick]').disabled)
   assert(await save.isVisible(),await status.innerText())
   assert.deepEqual(requests,['/downloads/'+spec.name])
   if(process.env.QING_SHOTS)await page.screenshot({path:process.env.QING_SHOTS+'/upgrade-'+arch+'.png'})
   const event=page.waitForEvent('download')
   await save.click()
   const file=await event
   assert.equal(file.suggestedFilename(),'Qing-'+version+'-'+arch+'.zip')
   const h=createHash('sha256')
   for await(const buf of await file.createReadStream())h.update(buf)
   assert.equal(h.digest('hex'),manifest[arch].sha256)
   await file.delete()
   console.log(arch,spec.bytes,'patch bytes',manifest[arch].bytes,'saved ZIP bytes',Date.now()-now,'ms SHA-256 OK')
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e.message?.slice(0,380));process.exitCode=1}).finally(()=>server.close())
