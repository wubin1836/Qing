'use strict'
// A single local recognizer, prepared on voice-control entry or recording. No mic needed.
// "prepare" is a one-way message with no audio and no reply. The worker processes the
// following decode in order, even if the model was still loading when speech ended.
function speechSession({spawn,dir,ttl=90000,timeout=50000}){
 let idle,active
 function take(){
   if(!idle)return
   const {worker,timer,drop}=idle
   idle=null
   clearTimeout(timer)
   worker.off('exit',drop)
   return worker
 }
 function park(worker){
   const drop=()=>{if(idle?.worker===worker)take()}
   const timer=setTimeout(()=>{if(idle?.worker===worker)take().kill()},ttl)
   timer.unref?.()
   idle={worker,timer,drop}
   worker.once('exit',drop)
 }
 function warm(){
   if(active)return false
   const ready=take()
   if(ready){park(ready);return true}
   try{
     const worker=spawn()
     park(worker)
     worker.postMessage({dir,prepare:true})
     return true
   }catch{take()?.kill();return false}
 }
 function cancel(id){
   if(!id||active?.id!==id)return false
   active.cancel()
   return true
 }
 function stop(){
   take()?.kill()
   active?.cancel()
 }
 async function transcribe(request){
   const samples=request?.samples??request
   const id=typeof request?.id==='string'?request.id:null
   if(!(samples instanceof Float32Array)||samples.length<2000||samples.length>16000*62)throw Error('请说一段 1 到 60 秒的语音')
   if(active)throw Error('正在转写，请稍等')
   return new Promise((resolve,reject)=>{
     const worker=take()||spawn()
     const job=active={id,cancel:()=>finish({error:'本地语音转写已停止'})}
     const timer=setTimeout(()=>finish({error:'语音转写超时'}),timeout)
     const onExit=()=>finish({error:'本地语音转写已停止'},true)
     function finish(message,exited=false){
       if(active!==job)return
       active=null
       clearTimeout(timer)
       worker.off('exit',onExit);worker.off('message',finish)
       if(message?.error||!message?.text)reject(Error(message?.error||'未听清，请重试'))
       else resolve(message.text)
       if(exited)return
       if(message?.error||!message){worker.kill();return}
       park(worker)
     }
     worker.once('exit',onExit);worker.once('message',finish)
     try{worker.postMessage({samples,dir})}catch{finish({error:'语音引擎不能启动，请检查本地模型文件'})}
   })
 }
 return {warm,transcribe,cancel,stop}
}
module.exports={speechSession}
