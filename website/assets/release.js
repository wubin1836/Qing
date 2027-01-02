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
   if(a.href!==location.href)history.pushState(null,'',a.href)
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
  box.hidden=false
  input.addEventListener('input',()=>{
   const value=input.value.trim().toLowerCase()
   const valid=/^[a-f0-9]{64}$/.test(value)
   const match=[...document.querySelectorAll('.editions article')].find(el=>el.querySelector('code').textContent===value)
   message.dataset.status=match?'ok':'warn'
   message.textContent=!value?'':!valid?t('请只粘贴完整的 64 位 SHA-256 值。','Paste only the complete 64-character SHA-256 value.'):match?
    t('校验值一致，匹配 ','Checksum matches ')+match.querySelector('small').textContent+' · '+match.querySelector('h2').textContent:
    t('与本版的三个安装包都不匹配。请暂停安装，检查版本和下载来源。','No match for this release. Pause installation and verify the version and source.')
  })
 }
})()
