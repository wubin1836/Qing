'use strict'
;(()=>{
 const panel=document.getElementById('quickUpdate')
 if(!panel||!window.isSecureContext||!window.crypto?.subtle||!window.DecompressionStream||onMobileDevice())return
 const cfg=JSON.parse(panel.dataset.config)
 const $=selector=>panel.querySelector(selector)
 const t=(zh,en)=>document.documentElement.lang==='en'?en:zh
 const picker=$('input'),choose=$('[data-pick]'),stop=$('[data-stop]'),progress=$('progress'),status=$('output'),save=$('a')
 const block=4194304,limit=33554432
 let active,link
 function requireOK(ok,reason='corrupt'){if(!ok)throw Error(reason)}
 async function hash(part){
  const value=await crypto.subtle.digest('SHA-256',part)
  return Array.from(new Uint8Array(value),b=>b.toString(16).padStart(2,'0')).join('')
 }
 async function read(stream,size,signal){
  requireOK(Number.isSafeInteger(size)&&size>0&&size<=limit&&stream)
  const reader=stream.getReader(),out=new Uint8Array(size)
  let index=0,done=false
  const cancel=()=>reader.cancel().catch(()=>{})
  signal.addEventListener('abort',cancel,{once:true})
  try{
   while(!done){
    signal.throwIfAborted()
    const next=await reader.read()
    if(next.done){done=true;break}
    requireOK(index+next.value.length<=size)
    out.set(next.value,index);index+=next.value.length
   }
   requireOK(index===size)
   return out
  }finally{
   if(!done)cancel()
   signal.removeEventListener('abort',cancel)
   reader.releaseLock()
  }
 }
 // A patch contains only byte ranges and literal data. No extraction, code,
 // paths, external links or instructions from the chosen archive are used.
 function assemble(base,bytes,size){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  requireOK(view.getUint32(0)===0x51445031)
  let p=4,written=0,ops=0
  const pieces=[]
  for(;;){
   requireOK(++ops<=30000&&p+12<=view.byteLength)
   const n=view.getUint32(p,true),start=view.getUint32(p+4,true),len=view.getUint32(p+8,true)
   p+=12
   requireOK(n<=view.byteLength-p&&start+len<=base.size&&written+n+len<=size)
   if(n)pieces.push(bytes.subarray(p,p+n))
   p+=n;written+=n+len
   if(!len)break
   pieces.push(base.slice(start,start+len))
  }
  requireOK(p===view.byteLength&&written===size)
  return new Blob(pieces,{type:'application/zip'})
 }
 async function check(file,blocks,signal,what,from,to,reason){
  requireOK(blocks.length===Math.ceil(file.size/block),reason)
  for(let i=0;i<blocks.length;i++){
   signal.throwIfAborted()
   const digest=await hash(await file.slice(i*block,(i+1)*block).arrayBuffer())
   signal.throwIfAborted()
   requireOK(digest===blocks[i],reason)
   progress.value=from+(to-from)*(i+1)/blocks.length
   if(i%5===0||i===blocks.length-1)status.textContent=what+' · '+(i+1)+' / '+blocks.length
  }
 }
 function reset(){
  active?.abort();active=null
  if(link)URL.revokeObjectURL(link)
  link=null
  save.removeAttribute('href');save.hidden=true
  picker.value=''
  $('.upRun').hidden=true;choose.disabled=false
  progress.value=0
 }
 async function run(file){
  reset()
  const ctl=active=new AbortController(),signal=ctl.signal
  $('.upRun').hidden=stop.hidden=progress.hidden=false
  choose.disabled=true
  try{
   let candidates=Object.values(cfg.updates).filter(u=>u.baseBytes===file.size)
   // Archives from different builds can have identical lengths. Use block
   // digests to disambiguate before fetching anything from the server.
   for(let i=0;candidates.length>1&&i*block<file.size;i++){
    signal.throwIfAborted()
    const digest=await hash(await file.slice(i*block,(i+1)*block).arrayBuffer())
    candidates=candidates.filter(u=>u.baseBlocks[i]===digest)
   }
   requireOK(candidates.length>0,'old')
   const update=candidates[0]
   const card=document.getElementById(update.arch)
   const zip=new URL(card.querySelector('a.package').href).pathname.split('/').pop()
   const patch=update.name
   requireOK(/^Qing-[\d.]+-to-[\d.]+-(?:darwin-arm64|darwin-x64|win32-x64)\.qpatch$/.test(patch))
   status.textContent=t('正在本机检查原始 ZIP…','Checking the original ZIP locally…')
   await check(file,update.baseBlocks,signal,t('正在检查原始 ZIP','Checking original ZIP'),0,38,'old')
   signal.throwIfAborted()
   status.textContent=t('正在下载更新数据','Fetching update')+' · '+Math.ceil(update.bytes/1024)+' KiB'
   const timer=setTimeout(()=>ctl.abort('timeout'),60000)
   let data
   try{
    const res=await fetch('/downloads/'+patch,{method:'GET',mode:'same-origin',redirect:'error',credentials:'omit',cache:'no-store',signal})
    requireOK(res.status===200,'network')
    data=await read(res.body,update.bytes,signal)
   }finally{clearTimeout(timer)}
   signal.throwIfAborted()
   requireOK(await hash(data)===update.sha256)
   status.textContent=t('正在本机合成…','Rebuilding locally…')
   const raw=await read(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')),update.expanded,signal)
   signal.throwIfAborted()
   const result=assemble(file,raw,Number(card.dataset.bytes))
   await check(result,card.dataset.blocks.split(','),signal,t('正在核对新包','Verifying new ZIP'),44,100,'corrupt')
   signal.throwIfAborted()
   if(active!==ctl)return
   save.download=zip;save.href=link=URL.createObjectURL(result);save.hidden=false
   status.textContent=zip+t(' · 全部分段通过，请保存后再移走旧包。',' · All blocks verified. Keep the old file until saving finishes.')
  }catch(e){
   if(active!==ctl)return
   progress.hidden=true
   status.textContent=e.message==='old'?t('文件与 '+cfg.previous+' 原版 ZIP 不符。请重新选择或下载下方完整包。','Choose an original '+cfg.previous+' ZIP or use a full download below.'):
    e.message==='network'||e instanceof TypeError||signal.reason==='timeout'?t('更新数据下载失败，请重试或使用下方完整包。','Update unavailable. Retry or use the full download below.'):
    t('文件读取或校验失败，已停止合成。请重新选择或下载完整包。','Read or verification failed. Choose again or use a full download.')
  }finally{if(active===ctl){stop.hidden=true;choose.disabled=false;active=null}}
 }
 choose.onclick=()=>picker.click()
 picker.onchange=()=>{const file=picker.files[0];if(file)void run(file)}
 stop.onclick=reset
 window.addEventListener('pagehide',reset)
 panel.hidden=false
})()
