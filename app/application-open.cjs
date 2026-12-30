'use strict'
// Opening a document is a request to the OS, not proof that its window is visible.
// A default-app picker may hold the request indefinitely. Never send it twice.
function fileOpener(openPath,timeout=3500){
 const inFlight=new Map()
 function waiting(text){return Object.assign(Error(text),{code:'OPEN_PENDING'})}
 return async function open(file,signal){
   if(signal.aborted)throw Error('已停止')
   if(inFlight.has(file))throw waiting('仍在等待系统打开这个文件，未重复请求。可从文件位置查看。')
   if(inFlight.size>=6)throw waiting('默认应用未回应，请先处理系统的打开方式提示。')
   const dispatch=Promise.resolve().then(()=>{
     if(signal.aborted)throw Error('已停止')
     return openPath(file)
   })
   inFlight.set(file,dispatch)
   return new Promise((resolve,reject)=>{
     let settled=false
     const finish=(error,value)=>{
       if(settled)return
       settled=true
       clearTimeout(timer)
       signal.removeEventListener('abort',stop)
       if(error)reject(error)
       else resolve(value)
     }
     const stop=()=>finish(Error('已停止'))
     const timer=setTimeout(()=>finish(waiting('默认应用未回应，已保留文件。')),timeout)
     signal.addEventListener('abort',stop,{once:true})
     dispatch.then(value=>{inFlight.delete(file);finish(null,value)},err=>{inFlight.delete(file);finish(err||Error('系统未能打开文件。'))})
   })
 }
}
module.exports={fileOpener}
