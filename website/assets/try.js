'use strict'
;(()=>{
 const root=document.getElementById('try')
 if(!root||typeof window.qingCommand!=='function')return
 const el=selector=>root.querySelector(selector)
 const t=(cn,en)=>document.documentElement.lang==='en'?en:cn
 const list=el('#sample-rows'),state=el('#trial-state'),input=el('#phrase')
 const projects=t(['春季拍摄','采访提纲','海报设计','剪辑初稿','字幕校对','封面评审','预告片','上线准备','回访记录','项目复盘'],
                  ['Spring shoot','Interview','Poster','Rough cut','Captions','Cover art','Trailer','Launch','Feedback','Retrospective'])
 const initial=2,visible=4
 let offset=initial,queue=[],timer=null,done=0
 function draw(){
  el('#position').textContent=(offset+1)+'–'+(offset+visible)+' / '+projects.length
  list.replaceChildren(...projects.slice(offset,offset+visible).map((name,i)=>{
   const row=document.createElement('div'),index=document.createElement('span')
   index.textContent=String(offset+i+1).padStart(2,'0')
   row.append(index,name)
   return row
  }))
 }
 function clear(){
  clearTimeout(timer)
  const count=queue.length
  queue=[]
  root.removeAttribute('data-running')
  return count
 }
 const canceled=n=>n?t('已取消 '+n+' 步。','Canceled '+n+' pending step'+(n===1?'':'s')+'. '):''
 function stop(){
  const n=clear()
  state.textContent=n?canceled(n)+t('已停止。','Stopped.'):t('没有等待中的操作。','Nothing pending.')
 }
 function step(prefix=''){
  const up=queue.shift().scroll==='up'
  if(up?offset===0:offset===projects.length-visible){
   clear()
   state.textContent=prefix+(up?t('已到顶部。','At the top.'):t('已到底部。','At the bottom.'))
   return
  }
  offset+=up?-1:1
  draw()
  done++
  const label=up?t('向上滚动','Scrolled up'):t('向下滚动','Scrolled down')
  state.textContent=prefix+label+' · '+done+' / '+(queue.length+done)+(queue.length?t('，现在可以改口。',' · Change direction now.') : t('，已完成。',' · Done.'))
  if(queue.length){
   root.dataset.running='true'
   timer=setTimeout(step,2200)
  }else clear()
 }
 function run(phrase){
  const plan=window.qingCommand(phrase)
  if(plan?.stop)return stop()
  const prefix=canceled(clear())
  if(!plan?.steps?.length||!plan.steps.every(s=>s?.scroll==='up'||s?.scroll==='down')){
   state.textContent=prefix+t('未执行。请试试「向上滚动」或「向下滚动两次」。','No action. Try 向上滚动 or 向下滚动两次.')
   return
  }
  document.getElementById('player')?.pause()
  queue=plan.steps.slice()
  done=0
  step(prefix)
 }
 function reset(){
  clear()
  offset=initial
  input.value=''
  draw()
  state.textContent=t('等待第一条口令。','Ready for your first command.')
 }
 for(const b of root.querySelectorAll('[data-command]'))b.onclick=()=>run(b.dataset.command)
 el('#reset-trial').onclick=reset
 el('#run-trial').onclick=()=>run(input.value)
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&!e.repeat)run(input.value)}
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&queue.length)stop()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&queue.length)stop()})
 window.addEventListener('pagehide',()=>{if(queue.length)stop()})
 reset()
 el('.try-grid').hidden=false
 el('details').hidden=false
})()
