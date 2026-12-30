'use strict'
// Listing a saved connection or preparing a local task never opens the keychain.
function credentials(storage,settings,env,timeout=30000){
 const pending=new Map(),clear=new Map()
 const unavailable=()=>Error('系统尚未解锁已保存的连接，请在系统提示中核对轻点。仍可使用本机功能。')
 function bounded(operation){
   let timer
   return Promise.race([operation,new Promise((_,reject)=>{
     timer=setTimeout(()=>reject(unavailable()),timeout)
   })]).finally(()=>clearTimeout(timer))
 }
 async function seal(value){
   try{
     return await bounded((async()=>{
       if(!await storage.isAsyncEncryptionAvailable())throw unavailable()
       return (await storage.encryptStringAsync(value)).toString('base64')
     })())
   }catch{throw Error('系统加密存储暂不可用，未保存更改。')}
 }
 async function reveal(value){
   if(!value)return ''
   try{
     const data=await bounded(storage.decryptStringAsync(Buffer.from(value,'base64')))
     if(!data?.result||typeof data.result!=='string')throw unavailable()
     return data.result
   }catch{throw unavailable()}
 }
 function status(p){
   if(!settings.keys[p])return env[p]?'ready':'empty'
   return clear.get(p)?.sealed===settings.keys[p]?'ready':'saved'
 }
 function forget(p){clear.delete(p);pending.delete(p)}
 function remember(p,sealed,value){
   forget(p)
   settings.keys[p]=sealed
   clear.set(p,{sealed,value})
 }
 async function unlock(p){
   const sealed=settings.keys[p]
   if(!sealed)return env[p]||''
   if(status(p)==='ready')return clear.get(p).value
   const existing=pending.get(p)
   if(existing?.sealed===sealed)return existing.promise
   const flight={sealed}
   pending.set(p,flight)
   flight.promise=reveal(sealed).then(value=>{
     if(settings.keys[p]!==sealed||pending.get(p)!==flight)throw Error('连接已改变，请重试。')
     clear.set(p,{sealed,value});return value
   }).finally(()=>{if(pending.get(p)===flight)pending.delete(p)})
   return flight.promise
 }
 return {status,remember,forget,unlock,seal,reveal}
}
module.exports={credentials}
