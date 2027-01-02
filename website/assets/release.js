'use strict'
;(()=>{
 const video=document.getElementById('player')
 if(video){
  const links=[...document.querySelectorAll('[data-seek]')]
  const seek=(sec,play)=>{
   if(!links.some(a=>+a.dataset.seek===sec))return
   video.currentTime=sec
   if(play)video.play().catch(()=>video.focus())
  }
  const fromUrl=()=>seek(Number(new URL(location.href).searchParams.get('t')),false)
  for(const a of links)a.addEventListener('click',event=>{
   if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||event.button!==0)return
   event.preventDefault()
   const next=new URL(location.href)
   next.searchParams.set('t',a.dataset.seek)
   next.hash='player'
   if(next.href!==location.href)history.pushState(null,'',next.href)
   video.scrollIntoView({block:'center',behavior:'instant'})
   seek(+a.dataset.seek,true)
  })
  window.addEventListener('popstate',()=>{
   if(!new URL(location.href).searchParams.has('t')){video.pause();video.currentTime=0}
   else fromUrl()
  })
  if(video.readyState)fromUrl()
  else video.addEventListener('loadedmetadata',fromUrl,{once:true})
  video.addEventListener('timeupdate',()=>{
   const active=links.filter(a=>Number(a.dataset.seek)<=video.currentTime).at(-1)
   for(const a of links)if(a===active)a.setAttribute('aria-current','time')
   else a.removeAttribute('aria-current')
  })
 }
 const box=document.getElementById('check-hash')
 if(box){
  const input=box.querySelector('input'),message=box.querySelector('output')
  const t=(cn,en)=>document.documentElement.lang==='en'?en:cn
  const pass=document.querySelector('.desktop-pass')
  const copy=async (text,output,fallback)=>{
   try{
    await navigator.clipboard.writeText(text)
    output.textContent=t('已复制','Copied')
   }catch{
    fallback()
    output.textContent=t('请手动复制选中的文字。','Copy the selected text manually.')
   }
  }
  if(pass&&onMobileDevice()){
   pass.hidden=false
   const field=pass.querySelector('input')
   pass.querySelector('button').onclick=()=>copy(field.value,pass.querySelector('output'),()=>{
    field.hidden=false;field.focus();field.select()
   })
  }
  for(const b of document.querySelectorAll('.copy-command')){
   b.hidden=false
   const code=b.previousElementSibling
   b.onclick=()=>copy(code.textContent,b.nextElementSibling,()=>{
    const selection=getSelection(),range=document.createRange()
    range.selectNodeContents(code)
    selection.removeAllRanges()
    selection.addRange(range)
   })
  }
  const editions=[...document.querySelectorAll('.editions article')]
  box.hidden=false
  input.addEventListener('input',()=>{
   const value=input.value.trim().toLowerCase()
   const hashes=value.match(/\b[a-f0-9]{64}\b/g)||[]
   const names=value.match(/qing-[\d.]+-(?:darwin-arm64|darwin-x64|win32-x64)\.zip/g)||[]
   const match=editions.find(el=>el.querySelector('code').textContent===hashes[0])
   message.dataset.status='warn'
   if(!value)message.textContent=''
   else if(hashes.length!==1||names.length>1)message.textContent=t('请粘贴一份安装包的完整 64 位 SHA-256 值或命令输出。','Paste one complete 64-character SHA-256 value or one command result.')
   else if(!match)message.textContent=t('与本版的三个安装包都不匹配。请暂停安装，检查版本和下载来源。','No match for this release. Pause installation and verify the version and source.')
   else if(names[0]&&!match.querySelector('.package').pathname.toLowerCase().endsWith('/'+names[0]))message.textContent=t('文件名与校验值对应的版本不一致，请核对安装包。','Filename and checksum identify different builds. Check your download.')
   else{
    message.dataset.status='ok'
    message.textContent=t('校验值一致，匹配 ','Checksum matches ')+match.querySelector('small').textContent+' · '+match.querySelector('h2').textContent
   }
  })
 }
})()
