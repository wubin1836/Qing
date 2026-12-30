'use strict'
let liveResponse=null,selectedPoint
const opening=v=>/^(?:(?:麻烦|请)?你?)?(?:帮我|给我)?(?:打开|启动|切换到|唤起|运行|切到)/u.test(v.trim())
async function appPicker(force=false){
 if(phase)return
 if(isCompact)await call('compact',false)
 dialog('打开软件','<p>正在本机查找已安装的应用…</p>')
 const rows=await call('apps',force)
 if(!modal.open)return
 dialog('打开软件',`<p>打开并接入应用窗口，先在本机预览。也可以直接说「打开计算器，点击 8」。</p>
 <input autocomplete="off" id="appSearch" class="searchApps" placeholder="搜索软件，例如 WPS、飞书、Chrome" aria-label="搜索软件">
 <div class="appGrid">${rows.map(a=>`<button data-do="launch" data-id="${H(a.id)}" data-keys="${H(a.keys)}"><b>${H(a.name[0])}</b>${H(a.name)}</button>`).join('')}</div>
 <p id="noApp" ${rows.length?'hidden':''}>暂未匹配。可手动打开软件，再选择已打开的窗口。</p>
 <div class="between">${btn('windows','接入已打开的窗口','app-window','link')}${btn('reloadApps','重新扫描','refresh-cw','link')}</div>`)
 $('appSearch').focus()
}
document.addEventListener('input',e=>{
 const id=e.target.id
 if(!['appSearch','windowSearch'].includes(id))return
 const clean=t=>t.toLowerCase().replace(/\s/g,'')
 let n=0
 for(const b of modal.querySelectorAll('.window,.appGrid button')){
  b.hidden=!clean(b.textContent+(b.dataset.keys||'')).includes(clean(e.target.value))
  if(!b.hidden)n++
 }
 if($('noApp'))$('noApp').hidden=n>0
})
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.keyCode===229||$('welcome').open)return
 if(e.key==='Enter'&&['windowSearch','appSearch'].includes(e.target.id)){
   const active=modal.querySelectorAll('.window:not([hidden]),.appGrid button:not([hidden])')
   if(active.length===1){e.preventDefault();active[0].click()}
 }
 if(!modal.open&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='o'){e.preventDefault();appPicker().catch(e=>notify(e.message))}
})
function pointDialog(){
 if(!attached||phase)return
 selectedPoint=null
 dialog('在预览上点选目标',`<p>适合图标或模型找不准的位置。只在本机处理，核对后才会操作。请避开支付、发送和账号等敏感位置。</p>
 <div id="manual">${frame(attached,null,true)}</div>
 <input id="manualText" class="searchApps" placeholder="要输入的单行文字（仅在「输入」时使用）" maxlength="400" autocomplete="off">
 <div class="row">${btn('target','指给我','crosshair','secondary','point')}${btn('target','准备点击','mouse-pointer-click','secondary','click')}${btn('target','准备输入','text-cursor-input','primary','type')}</div>`,true)
 const img=$('manual').querySelector('img')
 img.onclick=e=>{
  const b=img.getBoundingClientRect()
  const x=(e.clientX-b.x)/b.width,y=(e.clientY-b.y)/b.height
  selectedPoint={x,y}
  img.nextElementSibling?.remove()
  const mark=document.createElement('mark');mark.style.left=x*100+'%';mark.style.top=y*100+'%';img.after(mark)
 }
}
async function target(action){
 if(!selectedPoint)return notify('先在窗口预览上单击目标位置')
 const manual=$('manual'),frameId=attached?.frameId
 if(!manual||!frameId)return
 const p=await call('mark',{...selectedPoint,action,text:$('manualText').value,frameId})
 if(!modal.open||manual!==$('manual')||frameId!==attached?.frameId)return
 modal.close();clearActions();mode=action==='point'?'guide':'act';latest=null
 answer(p);sync()
}
function attachApp(r,previous){
 attached=r.attached||null;plan=null;latest=null
 const next=r.task?.trim()||''
 if(next&&!task.value)task.value=next
 mode=/^(?:请|帮我)?(?:找|指|圈|标出)/.test(next)?'guide':/^(?:请|帮我)?(?:总结|解释|提取|读取|识别|翻译)/.test(next)?'ask':'act'
 const el=previous||message(r.reason)
 if(previous){previous.querySelector('.text').textContent=r.reason;previous.querySelectorAll('.actionUI').forEach(b=>b.remove())}
 if(r.suggested&&task.value===next){task.value='';answer(r.suggested)}
 else if(attached){
  el.insertAdjacentHTML('beforeend',`<div class="actionUI messageCard">${frame(attached)}<div class="act row">${next?btn('send','执行下一条指令','arrow-right','primary'):btn('mark','点选目标','crosshair','primary')}${btn('extract','提取文字','scan-text')}${btn('preview','核对画面','maximize-2')}</div></div>`)
 }else if(r.choices){
  el.insertAdjacentHTML('beforeend',`<div class="actionUI">${r.choices.map(w=>btn('choose',w.name,'app-window','item',w.id)).join('')}</div>`)
 }else{
  el.insertAdjacentHTML('beforeend',`<div class="row actionUI">${r.permission?btn('welcome','权限向导','shield-check','secondary'):''}${btn('resume',r.permission?'重新接入':'接入窗口','app-window','primary')}${btn('windows','选择其他窗口')}</div>`)
 }
 sync();bottom();task.focus()
}
async function resumeLaunch(button){
 if(phase||!button?.isConnected)return
 const prior=button.closest('.msg')
 const seq=++sequence
 phase='正在重新接入原窗口';button.disabled=true;sync()
 try{
  const result=await call('resume')
  if(seq===sequence)attachApp(result,prior)
 }finally{if(seq===sequence){button.disabled=false;phase='';sync()}}
}
async function launchFromPicker(id){
 if(phase)return
 modal.close()
 if(page!=='home')await nav('home')
 const seq=++sequence
 phase='正在打开软件';clearActions();attached=plan=null;sync()
 try{
   const result=await call('launch',id)
   if(seq===sequence)attachApp(result)
 }finally{if(seq===sequence){phase='';sync()}}
}
window.light.on((k,v)=>{
 if(k!=='delta'||!liveResponse||v.turn!==sequence||v.turn!==liveResponse.seq)return
 const live=liveResponse
 live.content+=v.piece
 if(live.frame)return
 const flush=()=>{
   cancelAnimationFrame(live.frame)
   clearTimeout(live.timeout)
   live.frame=0
   if(live.seq!==sequence||!live.el.isConnected)return
   live.el.classList.remove('pending');live.el.querySelector('.text').textContent=live.content
   bottom()
 }
 live.frame=requestAnimationFrame(flush)
 live.timeout=setTimeout(flush,75)
})
