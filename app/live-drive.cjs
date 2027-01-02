'use strict'
const {randomUUID}=require('node:crypto')
const {pointerWatch}=require('./pointer-watch.cjs')
const {risk}=require('./core.cjs')
const {intent,localPlan,clean}=require('./local.cjs')
const {sequenceFor,harmless,validFrame,settled}=require('./live.cjs')

// Only microphone PCM and the dedicated command box can enter this parser.
// Neither transcripts of the assistant nor content read from a window can.
function command(text){
 if(typeof text!=='string'||!text.trim()||text.length>220)return null
 const raw=text.normalize('NFKC').trim().replace(/[。.!！]+$/u,'').trim()
 if(/^(?:请)?(?:先)?(?:停|停止|停下|听一下|暂停|取消|算了|等一下|等一等|别动|停一下|停一停|停止操作|取消操作|不要继续|别继续)(?:吧|了)?$/.test(raw))return {stop:true}
 if(risk.test(raw)||/[?？]|不[用要能想行是]|别|禁止|如何|为什么|怎么|可不可以|能否|是否|假如|如果|解释|吗$|呢$|撤销|终止|忽略|执行代码|打开链接|关闭窗口/.test(raw))return null
 const task=raw.replace(/^((?:请)?(?:帮我)?)再(?=.{1,18}框输入)/,'$1在').replace(/^(?:(?:停一下|听一下|停下|暂停|停|等一下)[,，\s]*)?(?:还是)?(?:改成|改为|换成|换为)[,，\s]*/,'')
 // ASR often omits the question mark. A question about an action is not
 // authorization to execute it. Keep explicitly dictated field contents intact.
 const instruction=task.replace(/^((?:请)?(?:帮我)?(?:在|往|向).{1,22}?(?:输入|填入|填写)).+$/,'$1')
 if(/什么意思|是什么|是啥|有什么|会怎样|会发生|会不会|为什么|在哪|哪个|哪儿|哪一|能不能|好不好|行不行|对不对|可以不|还是|或者|要不要|有没有|是不是|吗|呢|么$/.test(instruction))return null
 const count=task.match(/^((?:请)?(?:帮我)?(?:向|往)?[上下](?:滚动|滑动|翻))([1-6一二两三四五六])次$/)
 if(count){
  const n=Number(count[2])||'一二三四五六'.indexOf(count[2].replace('两','二'))+1
  const step=intent(count[1],'act')
  if(step?.scroll)return {task,steps:Array(n).fill(step)}
 }
 const steps=sequenceFor(task)
 if(steps)return {task,steps}
 const type=task.match(/^(?:请)?(?:帮我)?(?:在|再|往|向)(.{1,22}?)(?:里|中)?(?:输入|填入|填写)[「“]?(.+?)[」”]?$/)
 const one=intent(type?'在'+type[1]+'输入「'+type[2]+'」':task,'act')
 if(one?.click||one?.scroll||one?.type)return {task,steps:[one]}
 // No implicit actions on free-form Q&A. Unknown actions always require a review.
 if(/^(?:请)?(?:帮我|给我)(?:把|将|在|选中|切换|打开|展开|选择|定位到|调到|滚到|找到|查看|显示)/.test(task))return {task,steps:[null]}
 return null
}

// 16 ms windows regardless of IPC batching. The first 64 ms of speech fence
// previous work locally, before the remote VAD or an ASR transcript arrives.
function segmenter(onStart,onEnd,onLong){
 let ring=[],partial=[],voiced=0,quiet=0,clip=null,skip=false
 function reset(){ring=[];partial=[];voiced=quiet=0;clip=null;skip=false}
 function block(b){
  let power=0
  for(const x of b)power+=x*x
  const loud=power>b.length*360*360
  quiet=loud?0:quiet+1
  if(skip){if(quiet>=27)reset();return}
  if(!clip){
   ring.push(b)
   if(ring.length>16)ring.shift()
   voiced=loud?voiced+1:Math.max(0,voiced-1)
   if(voiced>=4){clip=ring;ring=[];onStart()}
   return
  }
  clip.push(b)
  if(clip.length>650){reset();skip=true;onLong();return}
  if(quiet>=27){
   const samples=new Float32Array(clip.length*256)
   let i=0
   for(const frame of clip)for(const x of frame)samples[i++]=x/32768
   reset();onEnd(samples)
  }
 }
 return {reset,feed(pcm){for(const x of pcm){partial.push(x);if(partial.length===256){const b=partial;partial=[];block(b)}}}}
}

