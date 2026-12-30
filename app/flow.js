'use strict'
let liveWork
function presentWork(plan,original){
 const el=message(plan.reason)
 const box=document.createElement('div');box.className='workBox actionUI'
 box.innerHTML=`<div class="workTop"><b>${icon('app-window')}本机任务</b><span>确认后执行</span></div>
 <div class="workSteps">${plan.steps.map((step,i)=>`<div><i>${i+1}</i>${H(step)}</div>`).join('')}</div>
 <div class="workDetail">${H(plan.detail)}</div>
 <div class="workActions">${btn('runWork','确认执行','arrow-right','primary',plan.token)}${btn('editWork','修改指令','pen-line','secondary')}<small>只新建文件，不覆盖原件</small></div>`
 box._prompt=original;el.appendChild(box)
 bottom()
}
function verifyButton(id){
 return '<button class="link" data-do="checkFile" data-id="'+H(id)+'" title="只核对窗口，不会重复打开文件">'+icon('refresh-cw')+'核对窗口</button>'
}
function documentControls(id,visible=false,alternate=false){
 return (visible?'':verifyButton(id))+(alternate?btn('openDefault','用默认应用打开','arrow-up-right','secondary',id):btn('reopenFile','打开文件','arrow-up-right','primary',id))+btn('showFile','显示位置','app-window','secondary',id)
}
function stoppedWork(box){
 const item=box._saved
 box.classList.remove('actionUI')
 box.dataset.state='stopped'
 box.querySelector('.workTop span').textContent=item?'已停止 · 文件已核对':'已停止'
 const controls=box.querySelector('.workActions')
 controls.replaceChildren()
 box.querySelectorAll('.working').forEach(el=>{
   el.classList.remove('working')
   el.querySelector('i').textContent='·'
 })
 if(!item)return
 delete box.dataset.occupied
 box.dataset.out=item.name;box.dataset.visible='false'
 const steps=box.querySelectorAll('.workSteps>div')
 paintWork(box,steps.length-1)
 const last=steps[steps.length-1]
 last.className='';last.querySelector('i').textContent='·'
 last.lastChild.textContent='未确认应用窗口'
 box.querySelector('.workDetail').innerHTML='<b>'+H(item.summary)+'</b><small>'+H(item.name)+'</small>'
 controls.innerHTML=documentControls(item.id)
}
function paintWork(box,index){
 box.querySelectorAll('.workSteps>div').forEach((row,i)=>{
   row.className=i===index?'working':i<index?'complete':''
   row.querySelector('i').innerHTML=i===index?icon('loader-circle'):i<index?icon('check'):i+1
 })
}
window.light.on((name,event)=>{
 if(name==='delta'&&event?.saved?.type==='work'){
   const {token,item}=event.saved
   const box=Array.from(thread.querySelectorAll('.workBox')).find(el=>el._token===token)
   if(!box||!item.verified||box._saved)return
   box._saved=item
   if(box.dataset.state==='stopped')stoppedWork(box)
   return
 }
 const w=event?.work
 if(name!=='delta'||!w||liveWork?.token!==w.token||liveWork.seq!==sequence)return
 const box=liveWork.box
 paintWork(box,w.index)
 phase=box.querySelectorAll('.workSteps>div')[w.index].textContent
 box.querySelector('.workTop span').textContent=phase
 sync()
})
async function runWork(token,button){
 if(phase)return
 const box=button.closest('.workBox')
 const seq=++sequence,started=performance.now()
 if(button.dataset.do==='localWork')box.querySelector('.workSteps>div').lastChild.textContent='保留计算器，改用本机计算'
 box._token=token
 phase='正在启动本机任务';liveWork={seq,box,token};sync()
 const controls=box.querySelector('.workActions'),state=box.querySelector('.workTop span')
 controls.innerHTML=btn('cancel','停止 · Esc','square','secondary')
 paintWork(box,0);bottom()
 try{
   const out=await call('work',token)
   if(seq!==sequence)return
   if(out.localToken){
     state.textContent='等待选择'
     paintWork(box,-1)
     if(out.occupied)box.dataset.occupied=out.current
     else delete box.dataset.occupied
     const detail=box.querySelector('.workDetail')
     const reason=out.occupied?'计算器显示 '+out.current+'，清零会移除这个读数。':out.issue==='access'?'系统还没允许轻点操作计算器。':'计算器没有处于基本模式。'
     detail.textContent=reason+' 可以保留现场，用本机计算结果继续新建文件。'
     controls.innerHTML=btn('localWork','保留现场，本机算','arrow-right','primary',out.localToken)+
       (out.occupied?btn('runWork','清零并继续','','secondary',out.token):out.issue==='access'?btn('welcome','权限向导','shield-check','secondary'):'')+
       btn('editWork','返回修改','pen-line','secondary')
     return
   }
   delete box.dataset.occupied
   const secs=((performance.now()-started)/1000).toFixed(1)
   state.textContent=(out.visible?'已核对窗口':'文件已校验')+' · '+secs+' 秒'
   box.classList.remove('actionUI')
   box.dataset.out=out.name;box.dataset.visible=String(out.visible)
   paintWork(box,out.visible?out.steps.length:out.steps.length-1)
   if(!out.visible){
      const last=box.querySelector('.workSteps>div:last-child')
      last.className='';last.querySelector('i').textContent='·'
      last.lastChild.textContent=out.timedOut?'默认应用未回应，文件已保留':out.dispatched?'已请求打开，未能确认窗口':'未打开应用，文件已保留'
   }
   box.querySelector('.workDetail').innerHTML=`<b>${H(out.summary)}</b><small>${H(out.name)}</small>`
   controls.innerHTML=documentControls(token,out.visible,out.allowDefault)
   record(box._prompt,(out.local?'本机计算 · ':'')+out.summary+' · '+out.name)
 }catch(e){
   if(seq!==sequence)return
   if(box._saved){stoppedWork(box);return}
   state.textContent='已暂停'
   box.querySelector('.working')?.classList.remove('working')
   box.querySelector('.workDetail').textContent=e.message
   controls.innerHTML=btn('editWork','修改指令','pen-line','primary')+(/辅助功能|录屏/.test(e.message)?btn('welcome','权限向导','shield-check','secondary'):'')
   if(!task.value)task.value=box._prompt
 }finally{
   if(liveWork?.seq===seq)liveWork=null
   if(seq===sequence){phase='';sync();bottom()}
 }
}
