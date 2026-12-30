'use strict'
let liveRoute=null,observerTimer,watchClock,observeUntil=0,observeSeq=0,observing=false,voiceEnd
const modeLine={ask:'给答案和思路，不动电脑',guide:'轻点带路，每一步你确认',act:'任务托管，按计划连续执行'}
function endObserve(){
 observeSeq++;clearTimeout(observerTimer);clearInterval(watchClock)
 if(observing)call('stopObserve').catch(()=>{})
 observing=false
}
function freezeObserve(){
 if(observing){endObserve();sync()}
}
function watchStatus(){
 if(!observing)return
 const left=Math.ceil((observeUntil-Date.now())/1000)
 if(left<=0){freezeObserve();notify('本机跟随已结束，保留最后一张预览。');return}
 const clock=$('attach').querySelector('[data-clock]')
 if(clock)clock.textContent=left+' 秒'
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)freezeObserve()})
function toggleObserve(){
 if(observing){freezeObserve();return}
 if(!attached||phase||plan||liveRoute)return notify('先结束当前操作，再开始跟随。')
 const id=++observeSeq
 observeUntil=Date.now()+60000
 observing=true;sync();watchStatus()
 watchClock=setInterval(watchStatus,500)
 function current(){
  if(id!==observeSeq)return false
  if(phase||!attached||plan||Date.now()>=observeUntil||page!=='home'||document.hidden||modal.open){
    freezeObserve();return false
  }
  return true
 }
 async function poll(){
  if(!current())return
  const prev=attached
  try{
    const a=await call('observe',prev.frameId)
    if(!current()||attached!==prev)return
    if(a){
      // Do not promote a frame to the main process until its thumbnail decodes.
      const image=new Image()
      image.src=a.screen.url
      await image.decode()
      if(!current()||attached!==prev)return
      const img=$('attach').querySelector('img')
      if(!img){freezeObserve();return}
      img.src=a.screen.url
      attached=a
      const ok=await call('acceptObservation',a.frameId)
      if(!current())return
      if(!ok)throw Error('窗口预览已改变。')
    }
    observerTimer=setTimeout(poll,620)
  }catch(e){
    if(id!==observeSeq)return
    freezeObserve()
    attached=plan=null;clearActions();sync()
    call('reset').catch(()=>{})
    notify(e.message+' 已移除旧画面，请重新选择窗口。')
  }
 }
 poll()
}
function fileJumpContent(files,pending){
 return pending?icon('refresh-cw')+pending+' 个待核对':icon('paperclip')+files+' 个文件'
}
function renderRoute(r,data,busy=false){
 const prior=r.data
 r.data=data
 const box=r.box
 // User edits belong to this task only. Preserve even an intentionally emptied draft.
 r.drafts??=new Map()
 for(const el of box.querySelectorAll('.draftPane textarea[data-kind]'))r.drafts.set(el.dataset.kind,el.value)
 const {index,items,detail,steps,paused,done,blocked,stopped}=data
 const unconfirmed=items.filter(x=>x.name&&!x.visible)
 const outputCount=items.filter(x=>x.name||x.draft).length
 const label=stopped?(outputCount?'已停止 · 保留 '+outputCount+' 项结果':'已停止'):done?(unconfirmed.length?('文件已生成 · '+unconfirmed.length+' 个窗口待核对'):'已完成'):busy?(data.repair||steps[index]||'正在核对'):paused?'已暂停':'确认后连续执行'
 const style=stopped?'stopped':done?'done':paused?'paused':busy?'running':''
 const patch=busy&&box.dataset.state==='running'&&prior.token===data.token
 box.className='workBox routeBox '+style
 box.style.setProperty('--progress',Math.round(100*index/steps.length)+'%')
 box.dataset.state=style||'ready'
 box.dataset.index=index
 box.classList.toggle('unconfirmed',!!unconfirmed.length)
 const parts=steps.map((text,i)=>{
   const result=items[i]
   const status=stopped&&!result?'未执行':result?.name?(result.visible?'窗口已核对':result.note||(stopped?'文件已保存 · 窗口未确认':'文件已核对')):result?.draft?'草稿待审':result?.summary?'已整理':''
   return `<div class="${i<index?'complete':busy&&i===index?'working':''}"><i>${i<index?icon('check'):busy&&i===index?icon('loader-circle'):i+1}</i>${H(text)}<span>${H(status)}</span></div>`
 }).join('')
 // Keep the two live buttons in place across progress messages, including pointer-down.
 if(patch){
   box.querySelector('.workTop [data-progress]').textContent=index+' / '+steps.length
   box.querySelector('.workTop [role=status]').textContent=label
   const rows=box.querySelector('.workSteps')
   if(rows._html!==parts){rows.innerHTML=parts;rows._html=parts}
   if(prior.detail!==detail||prior.excerpt!==data.excerpt||prior.items[0]?.note!==items[0]?.note){
     const summary=box.querySelector('.workDetail')
     summary.textContent=detail
     if(data.excerpt)summary.insertAdjacentHTML('beforeend','<pre class="excerpt">'+H(data.excerpt)+'</pre>')
     if(items[0]?.note)summary.insertAdjacentHTML('beforeend','<small>'+H(items[0].note)+'</small>')
   }
   bottom()
   return
 }
 const fileItems=items.filter(x=>x.name),draftItems=items.filter(x=>x.draft)
 const shortcuts=!busy&&(fileItems.length+draftItems.length>1||unconfirmed.length)?'<div class="resultJumps">'+
  (fileItems.length?'<button class="link" data-do="locateResult" data-id="files">'+fileJumpContent(fileItems.length,unconfirmed.length)+'</button>':'')+
  (draftItems.length?btn('locateResult',draftItems.length+' 份草稿','file-pen-line','link','drafts'):'')+'</div>':''
 const files=fileItems.map(x=>`<div class="resultFile" data-file="${H(x.name)}" data-visible="${x.visible}">${icon(({sheet:'file-spreadsheet',doc:'file-text',text:'text',board:'globe'})[x.kind])}<span>${H(x.name)}</span>${x.visible?'':verifyButton(x.id)}${x.allowDefault?btn('openDefault','用默认应用打开','arrow-up-right','link',x.id):btn('reopenFile','打开','arrow-up-right','link',x.id)}${btn('showFile','位置','','link',x.id)}</div>`).join('')
 const drafts=draftItems.map(x=>`<div class="draftPane"><b>${Routes.outputs[x.kind]} · 仅在轻点内</b><textarea rows="4" data-kind="${x.kind}" spellcheck="false" aria-label="编辑汇报草稿">${H(r.drafts.get(x.kind)??x.draft)}</textarea><div class="row">${btn('copyDraft','复制草稿','copy','secondary')}${btn('handoff',x.kind==='wechat'?'打开微信':'打开飞书','arrow-up-right','link',x.kind)}<small>请手动粘贴，核对后发送</small></div></div>`).join('')
 let actions=''
 if(!stopped&&!done&&!busy&&!blocked){
   if(paused&&index)actions=`<div class="revise"><input aria-label="调整剩余步骤" maxlength="120" aria-keyshortcuts="Enter" placeholder="把微信换成飞书 / 先做看板">${btn('voiceEdit','说出修改','mic','link')}${btn('changeRoute','更新计划','','secondary')}</div><small class="revisionHint" role="status"></small>`
   actions+=`<div class="workActions">${data.occupied?btn('localRoute','保留读数，本机算','arrow-right','primary')+btn('startRoute','清零并继续','','secondary'):btn('startRoute',paused?'继续执行':'开始执行','arrow-right','primary')}${btn('editRoute',index?'结束流程':'返回修改','pen-line','secondary')}${!paused?btn('voiceRun','边做边听','mic','link'):''}</div>`
   if(!paused)actions+='<small>只新建文件，草稿留在轻点。移动鼠标暂停，Esc 停止。选「边做边听」可随时说出修改，听到后会在步骤间暂停，仅在本机转写。</small>'
 }
 if(busy)actions=`<div class="workActions">${btn('pauseRoute','暂停修改','','primary')}${btn('cancel','停止 · Esc','square','secondary')}<small><span data-ear></span></small></div>`
 if(!stopped&&blocked)actions=btn('editRoute','修改后重试','pen-line','secondary')
 const issue=stopped&&unconfirmed.length?'有 '+unconfirmed.length+' 个文件已保存，未确认窗口。可在下方打开原文件，无需重跑。':done&&unconfirmed.some(x=>x.needsScreen)?'已核对新文件，未能读取窗口。点右上角「检查权限」开启录屏，或直接打开下方文件。':data.occupied?'计算器显示 '+data.occupied+'，清零会移除原读数。请确认后继续。':data.problem||items[0]?.note||''
 box.innerHTML=`<div class="workTop"><b>${icon('boxes')}${H(data.reason)}<em data-progress>${index} / ${steps.length}</em></b>${shortcuts}<span role="status">${H(label)}</span></div><div class="workSteps">${parts}</div><div class="workDetail">${H(detail)}${data.excerpt?'<pre class="excerpt">'+H(data.excerpt)+'</pre>':''}${issue?'<small>'+H(issue)+'</small>':''}</div>${busy?'':files+drafts}${actions}`
 box.querySelector('.workSteps')._html=parts
 if(!busy&&r.amend&&box.querySelector('.revise input'))box.querySelector('.revise input').value=r.amend
 syncEar(r)
 if(!stopped)bottom()
}
function presentRoute(data,original){
 closeRoute()
 const box=document.createElement('div'),el=message('已排好步骤，可以一次运行。')
 el.appendChild(box)
 const r={box,original,data}
 box._r=r;liveRoute=r;renderRoute(r,data)
}
function stoppedRoute(r){
 if(!r.box.isConnected)return
 const items=r.data.items.slice()
 for(const [index,item] of r.saved||[]){
   if(!items[index])items[index]=item
 }
 const count=items.filter(Boolean).length
 renderRoute(r,{...r.data,stopped:true,done:false,occupied:null,paused:false,repair:'',problem:'',
   index:Math.max(r.data.index,count),items})
}
function closeRoute(){
 const r=liveRoute
 liveRoute=null;voiceEnd?.()
 if(r&&!r.data.done)stoppedRoute(r)
}
// A disk readback may finish just after Stop. Only update this task's existing card.
function routeReceipt({token,index,item}){
 if(!item?.verified||(!item.name&&!item.draft))return
 const r=Array.from(thread.querySelectorAll('.routeBox'),box=>box._r).find(r=>r?.data.token===token)
 if(!r||r.data.done||index<=0||index>=r.data.steps.length)return
 r.saved??=new Map()
 if(r.saved.has(index))return
 r.saved.set(index,item)
 if(r.data.stopped)stoppedRoute(r)
}
async function runRoute(r,hear=false,preserve=false){
 if(phase||r!==liveRoute||r.changing)return
 const edit=r.box.querySelector('.revise input')
 if(edit?.value.trim()){edit.focus();return notify('还有修改未应用，按回车更新计划，或清空后继续。')}
 if(r.talking)return notify('正在处理修改，核对后再继续。')
 voiceEnd?.()
 const seq=++sequence
 phase=hear?'正在开启本机语音':'正在准备';sync()
 r.seq=seq
 try{
  if(hear&&!(await startEar(r,true)))return
  if(seq!==sequence||r!==liveRoute)return
  renderRoute(r,r.data,true)
  r.started=true
  const data=await call('routeRun',{token:r.data.token,clear:!!r.data.occupied&&!preserve,listening:hear,preserve})
  if(seq!==sequence||r!==liveRoute)return
  if(!data.paused||!data.index||data.blocked||data.done||!r.talking)voiceEnd?.()
  if(data.index&&attached)attached=null
  renderRoute(r,data)
  if(data.paused&&pinned&&document.hasFocus())r.box.querySelector('.revise input')?.focus({preventScroll:true})
  if(data.done){
   record(r.original,data.detail+' · '+data.items.filter(i=>i.name).map(i=>i.name).join('、'))
   liveRoute=null
  }
 }catch(e){if(seq===sequence&&r===liveRoute){voiceEnd?.();renderRoute(r,{...r.data,blocked:!hear||r.started,problem:e.message})}}
 finally{if(r.seq===seq)r.seq=null;if(seq===sequence){phase='';sync();bottom()}}
}
// Update just the verified row. Keep focus, draft edits, unsent plan changes and scroll position.
function recordWindow(id,el){
 const box=el.closest('.workBox')
 if(!box)return
 const file=el.closest('.resultFile')
 const r=box._r
 const check=(file||box).querySelector('[data-do="checkFile"]')
 if(file&&r){
   const data=r.data,index=data.items.findIndex(x=>x?.id===id)
   if(index<0)return
   const item=data.items[index]
   item.visible=true;item.note='窗口已核对';delete item.needsScreen
   file.dataset.visible='true'
   const row=box.querySelector('.workSteps').children[index]
   row.querySelector('span').textContent='窗口已核对'
   const pending=data.items.filter(x=>x.name&&!x.visible)
   box.classList.toggle('unconfirmed',!!pending.length)
   const jump=box.querySelector('.resultJumps [data-id="files"]')
   if(jump)jump.innerHTML=fileJumpContent(data.items.filter(x=>x.name).length,pending.length)
   if(data.done)box.querySelector('.workTop [role=status]').textContent=pending.length?'文件已生成 · '+pending.length+' 个窗口待核对':'已完成'
   const hint=box.querySelector('.workDetail small')
   if(hint&&data.stopped)hint.textContent=pending.length?'还有 '+pending.length+' 个窗口待核对。':data.items[0]?.note||''
   if(hint&&data.done&&!pending.some(x=>x.needsScreen))hint.textContent=data.problem||data.items[0]?.note||''
 }else if(!r&&box._token===id){
   box.dataset.visible='true'
   box.querySelector('.workTop span').textContent=(box.dataset.state==='stopped'?'已停止 · ':'')+'已核对窗口'
   const row=box.querySelector('.workSteps>div:last-child')
   row.className='complete'
   row.querySelector('i').innerHTML=icon('check')
   row.lastChild.textContent='窗口已核对'
 }else return
 if(check){
   const next=check.nextElementSibling
   if(document.activeElement===check)next?.focus({preventScroll:true})
   check.remove()
 }
}
async function inspectResult(name,id,el){
 if(phase)return
 const seq=++sequence
 el.disabled=true
 phase=name==='handoff'?'正在打开软件':name==='checkFile'?'正在核对已有窗口':'正在核对并打开文件'
 sync()
 try{
   const result=await call(name,id)
   if(seq!==sequence||!el.isConnected)return
   if(name==='handoff'){
     el.dataset.started=String(result.launched)
     el.textContent='再打开'+result.name
     notify('已请求打开'+result.name+'，请自行核对接收人。')
   }else{
     if(result===true)recordWindow(id,el)
     notify(result?'已核对文件和窗口':name==='checkFile'?'未找到匹配窗口。请让原文件显示在前台后再核对。':'已请求打开，请检查窗口')
   }
 }catch(e){if(seq===sequence)notify(e.message)}
 finally{el.disabled=false;if(seq===sequence){phase='';sync()}}
}
async function routeAction(name,el,id){
 const r=el.closest('.routeBox')?._r
 if(name==='locateResult'&&r){
   const target=id==='files'?(r.box.querySelector('.resultFile[data-visible="false"]')||r.box.querySelector('.resultFile')):r.box.querySelector('.draftPane')
   if(!target)return
   const top=r.box.querySelector('.workTop').getBoundingClientRect()
   thread.scrollTop+=target.getBoundingClientRect().top-thread.getBoundingClientRect().top-top.height-8
   pinned=atLatest();lastTop=thread.scrollTop;updateLatest()
   target.querySelector('button,textarea')?.focus({preventScroll:true})
   return
 }
 if(name==='pauseRoute'){await call('pauseRoute');return}
 if(phase)return
 if(name==='copyDraft'){await navigator.clipboard.writeText(el.closest('.draftPane').querySelector('textarea').value);notify('已复制，没有发送');return}
 if(name==='handoff')return inspectResult(name,id,el)
 if(!r||r!==liveRoute)return
 if(name==='startRoute'||name==='voiceRun'||name==='localRoute')return runRoute(r,name==='voiceRun',name==='localRoute')
 if(name==='editRoute'){
   const again=!r.data.index||r.data.blocked
   voiceEnd?.();await call('cancel');if(r!==liveRoute)return;closeRoute()
   if(again){task.value=r.original;task.focus()}
   sync();return
 }
 if(r.changing)return
 if(name==='suggestRevision'){
   const input=r.box.querySelector('.revise input')
   if(!input||input.readOnly)return
   input.value=id;input.dispatchEvent(new Event('input',{bubbles:true}));input.focus({preventScroll:true})
   if(pinned)bottom()
   return
 }
 if(name==='voiceEdit'){
   if(voiceEnd){voiceEnd();return}
   if(r.box.querySelector('.revise input')?.value.trim())return notify('请先更新计划或清空已有文字。')
   await startEar(r,false);return
 }
 if(name==='changeRoute'){
   const text=r.box.querySelector('.revise input').value.trim()
   if(!text)return notify('先输入调整内容。')
   voiceEnd?.()
   r.changing=true
   const input=r.box.querySelector('.revise input')
   input.readOnly=true
   try{
     const data=await call('routeChange',{token:r.data.token,text})
     if(r!==liveRoute)return
     r.amend='';renderRoute(r,data);if(data.done)liveRoute=null
     else notify('计划已更新，核对后点「继续执行」。')
   }finally{r.changing=false;input.readOnly=false}
 }
}
window.light.on((name,v)=>{
 if(name==='delta'&&v?.saved?.type==='route')routeReceipt(v.saved)
 if(name==='pausing'&&liveRoute?.seq===sequence){phase='正在收好当前步骤';sync()}
 if(name==='delta'&&v?.route&&liveRoute?.seq===sequence&&liveRoute.data.token===v.route.token&&v.route.index>=liveRoute.data.index){
   renderRoute(liveRoute,v.route,true);phase=v.route.repair||v.route.steps[v.route.index]||'正在核对';sync()
 }
 if(name==='delta'&&v?.follow&&phase){phase=v.follow.text;sync()}
})
// Local voice activity detection. Pause on speech onset, not after transcription.
// Audio is discarded once the correction is shown. Speech never approves a new action.
function revisionHint(r,change,label){
 const hint=r.box.querySelector('.revisionHint')
 const input=r.box.querySelector('.revise input')
 const value=input.value.trim()
 hint.dataset.kind='';input.removeAttribute('aria-invalid')
 change.disabled=false
 change.textContent='更新计划'
 if(!value){
   hint.textContent=r.ear==='writing'?'正在本机转写，核对后再继续。':r.talking?'已暂停，请说完修改。':label?'已暂停，可点右侧语音按钮取消。':''
   if(label)return
   const pending=r.data.steps.slice(r.data.index)
   const suggestions=[]
   for(const [from,to] of [['微信','飞书'],['飞书','微信']]){
      if(pending.includes(from+'草稿')&&!r.data.steps.includes(to+'草稿'))suggestions.push('把'+from+'换成'+to)
   }
   if(pending.includes('Chrome 看板'))suggestions.push('跳过看板')
   if(pending.length>1)suggestions.push('先做'+pending[1])
   if(!suggestions.length)suggestions.push('跳过'+pending[0])
   hint.dataset.kind='shortcuts'
   hint.innerHTML='试试'+suggestions.slice(0,2).map(text=>btn('suggestRevision',text,'','link',text)).join('')
   return
 }
 try{
   const {next,removed}=Routes.previewRevision(value,r.data)
   hint.dataset.kind='preview'
   hint.innerHTML='<b>'+(next.length?'调整后':'更新后结束流程')+'</b> '+H(next.join(' → '))+
    (removed.length?'<span>不再执行 '+H(removed.join('、'))+'</span>':'')
   if(!next.length)change.textContent='确认结束'
 }catch(e){
   hint.dataset.kind='error'
   hint.textContent=e.message
   input.setAttribute('aria-invalid','true')
   change.disabled=true
 }
 hint.insertAdjacentHTML('beforeend',btn('suggestRevision','清空','','link',''))
}
function syncEar(r){
 const btn=r.box.querySelector('[data-do="voiceEdit"]')
 const status=r.box.querySelector('[data-ear]')
 const label={opening:'取消开启',listening:'停止聆听',writing:'取消转写'}[r.ear]
 if(btn){
  const pending=!!r.box.querySelector('.revise input')?.value.trim()
  const change=r.box.querySelector('[data-do="changeRoute"]')
  const resume=r.box.querySelector('[data-do="startRoute"]')
  if(change&&resume){
    change.classList.toggle('primary',pending)
    change.classList.toggle('secondary',!pending)
    resume.disabled=pending||!!label
    revisionHint(r,change,label)
  }
  btn.setAttribute('aria-pressed',String(!!label))
  btn.innerHTML=icon(label?'square':'mic')+(label||'说出修改')
 }
 if(status)status.textContent=r.ear==='writing'?'正在本机转写':r.talking?'已听到 · 请说完修改':r.ear?'正在听 · 说话会暂停':'移动鼠标可接管'
}
function manualRevision(e){
 const r=liveRoute
 if(!r||!e.target.matches?.('.revise input')||!r.box.contains(e.target))return
 voiceEnd?.()
 r.amend=e.target.value
 syncEar(r)
}
document.addEventListener('input',manualRevision)
document.addEventListener('compositionstart',manualRevision)