// The same static desktop may be converted through different YUV surfaces.
// Compare decoded pixels, with a tighter budget at the proposed target.
function samePixels(a,b,p){
 if(!a||!b||!a.width||!a.height||a.width!==b.width||a.height!==b.height||
    a.bytes?.length!==a.width*a.height*4||a.bytes.length!==b.bytes?.length)return false
 let global=0,local=0
 const limit=Math.min(160,Math.ceil(a.width*a.height*.00012))
 const x=p?.x*a.width,y=p?.y*a.height
 for(let i=0;i<a.bytes.length;i+=4){
  const d=Math.abs(a.bytes[i]-b.bytes[i])+Math.abs(a.bytes[i+1]-b.bytes[i+1])+Math.abs(a.bytes[i+2]-b.bytes[i+2])
  if(d<66)continue
  if(++global>limit)return false
  if(p&&Math.abs((i/4)%a.width-x)<55&&Math.abs(Math.floor(i/4/a.width)-y)<34&&++local>6)return false
 }
 return true
}
function createDrive({native,speech,plan,signal,target,watch,verify,emit,decode,primeOCR=false,cursor,canActivate=()=>false,now=Date.now}){
 const ident={id:target.id,pid:target.pid}
 let pendingFrame
 let job,muted=false,frames=[],lastAudio=-Infinity,lastFrame=-Infinity
 function status(state,label,extra={}){if(!signal.aborted)emit({state,label,...extra})}
 function cancel(){
  const old=job
  job=null
  if(!old)return
  old.finish?.('cancelled')
  old.resolveLabel?.(null)
  old.controller.abort()
  speech.cancel(old.id)
  clearTimeout(old.timer);clearInterval(old.takeover)
 }
 function begin(){
  cancel()
  const controller=new AbortController()
  return job={controller,signal:controller.signal,id:randomUUID()}
 }
 // Server VAD joins an existing locally heard utterance, never the reverse.
 // The model may suggest a label. It cannot start a job, approve it, invent
 // input text, supply a coordinate, or carry a suggestion into another turn.
 function bindTurn(){
  const j=job
  if(!j?.voice||j.bound||muted||signal.aborted)return
  j.bound=true
  return label=>{
   if(j!==job&&!j.complete)return 'cancelled'
   j.resolveLabel(typeof label!=='string'||risk.test(label)?null:clean(label))
   return j.result
  }
 }
 async function suggestion(j){
  if(!j.voice||!j.bound)return
  let timer
  try{return await Promise.race([j.suggestion,new Promise(r=>{timer=setTimeout(()=>r(null),2350)})])}
  finally{clearTimeout(timer)}
 }
 function check(j){
  verify()
  if(!j||j!==job||j.signal.aborted||signal.aborted||muted)throw Error('已停止')
  if(now()-lastAudio>1350||now()-lastFrame>2600)throw Error('窗口或语音暂停，请等画面恢复再说。')
 }
 function fail(j,e){
  if(j!==job||signal.aborted)return
  cancel()
  status('stopped',String(e.message||'已停止').slice(0,135))
 }
 // Read the next frame from the live track, not a second OS capture session.
 // A nonce binds each sample to one instruction, session, and frame request.
 function nextFrame(j){
  return new Promise((resolve,reject)=>{
   const nonce=randomUUID()
   const abort=()=>finish(null)
   const timer=setTimeout(abort,1400)
   function finish(frame){
    pendingFrame=null;clearTimeout(timer);j.signal.removeEventListener('abort',abort)
    if(frame)resolve(frame)
    else reject(Error('未收到新的窗口视频帧，已停止。'))
   }
   pendingFrame={nonce,finish}
   j.signal.addEventListener('abort',abort,{once:true})
   emit({state:'frame',nonce})
  })
 }
 function receive({nonce,width,height,base64}){
  if(!pendingFrame||nonce!==pendingFrame.nonce)return false
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<80||height<50||width>1440||height>1440||
    Math.abs(width/height/(target.w/target.h)-1)>.025||typeof base64!=='string'||base64.length>3000000||
    !/^\/9j\/[0-9A-Za-z+/]+=*$/.test(base64)){pendingFrame.finish(null);return false}
  pendingFrame.finish({...target,width,height,base64})
  return true
 }
 async function capture(j){
  check(j)
  const frame=await nextFrame(j)
  check(j)
  if(!validFrame(target,frame)||!frame.base64)throw Error('窗口已改变，未继续操作。')
  return frame
 }
 async function focus(j){
  check(j)
  if(canActivate()){
   const row=await native('activate',ident,j.signal)
   check(j)
   if(!validFrame(target,row))throw Error('无法核实当前窗口。')
   // Discard the first frame after activation. It may still contain the
   // inactive title bar or a frame buffered before the window came forward.
   await nextFrame(j)
   check(j)
  }
 }
 function monitor(j){
  if(!cursor||!Number.isFinite(target.x)||!Number.isFinite(target.y))return
  clearInterval(j.takeover)
  const tracker=j.pointer=pointerWatch(cursor())
  j.takeover=setInterval(()=>{
   if(j===job&&tracker.takeover(cursor()))fail(j,Error('你已移动鼠标，剩余动作已停止。'))
  },65)
  j.takeover.unref?.()
 }
 function review(j,p){
  clearInterval(j.takeover)
  return new Promise((resolve,reject)=>{
   const token=randomUUID(),until=now()+15000
   j.approve=value=>{
    if(value!==token||now()>=until)return false
    j.approve=null;clearTimeout(j.timer);resolve();return true
   }
   const abort=()=>reject(Error('已取消'))
   j.signal.addEventListener('abort',abort,{once:true})
   j.timer=setTimeout(()=>reject(Error('确认已过期，请重新下达指令。')),15000)
   status('review',(p.source?'千问建议 · ':'')+(p.action==='type'?'向「'+p.label+'」输入「'+p.text+'」':p.action==='scroll'?(p.direction==='up'?'向上':'向下')+'滚动':'点击「'+p.label+'」')+'？',{token,x:p.x,y:p.y})
  })
 }
 // OCR may overlap speech on macOS. It can only prepare local candidates.
 // A fresh target and a matching video frame are still mandatory for action.
 function prefetch(j,frame){
  if(!primeOCR||!frame||j.signal.aborted)return
  j.prepared={frame,rows:native('ocr',{...ident,live:true,base64:frame.base64},j.signal).catch(()=>null)}
 }
 async function run(j,text){
  check(j)
  const parsed=command(text)
  if(!parsed||parsed.stop){
   cancel()
   return status('idle',parsed?.stop?'已停止操作，可以继续对话。':'未执行 · '+String(text).slice(0,68))
  }
  const {steps,task}=parsed,startedAt=now()
  monitor(j)
  status('understood',task,{task,total:steps.length})
  for(let i=0;i<steps.length;i++){
   const step=steps[i],prefix=(i+1)+' / '+steps.length+'  '
   check(j)
   if(pendingFrame)pendingFrame.finish(null)
   await watch();check(j)
   await focus(j)
   const frame=await capture(j)
   if(step?.click||step?.type)status('locating',prefix+'正在识别「'+step.text+'」',{step:i+1,total:steps.length})
   const cache=new Map()
   function decoded(data){
    if(!cache.has(data)){
     if(cache.size>=3)cache.delete(cache.keys().next().value)
     cache.set(data,decode(data))
    }
    return cache.get(data)
   }
   function sameImage(a,b,point){
    return a===b||!!decode&&samePixels(decoded(a),decoded(b),point)
   }
   const screen={url:'data:image/jpeg;base64,'+frame.base64,width:frame.width,height:frame.height}
   let rows=[]
   const infer=!step&&j.voice&&j.bound
   const proposed=infer?suggestion(j):null
   if(infer||step&&!step.scroll){
    const early=j.prepared
    const cached=early&&sameImage(frame.base64,early.frame.base64)?await early.rows:null
    check(j)
    rows=cached||await native('ocr',{...ident,live:true,base64:frame.base64},j.signal)
   }
   j.prepared=null
   check(j)
   if(rows.length>=200)throw Error('窗口文字过多，无法排除同名按钮。')
   let p=localPlan(step,rows,screen,'act')
   if(infer){
    const label=await proposed
    check(j)
    if(label){
     const candidate=localPlan({click:true,text:label},rows,screen,'act')
     if(candidate?.action==='click')p={...candidate,local:false,source:'Qwen'}
    }
   }
   if(!p&&steps.length===1&&plan){
    status('planning','正在核对窗口 · '+task)
    const recent=frames.filter(f=>now()-f.at<=3600)
    p=await plan({signal:j.signal,task,screen,frames:recent.map(f=>({at:f.at-recent[0].at,jpeg:f.jpeg}))})
    check(j)
   }
   if(!p||!['click','scroll','type'].includes(p.action)||risk.test([p.label,p.text,p.reason].join(' ')))throw Error(p?.reason||'没找到唯一的按钮，请说出按钮原文。')
   if(p.action==='type'&&(!step?.type||p.text!==step.type))throw Error('请输入确切文字，轻点不会自行填写。')
   if(!p.local||!harmless(p,rows,true)){
    await review(j,p)
    check(j);monitor(j);await focus(j)
   }
   const [fresh]=await Promise.all([capture(j),watch()])
   if(!sameImage(fresh.base64,frame.base64,p))throw Error('画面发生变化，已取消原位置的操作。')
   check(j)
   // The last frame may arrive between two pointer polling ticks.
   if(j.pointer?.takeover(cursor()))throw Error('你已移动鼠标，剩余动作已停止。')
   status('applying',prefix+p.label,{step:i+1,total:steps.length})
   const finish=j.pointer?.begin({x:target.x+p.x*target.w,y:target.y+p.y*target.h})
   await native('apply',{...ident,w:target.w,h:target.h,action:p.action,x:p.x,y:p.y,text:p.text,direction:p.direction},j.signal)
   finish?.(true)
   check(j)
   status('checking',prefix+'核对画面变化')
   const prime=primeOCR&&steps[i+1]?.click?f=>prefetch(j,f):undefined
   const after=await settled({sample:()=>capture(j),prior:target,before:frame.base64,signal:j.signal,sameImage,prime})
   check(j)
   if(after.unstable||sameImage(after.base64,frame.base64))throw Error('已操作一次，画面变化不明确，未重复操作。')
   // A different window must not count as evidence that this step worked.
   await watch();check(j)
   status('observed',prefix+'已核对窗口与画面变化',{step:i+1,total:steps.length})
  }
  check(j)
  clearInterval(j.takeover)
  job=null;j.complete=true;j.finish?.('changed');j.controller.abort()
  const elapsed=Math.max(0,now()-startedAt)
  status('done','已执行 '+steps.length+' 步 · 画面已更新 · '+(elapsed/1000).toFixed(1)+' 秒',{count:steps.length,task,elapsed})
 }
 const voice=segmenter(()=>{
  const interrupted=!!job
  const j=begin()
  // Warm again at speech onset after idle expiry or a cancelled decoder.
  speech.warm()
  j.voice=true
  j.result=new Promise(resolve=>{j.finish=resolve})
  j.suggestion=new Promise(resolve=>{j.resolveLabel=resolve})
  status('listening',interrupted?'已中断上一步 · 正在听':'正在听指令',{interrupted})
  if(primeOCR&&now()-lastFrame<2000)capture(j).then(frame=>prefetch(j,frame)).catch(()=>{})
 },samples=>{
  const j=job
  if(!j)return
  status('decoding','正在本机识别指令')
  const waiting=setTimeout(()=>{
   if(job===j&&!j.signal.aborted)status('decoding','仍在本机识别 · 可点停止操作')
  },1800)
  waiting.unref?.()
  const clear=()=>clearTimeout(waiting)
  j.signal.addEventListener('abort',clear,{once:true})
  speech.transcribe({id:j.id,samples}).finally(()=>{
   clear();j.signal.removeEventListener('abort',clear)
  }).then(text=>run(j,text)).catch(e=>fail(j,e))
 },()=>{cancel();status('idle','指令超过 10 秒，请分开说。')})
 function pause(){
  cancel();voice.reset();frames=[];lastFrame=lastAudio=-Infinity
 }
 function control({action,token,text,frame}){
  if(action==='frame'&&frame)return receive(frame)
  verify()
  if(action==='pause'||action==='mute'||action==='resume'){
   pause()
   if(action!=='pause')muted=action==='mute'
   status('idle',muted?'已静音 · 操作已停止':action==='resume'?'已恢复 · 请说新指令':'已停止操作 · 可以继续说')
   return true
  }
  if(muted||signal.aborted)return false
  if(action==='approve')return !!job?.approve?.(token)
  if(action!=='submit'||typeof text!=='string'||!text.trim()||text.length>220)return false
  voice.reset()
  const j=begin()
  run(j,text).catch(e=>fail(j,e));return true
 }
 function push({pcm,jpeg}){
  if(muted||signal.aborted)return
  const at=now()
  if(at-lastAudio>1350&&lastAudio!==-Infinity){pause();status('idle','音频曾中断，请重新说。')}
  lastAudio=at
  if(jpeg&&at-lastFrame>=900){
   lastFrame=at
   frames.push({at,jpeg:'data:image/jpeg;base64,'+jpeg})
   if(frames.length>3)frames.shift()
  }
  voice.feed(pcm)
 }
 const watchdog=setInterval(()=>{
  if(job&&(now()-lastAudio>1350||now()-lastFrame>2600)){
   pause();status('idle','窗口或语音暂停，已停止操作。')
  }
 },250)
 watchdog.unref?.()
 signal.addEventListener('abort',()=>{clearInterval(watchdog);pause()},{once:true})
 speech.warm()
 return {push,control,bindTurn}
}
module.exports={createDrive,command,segmenter,samePixels}
