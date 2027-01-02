'use strict'
const {spawn}=require('node:child_process')

// Keep Vision warm only within one live instruction. Each request still reads
// a new full frame. A process cannot be transferred to another AbortSignal.
function liveOCR(executable,{launch=spawn,idleMs=2500,timeoutMs=16000}={}){
 const workers=new WeakMap()
 function open(signal){
  const child=launch(executable,['--live-ocr'],{stdio:['pipe','pipe','ignore']})
  let pending,buffer='',timer,closed=false
  const abort=()=>finish('已取消')
  function finish(message='本地文字识别已停止，请重试。'){
   if(closed)return
   closed=true
   clearTimeout(timer)
   signal.removeEventListener('abort',abort)
   workers.delete(signal)
   pending?.reject(Error(message))
   pending=null
   buffer=''
   child.kill()
  }
  const fail=()=>finish()
  for(const source of [child,child.stdin,child.stdout])source.on('error',fail)
  child.once('close',fail)
  signal.addEventListener('abort',abort,{once:true})
  child.stdout.setEncoding('utf8')
  child.stdout.on('data',chunk=>{
   if(closed)return
   if(!pending||buffer.length+chunk.length>12000000)return fail()
   buffer+=chunk
   const end=buffer.indexOf('\n')
   if(end<0)return
   if(end!==buffer.length-1)return fail()
   let rows
   try{rows=JSON.parse(buffer)}catch{return fail()}
   if(!Array.isArray(rows)||rows.length>200||rows.some(r=>typeof r?.text!=='string'||!Number.isFinite(r.x)||!Number.isFinite(r.y)))return fail()
   buffer=''
   clearTimeout(timer)
   const {resolve}=pending
   pending=null
   timer=setTimeout(fail,idleMs)
   timer.unref?.()
   resolve(rows)
  })
  const worker={
   get busy(){return !!pending},
   abort,
   read(data){
    return new Promise((resolve,reject)=>{
     pending={resolve,reject}
     clearTimeout(timer)
     timer=setTimeout(()=>finish('本地文字识别超时，请重试。'),timeoutMs)
     try{child.stdin.write(data+'\n')}catch{fail()}
    })
   }
  }
  workers.set(signal,worker)
  return worker
 }
 return async function read(base64,signal){
  if(!signal||signal.aborted)throw Error('已取消')
  if(typeof base64!=='string'||base64.length>3000000||!/^\/9j\/[0-9A-Za-z+/]+=*$/.test(base64))throw Error('无效的窗口画面')
  // A discarded speculative frame can still be in flight. Stop its process
  // rather than accidentally interpreting the old coordinates on a new frame.
  const existing=workers.get(signal)
  if(existing?.busy)existing.abort()
  return (workers.get(signal)||open(signal)).read(base64)
 }
}
module.exports={liveOCR}
