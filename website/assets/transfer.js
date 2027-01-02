'use strict'
;(()=>{
 // The manifest comes from the checked archives at build time. Each block
 // is verified again on retrieval, including blocks saved before a reload.
 const cards=[...document.querySelectorAll('[data-blocks]')]
 if(!cards.length||!window.isSecureContext||!window.crypto?.subtle||!window.indexedDB||onMobileDevice())return
 const t=(cn,en)=>document.documentElement.lang==='en'?en:cn
 const ui=document.getElementById('transfer'),get=s=>ui.querySelector(s)
 const label=get('strong'),progress=get('progress'),message=get('output'),pause=get('button'),save=get('a'),clear=get('[data-clear]')
 const dbName='qing-verified-zip-v1',unit=1048576
 const size=n=>(n/unit).toFixed(1)+' MiB'
 let active=null,db,link
 function open(){
  return new Promise((resolve,reject)=>{
   const r=indexedDB.open(dbName,1)
   r.onupgradeneeded=()=>{
    const store=r.result.createObjectStore('parts')
    store.createIndex('timestamp','at')
   }
   r.onsuccess=()=>resolve(r.result)
   r.onerror=r.onblocked=()=>reject(Error('storage'))
  })
 }
 function transaction(action,mode='readonly'){
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('parts',mode),store=tx.objectStore('parts')
   const request=action(store)
   tx.oncomplete=()=>resolve(request?.result)
   tx.onabort=tx.onerror=()=>reject(Error('storage'))
  })
 }
 async function valid(blob,n,hash){
  if(!(blob instanceof Blob)||blob.size!==n)return false
  const h=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())
  return Array.from(new Uint8Array(h),x=>x.toString(16).padStart(2,'0')).join('')===hash
 }
 function stop(){
  active?.ctl.abort()
  active=null
  if(link)URL.revokeObjectURL(link)
  link=null
  save.removeAttribute('href')
  save.hidden=true
 }
 function describe(job){
  if(active!==job||!job.busy||job.ctl.signal.aborted)return
  job.rendered=performance.now()
  const a=job.item
  const percent=Math.floor(job.done/a.bytes*100)
  progress.value=percent
  const receiving=Array.from(job.receiving.values()).reduce((n,v)=>n+v,0)
  message.textContent=t('已校验 ','Verified ')+percent+'% · '+size(job.done)+' / '+size(a.bytes)+
   (receiving?t(' · 正在接收 ',' · Receiving ')+size(receiving):'')
 }
 function status(item,text){
  label.textContent=item.name
  message.textContent=text
  ui.hidden=false
 }
 async function fetchPart(job,index,start,end){
  const {item,ctl}=job,expected=end-start+1
  for(let retry=0;retry<=2;retry++){
   ctl.signal.throwIfAborted()
   const local=new AbortController()
   const cancel=()=>local.abort()
   ctl.signal.addEventListener('abort',cancel,{once:true})
   // Only a stalled read should trigger a retry. 4 MiB can take minutes
   // on slow links, even when the server is delivering data continuously.
   let timer
   const arm=()=>{clearTimeout(timer);timer=setTimeout(cancel,45000)}
   arm()
   try{
    const res=await fetch(item.url,{headers:{Range:'bytes='+start+'-'+end},signal:local.signal,
     credentials:'omit',redirect:'error',cache:'no-store',mode:'same-origin'})
    if(res.status===206&&res.headers.get('Content-Range')==='bytes '+start+'-'+end+'/'+item.bytes){
     if(!res.body)throw Error('unavailable')
     const reader=res.body.getReader()
     const data=new Uint8Array(expected)
     let received=0
     try{
      while(true){
       const {done,value}=await reader.read()
       if(done)break
       if(!value.byteLength)continue
       if(received+value.byteLength>expected){cancel();throw Error('integrity')}
       data.set(value,received)
       received+=value.byteLength
       arm()
       job.receiving.set(index,received)
       if(performance.now()-job.rendered>400)describe(job)
      }
     }finally{reader.releaseLock()}
     clearTimeout(timer)
     if(received!==expected)throw Error('unavailable')
     const blob=new Blob([data])
     if(!await valid(blob,expected,item.blocks[index]))throw Error('integrity')
     return blob
    }
    local.abort()
    throw Error(res.status>=500?'unavailable':'range')
   }catch(e){
    job.receiving.delete(index)
    ctl.signal.throwIfAborted()
    if(['integrity','range'].includes(e.message)||retry===2||!navigator.onLine)throw e
    await new Promise(r=>setTimeout(r,(retry+1)*750))
   }finally{job.receiving.delete(index);clearTimeout(timer);ctl.signal.removeEventListener('abort',cancel)}
  }
 }
 async function run(item){
  if(active?.busy)return
  stop()
  const job=active={item,ctl:new AbortController(),busy:true,done:0,receiving:new Map(),rendered:0}
  const signal=job.ctl.signal,parts=[]
  let next=0
  function paused(){
   job.ctl.abort()
   job.busy=false
   pause.textContent=t('继续下载','Resume')
   for(const c of cards)c.querySelector('.segmented').disabled=false
  }
  async function worker(){
   while(next<item.blocks.length){
    signal.throwIfAborted()
    const i=next++,start=i*item.step,end=Math.min(start+item.step,item.bytes)-1
    const key=[item.hash,i]
    let part=(await transaction(s=>s.get(key)))?.blob
    signal.throwIfAborted()
    if(!await valid(part,end-start+1,item.blocks[i])){
     part=await fetchPart(job,i,start,end)
     signal.throwIfAborted()
     await transaction(s=>s.put({blob:part,at:Date.now()},key),'readwrite')
    }
    signal.throwIfAborted()
    parts[i]=part
    job.done+=part.size
    describe(job)
   }
  }
  for(const c of cards)c.querySelector('.segmented').disabled=true
  status(item,t('正在检查本机进度…','Checking saved progress…'))
  progress.value=0
  pause.hidden=false
  pause.textContent=t('暂停','Pause')
  pause.onclick=()=>{
   if(!job.busy)return run(item)
   paused()
   message.textContent=t('已暂停，进度保留在此浏览器。','Paused. Progress is saved in this browser.')
  }
  clear.onclick=async()=>{
   if(active!==job)return
   paused()
   stop()
   ui.hidden=true
   try{await transaction(s=>s.delete(item.keys),'readwrite');item.btn.textContent=item.normal}
   catch{if(!active)status(item,t('清理失败，请检查浏览器存储权限。','Could not clear storage. Check browser permissions.'))}
  }
  ui.scrollIntoView({block:'nearest'})
  try{
   await Promise.all([worker(),worker(),worker()])
   signal.throwIfAborted()
   const file=new Blob(parts,{type:'application/zip'})
   if(file.size!==item.bytes)throw Error('integrity')
   save.download=item.file
   save.href=link=URL.createObjectURL(file)
   save.hidden=false
   pause.hidden=true
   status(item,t('全部分段已通过校验。请保存 ZIP。','All blocks verified. Save the ZIP.'))
   job.busy=false
   for(const c of cards)c.querySelector('.segmented').disabled=false
   item.btn.textContent=t('重新校验并保存','Verify and save again')
  }catch(e){
   if(active!==job||signal.aborted)return
   paused()
   const reason=e.message==='integrity'?t('分段校验失败。','Block verification failed.'):
    e.message==='range'?t('网络不支持分段请求。','Your network does not support range requests.'):
    /storage|quota|database/i.test(e.name+' '+e.message)?t('浏览器存储不可用。','Browser storage unavailable.'):t('连接中断。','Connection interrupted.')
   status(item,reason+t(' 已保留通过校验的分段，可继续或使用普通下载。',' Verified blocks are kept. Resume or use the direct link.'))
  }
 }
 async function init(){
  db=await open()
  await transaction(s=>{
   const cursor=s.index('timestamp').openKeyCursor(IDBKeyRange.upperBound(Date.now()-48*3600000))
   cursor.onsuccess=()=>{const c=cursor.result;if(c){s.delete(c.primaryKey);c.continue()}}
  },'readwrite')
  for(const card of cards){
   const url=new URL(card.querySelector('.package').href)
   const blocks=card.dataset.blocks.split(','),bytes=Number(card.dataset.bytes),step=Number(card.dataset.step)
   const hash=card.querySelector('code').textContent
   if(url.origin!==location.origin||!/^\/downloads\/Qing-[\d.]+-(darwin-arm64|darwin-x64|win32-x64)\.zip$/.test(url.pathname)||
      !Number.isSafeInteger(bytes)||bytes<=0||step!==4194304||blocks.length!==Math.ceil(bytes/step)||!blocks.every(h=>/^[0-9a-f]{64}$/.test(h)))continue
   const btn=card.querySelector('.segmented'),keys=IDBKeyRange.bound([hash,0],[hash,blocks.length-1])
   const item={btn,keys,hash,blocks,bytes,step,url:url.href,file:url.pathname.split('/').pop(),normal:btn.textContent,
    name:card.querySelector('small').textContent+' · '+card.querySelector('h2').textContent}
   const count=await transaction(s=>s.count(keys))
   if(count)btn.textContent=t('继续下载','Resume')+' · '+count+'/'+blocks.length
   btn.onclick=()=>run(item)
   btn.hidden=false
  }
  document.getElementById('transferHint').hidden=false
 }
 window.addEventListener('pagehide',()=>{
  if(active?.busy)pause.click()
  if(link){stop();ui.hidden=true}
 })
 init().catch(()=>{}) // Direct ZIP and GitHub links always remain available.
})()
