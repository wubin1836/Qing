'use strict'
// Exercise the published HTML, IndexedDB cache, range checks and final save.
// No API access. Pass a directory of release ZIPs to verify them in addition.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),http=require('node:http')
const {createHash}=require('node:crypto')
const site=path.resolve(__dirname,'../website'),chunk=4194304
const sha=b=>createHash('sha256').update(b).digest('hex')
const sample=Buffer.alloc(5*chunk+1000)
for(let i=0;i<6;i++)sample.fill(i+1,i*chunk,Math.min((i+1)*chunk,sample.length))
const blocks=Array.from({length:6},(_,i)=>sha(sample.subarray(i*chunk,(i+1)*chunk)))
let fixture=true,bad='',requests=[]
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://local').pathname
 const pkg=/^\/downloads\/(Qing-[.\d]+-(?:darwin-arm64|darwin-x64|win32-x64)\.zip)$/.exec(u)
 if(pkg){
  const range=/^bytes=(\d+)-(\d+)$/.exec(req.headers.range||'')
  if(!range||!fixture&&!process.argv[2]){res.writeHead(400);return res.end()}
  const start=Number(range[1]),end=Number(range[2])
  const file=fixture?null:path.join(process.argv[2],pkg[1])
  const total=file?fs.statSync(file).size:sample.length
  const mode=bad
  requests.push(start/chunk)
  if(fixture)await new Promise(r=>setTimeout(r,start===0?30:500))
  if(res.destroyed)return
  if(mode==='range'){res.writeHead(200);return res.end('incorrect')}
  res.writeHead(206,{'Content-Range':'bytes '+start+'-'+end+'/'+total,'Content-Type':'application/zip'})
  if(mode==='bytes')return res.end(Buffer.alloc(end-start+1))
  if(mode==='oversize')return res.end(Buffer.alloc(end-start+2))
  if(start===0&&mode==='stall'&&requests.filter(x=>x===0).length===1){
   res.write(sample.subarray(0,1024))
   return // The idle deadline must abort this read and retry it once.
  }
  if(start===0&&mode==='slow'){
   for(let i=0;i<chunk;i+=chunk/8){
    if(res.destroyed)return
    res.write(sample.subarray(i,i+chunk/8))
    await new Promise(r=>setTimeout(r,280))
   }
   return res.end()
  }
  if(file)return fs.createReadStream(file,{start,end}).pipe(res)
  return res.end(sample.subarray(start,end+1))
 }
 const file=path.resolve(site,'.'+u+(u.endsWith('/')?'index.html':''))
 if(!file.startsWith(site+path.sep)||!fs.existsSync(file)){res.writeHead(404);return res.end()}
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp'}
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream',
  'Content-Security-Policy':"default-src 'self'; connect-src http://"+req.headers.host+"/downloads/; frame-ancestors 'none'"})
 if(fixture&&file.endsWith('.html')){
  return res.end(fs.readFileSync(file,'utf8').replace(/data-blocks="[^"]+" data-step="\d+" data-bytes="\d+"/g,
    'data-blocks="'+blocks.join(',')+'" data-step="'+chunk+'" data-bytes="'+sample.length+'"'))
 }
 fs.createReadStream(file).pipe(res)
})
async function check(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const base='http://127.0.0.1:'+server.address().port
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const page=await browser.newPage({viewport:{width:900,height:960},userAgent:'QingQA/1.2.1'})
  page.setDefaultTimeout(12000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const first=page.locator('.segmented').first(),save=page.locator('#transfer a'),pause=page.locator('#transfer button').first()
  async function savedHash(){
   const event=page.waitForEvent('download')
   await save.click()
   const download=await event
   const h=createHash('sha256')
   for await(const block of await download.createReadStream())h.update(block)
   await download.delete()
   return h.digest('hex')
  }
  await page.goto(base+'/download/')
  await first.click()
  await page.waitForFunction(()=>document.querySelector('#transfer progress').value>0)
  await pause.click()
  assert(await save.isHidden())
  await page.reload()
  await first.waitFor()
  assert.match(await first.innerText(),/继续/)
  requests=[]
  await first.click()
  await save.waitFor()
  assert(!requests.includes(0),'first verified block should survive reload')
  assert.equal(await savedHash(),sha(sample))
  // Alter a cached block without touching the server. Rehashing repairs only that one.
  await page.evaluate(async()=>{
   await new Promise((resolve,reject)=>{
    const request=indexedDB.open('qing-verified-zip-v1')
    request.onsuccess=()=>{
     const db=request.result,tx=db.transaction('parts','readwrite')
     tx.objectStore('parts').put({blob:new Blob(['wrong']),at:Date.now()},[document.querySelector('.editions code').textContent,2])
     tx.oncomplete=()=>{db.close();resolve()}
     tx.onabort=reject
    }
   })
  })
  requests=[]
  await first.click()
  await save.waitFor()
  assert.deepEqual(requests,[2])
  assert.equal(await savedHash(),sha(sample))
  await page.locator('[data-clear]').click()
  await page.waitForFunction(()=>document.querySelector('.segmented').textContent.includes('断点续传'))
  for(bad of ['bytes','range','oversize']){
   await first.click()
   await page.waitForFunction(()=>document.querySelector('#transfer button').textContent.includes('继续'))
   assert(await save.isHidden())
   assert.match(await page.locator('#transfer output').innerText(),bad==='range'?/不支持/:/校验失败/)
  }
  // Shorten only the idle timeout. The slow transfer outlasts it twice.
  await page.evaluate(()=>{
   const start=window.setTimeout
   window.setTimeout=(cb,ms,...args)=>start(cb,ms===45000?1000:ms,...args)
  })
  for(bad of ['slow','stall']){
   requests=[]
   await first.click()
   await save.waitFor()
   assert.equal(requests.filter(x=>x===0).length,bad==='slow'?1:2)
   assert.equal(await savedHash(),sha(sample))
   await page.locator('[data-clear]').click()
   await page.waitForFunction(()=>document.querySelector('.segmented').textContent.includes('断点续传'))
  }
  bad=''
  console.log('Slow progress preserved, stalled stream retried once, oversized block rejected')
  console.log('Pause, refresh, resume, block repair, byte and range rejection OK')
  if(process.argv[2]){
   fixture=false
   await page.goto(base+'/en/download/')
   for(const card of await page.locator('.editions article').all()){
    await card.locator('.segmented').click()
    await save.waitFor({timeout:120000})
    assert.equal(await savedHash(),await card.locator('code').textContent())
    console.log('Verified saved ZIP',await card.getAttribute('data-build'))
   }
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
