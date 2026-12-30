'use strict'
let activeThread=null,chatSave,conversationDirty=false
let saveNumber=0,saveState='',retryTimer,pendingTimer
function showSaveState(){
 const button=$('saveHint')
 const pending=profile.remember&&historyPending
 const text=!profile.remember?'仅本次保留 · 开启加密保存':pending?(historyReading?'正在读取加密记录…':'历史尚未解锁 · 点击重试'):saveState
 button.hidden=!text
 button.textContent=text
 button.disabled=!!(pending&&historyReading||saveState==='正在加密保存…'&&profile.remember)
 button.classList.toggle('unsaved',!!profile.remember&&!!text&&!button.disabled)
}
function resetSaveState(){
 saveNumber++;clearTimeout(retryTimer);clearTimeout(pendingTimer);saveState=''
}
async function persistChats(retry=true){
 if(!profile.remember||historyPending)return false
 resetSaveState()
 const serial=saveNumber,epoch=historyEpoch,start=Date.now()
 const current=()=>epoch===historyEpoch&&serial===saveNumber&&profile.remember
 pendingTimer=setTimeout(()=>{
  if(current()){saveState='正在加密保存…';showSaveState()}
 },900)
 try{
  await call('history',history)
  if(!current())return false
  saveState='';return true
 }catch(e){
  if(!current())return false
  saveState='有修改未保存 · 点击重试'
  if(retry&&Date.now()-start>=28000){
   retryTimer=setTimeout(()=>{if(current())persistChats(false)},15000)
  }
  notify(e.message)
  return false
 }finally{
  if(current()){clearTimeout(pendingTimer);showSaveState()}
 }
}
function asThread(h){
 if(Array.isArray(h.messages))return h
 return {...h,id:crypto.randomUUID(),messages:[{user:true,text:h.task},{user:false,text:h.answer}]}
}
function shortTime(raw=''){
 const parts=raw.match(/^(\d{4})[/-](\d+)[/-](\d+)/)
 const today=new Date()
 if(parts&&(today.getFullYear()!==+parts[1]||today.getMonth()+1!==+parts[2]||today.getDate()!==+parts[3])){
   return +parts[2]+'/'+ +parts[3]
 }
 return raw.match(/\d{1,2}:\d{2}/)?.[0]||''
}
function paintHistory(){
 const term=$('filterChat').value.trim().toLowerCase()
 const list=$('recents'),scroll=list.scrollTop
 let contents=''
 for(const [i,h] of history.entries()){
  if(term&&!h.task.toLowerCase().includes(term)&&!h.messages?.some(x=>x.text.toLowerCase().includes(term)))continue
  contents+=`<button class="recentEntry ${page==='home'&&activeThread===h.id?'current':''}" data-do="view" data-id="${i}" title="${H(h.task.slice(0,150))}"><span class="clamp">${H(h.task.slice(0,110))}</span><small>${H(shortTime(h.time))}</small></button>`
 }
 list.innerHTML=contents||(term?'<small>没找到相关对话</small>':historyPending?btn('loadHistory',historyReading?'正在解锁历史…':'载入加密记录','lock','link'):'<small>新对话会出现在这里</small>')
 list.scrollTop=scroll
 const h=history.find(x=>x.id===activeThread)
 if(page==='home')$('title').textContent=h?.task.slice(0,90)||'新对话'
 showSaveState()
}
$('filterChat').oninput=paintHistory
async function enableChats(){
 if(historyPending)return restoreHistory()
 const prior=profile.remember
 if(!prior)profile=await call('enableChats')
 if((history.length||prior)&&!await persistChats(false))return
 chrome();notify(prior?'已加密保存对话':'已开启本机加密保存')
}
function queueConversation(){
 conversationDirty=true;clearTimeout(chatSave)
 chatSave=setTimeout(()=>flushConversation(),450)
}
function flushConversation(){
 clearTimeout(chatSave)
 if(!conversationDirty)return
 saveConversation()
}
function saveConversation(fallback='',answer=''){
 clearTimeout(chatSave);conversationDirty=false
 const messages=[]
 for(const el of thread.querySelectorAll(':scope > .msg:not(.pending):not(.interrupted):not(.unanswered)')){
  const text=Reading.get(el.querySelector(':scope > .text')).trim()
  if(text)messages.push({user:el.classList.contains('user'),text:text.slice(0,14000),mode:el.dataset.mode||mode})
 }
 if(fallback&&messages.length===0)messages.push({user:true,text:fallback,mode})
 if(answer&&messages.at(-1)?.user)messages.push({user:false,text:answer.slice(0,14000),mode})
 const first=messages.find(x=>x.user)
 if(!first)return
 const prev=history.find(h=>h.id===activeThread)
 activeThread ||= crypto.randomUUID()
 const h={id:activeThread,task:prev?.task||first.text.slice(0,5000),answer:(answer||messages.filter(x=>!x.user).at(-1)?.text||'').slice(0,6500),mode,time:new Date().toLocaleString('zh-CN',{hour12:false}),messages:messages.slice(-100)}
 history=[h,...history.filter(x=>x.id!==activeThread)].slice(0,60)
 if(profile.remember&&!historyPending)persistChats()
 paintHistory()
}
async function openConversation(i){
 const h=history[i]
 if(!h||phase)return
 if(activeThread===h.id)return nav('home')
 const epoch=historyEpoch
 const account=await call('epoch')
 if(epoch!==historyEpoch)return
 await newTask()
 if(epoch!==historyEpoch)return
 activeThread=h.id;mode=h.mode in modes?h.mode:'ask'
 const turns=[]
 for(const [n,m] of h.messages.entries()){
  const el=message(m.text,m.user);el.dataset.mode=m.mode||mode
  if(!m.user)Reading.answerTools(el)
  const prev=h.messages[n-1]
  if(!m.user&&prev?.user&&(m.mode||mode)==='ask')turns.push({task:prev.text,answer:m.text})
 }
 clearTimeout(chatSave);conversationDirty=false
 if(turns.length)await call('resumeChat',{epoch:account,rows:turns.slice(-3)})
 if(epoch!==historyEpoch)return
 chrome();bottom(true);task.focus()
}
const menus={showModes:['modeToggle','modeMenu'],showPlus:['addTask','plusMenu'],showReading:['reading','typeMenu']}
function closePop(restore=false){
 let opened=false
 for(const [anchor,panel] of Object.values(menus)){
   if(!$(panel).hidden){
     opened=true;$(panel).hidden=true
     if(restore)$(anchor).focus()
   }
   $(anchor).setAttribute('aria-expanded','false')
 }
 return opened
}
function openPop(which){
 const [id,panel]=menus[which]
 const menu=$(panel),was=menu.hidden
 closePop()
 if(!was||(phase&&which!=='showReading'))return
 menu.hidden=false
 $(id).setAttribute('aria-expanded','true')
 if(which==='showReading'||isCompact){menu.style.removeProperty('max-height');return}
 positionToolMenu(menu)
}
function positionToolMenu(menu){
 menu.style.removeProperty('max-height')
 menu.classList.remove('below')
 const header=document.querySelector('header').getBoundingClientRect().bottom
 const above=Math.floor(menu.getBoundingClientRect().bottom-header-9)
 const height=menu.offsetHeight
 menu.classList.add('below')
 const below=Math.floor(innerHeight-menu.getBoundingClientRect().top-9)
 const useBelow=above<height&&below>above
 menu.classList.toggle('below',useBelow)
 menu.style.maxHeight=Math.max(48,Math.min(height,useBelow?below:above))+'px'
 menu.scrollTop=0
}
window.addEventListener('resize',()=>{
 for(const id of ['plusMenu','modeMenu']){
   const menu=$(id)
   if(menu.hidden)continue
   if(isCompact)menu.style.removeProperty('max-height')
   else positionToolMenu(menu)
 }
})
function paintMode(){
 const b=$('modeToggle')
 b.innerHTML='<span>'+modes[mode][0]+'</span>'+icon('chevron-down')
 b.title=modes[mode][2];b.dataset.mode=mode
 const summary={ask:'只回答，不动电脑',guide:'逐步指引，由你点击确认',act:'托管执行，关键操作再确认'}
 $('modeMenu').innerHTML='<small>希望轻点怎么帮你？</small>'+Object.entries(modes).map(([id,[name]])=>`<button role="menuitemradio" aria-checked="${id===mode}" data-do="mode" data-id="${id}"><span><b>${name}</b><small>${summary[id]}</small></span>${mode===id?icon('check'):''}</button>`).join('')
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.pop,#modeToggle,#addTask,#reading'))closePop()})
document.addEventListener('focusin',e=>{if(!e.target.closest('.pop,#modeToggle,#addTask,#reading'))closePop()})
document.addEventListener('keydown',e=>{
 if(e.isComposing||modal.open||$('welcome').open)return
 if(e.key==='Escape'&&closePop(true)){e.stopImmediatePropagation();return}
 if(e.key==='Escape'&&e.target===$('filterChat')){e.stopImmediatePropagation();document.querySelector('[data-do="findChat"]').click();task.focus();return}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!isCompact){
   e.preventDefault()
   if(document.body.classList.contains('collapsed'))document.querySelector('[data-do="sidebar"]').click()
   document.querySelector('[data-do="findChat"]').click()
   return
 }
 const menu=document.querySelector('.pop:not([hidden])')
 if(!menu||!['ArrowDown','ArrowUp'].includes(e.key))return
 e.preventDefault()
 const buttons=Array.from(menu.querySelectorAll('button:not(:disabled)')).filter(b=>b.offsetWidth)
 const n=buttons.indexOf(document.activeElement)
 buttons[(n<0?(e.key==='ArrowDown'?0:buttons.length-1):(n+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length)]?.focus()
})
function fitTask(){
 task.style.height=''
 if(!task.value||isCompact||$('desk').hidden)return
 task.style.height='auto'
 task.style.height=Math.min(182,task.scrollHeight+1)+'px'
}
task.addEventListener('input',fitTask)
new ResizeObserver(()=>{fitTask();if(pinned)bottom(true)}).observe($('main'))