async function startEar(r,run){
 voiceEnd?.()
 let stream,ctx,node,input,timer,transcription
 const ear=localEar()
 const current=()=>voiceEnd===end&&liveRoute===r
 function release(){
  clearTimeout(timer)
  if(node){node.onaudioprocess=null;node.disconnect();node=null}
  if(input){input.disconnect();input=null}
  if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}
  if(ctx){ctx.close().catch(()=>{});ctx=null}
 }
 function end(){
  release();ear.clear()
  if(voiceEnd!==end)return
  if(transcription)call('cancelTranscription',transcription).catch(()=>{})
  if(run&&r.ear==='opening'&&sequence===r.seq){
    sequence++;phase='';sync()
  }
  voiceEnd=null;r.talking=false;r.ear='';syncEar(r)
 }
 // Own the whole request, including the permission sheet and delayed transcript.
 voiceEnd=end;r.ear='opening';syncEar(r)
 try{
  const allowed=await call('mic')
  if(!current())return false
  if(!allowed)throw Error('请允许麦克风，或直接输入修改。')
  stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1},video:false})
  if(!current()){release();return false}
  ctx=new AudioContext({sampleRate:ear.rate})
  node=ctx.createScriptProcessor(ear.block,1,1);input=ctx.createMediaStreamSource(stream)
  input.connect(node);node.connect(ctx.destination)
  await ctx.resume()
  if(!current())return false
 }catch(e){if(!current())return false;r.ear='';end();throw e}
 timer=setTimeout(()=>{end();notify('本次聆听结束')},run?60000:14000)
 r.ear='listening';syncEar(r)
 if(!run)notify('正在听，请说出修改，停顿后自动转写。')
 node.onaudioprocess=async e=>{
   if(!current()||!node)return
   const {onset,pcm}=ear.push(e.inputBuffer.getChannelData(0))
   if(onset){
     r.talking=true;syncEar(r)
     if(run)call('pauseRoute',r.data.token).catch(()=>{})
     call('warmVoice').catch(()=>{})
   }
   if(!pcm)return
   release();r.ear='writing';syncEar(r)
   try{
     transcription=crypto.randomUUID()
     const txt=await call('amendVoice',{id:transcription,samples:pcm})
     if(!current())return
     const edit=r.box.querySelector('.revise input')
     if(edit?.value.trim())return
     r.amend=txt
     if(edit)edit.value=txt
     notify('请核对转写和剩余步骤。')
   }catch(e){if(current())notify(e.message)}
   finally{transcription=null;end()}
 }
 return true
}
