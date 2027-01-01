'use strict'
const {probe}=require('./core.cjs')
const {gateway}=require('./hive.cjs')

// A settings preview has its own HTTP, wallet and cooldown state. Only the active
// connection may notify the workbench. Neither preview keys nor balances go to disk.
function connections({settings,env,vault,net,emit,profile,write,stop,identity=()=>({}),switched=()=>{},now=Date.now}){
 let active,trial,trialTimer,revision=0,committed=0
 function create(){
   const g=gateway({net,now,notify:status=>{if(active===g)emit('availability',status)}})
   return g
 }
 active=create()
 const transport=(url,opts)=>active.transport(url,opts)
 transport.consume=(url,opts,decode)=>active.transport.consume(url,opts,decode)
 function activate(g){
   const old=active
   active=g
   if(old!==g)old.reset()
   emit('availability',active.status())
 }
 function config(withKey=false){
   const provider=settings.provider,model=settings.models[provider],version=committed
   if(!withKey)return {provider,model}
   return vault.unlock(provider).then(key=>{
     if(version!==committed||provider!==settings.provider||model!==settings.models[provider])throw Error('连接已改变，请重试。')
     emit('connectionReady',provider)
     return {provider,model,key}
   })
 }
 async function recheck(){
   const g=active,c=await config(true)
   if(g!==active)throw Error('连接已改变，请重试。')
   if(c.provider==='api')return g.wallet(c.key,true)
   await probe(c.provider,c.key,c.model,g.transport)
   if(g!==active)throw Error('连接已改变，请重试。')
   return g.status()
 }
 function discard(){
   clearTimeout(trialTimer)
   if(trial&&trial.g!==active)trial.g.reset()
   trial=null
 }
 function cancelBinding(){
   revision++
   discard()
 }
 function persist(next){
   try{write(next)}catch{throw Error('连接设置未能保存，原连接保持不变。')}
 }
 async function bind({provider,model,key,save}){
   if(!['api','mcp'].includes(provider)||!/^[a-zA-Z0-9_./:-]{1,110}$/.test(model)||model.includes('..'))throw Error('请输入有效的模型 ID')
   const value=String(key||'').trim()
   if(/^sk[-]ws-/i.test(value))throw Error('这里只接受你自己的 AI-HIVE 密钥，请在 AI-HIVE 创建。')
   const version=++revision
   function guard(){if(version!==revision)throw Error('连接已改变，未保存。')}
   const used=value||await vault.unlock(provider)
   guard()
   if(!used)throw Error('请先填写密钥。')
   // Save may reuse a successful check of these exact fields for at most 30 seconds.
   const recent=save===true&&trial?.ready&&trial.until>now()&&trial.provider===provider&&trial.model===model&&trial.g.matches(used)
   if(!recent){
     discard()
     const same=provider===settings.provider&&active.matches(used)
     trial={g:same?active:create(),provider,model}
   }
   clearTimeout(trialTimer)
   const check=trial
   try{
     let warning=''
     if(!recent){
       check.models=await probe(provider,used,model,check.g.transport)
       guard()
       if(provider==='api'){
         try{await check.g.wallet(used)}
         catch(e){warning=e.hive?e.message:'无法确认可用余额'}
         guard()
       }
     }
     if(provider==='api'&&!check.models.includes(model)){
       warning=[warning,'当前账号目录未列出 GPT-6.3，实时语音和创作模型可分别检查权限。'].filter(Boolean).join(' ')
     }
     if(save===true){
       const sealed=value?await vault.seal(value):''
       guard()
       const keys={...settings.keys}
       if(value)keys[provider]=sealed
       const models={...settings.models,[provider]:model}
       // Complete the atomic write before touching active credentials or running work.
       const change=identity(provider,used,check.g.owner())
       persist({...settings,provider,models,keys,...change})
       committed++
       stop(true)
       if(value)vault.remember(provider,sealed,value)
       settings.models=models;settings.provider=provider
       Object.assign(settings,change);switched()
       trial=null
       activate(check.g)
     }else if(!warning){
       check.ready=true;check.until=now()+30000
       trialTimer=setTimeout(()=>{if(trial===check)discard()},30000)
       trialTimer.unref?.()
     }else discard()
     return {models:check.models,profile:profile(),warning}
   }catch(e){
     if(trial===check)discard()
     guard()
     throw e
   }
 }
 function unbind(provider){
   if(!['api','mcp'].includes(provider))throw Error('连接类型无效。')
   cancelBinding()
   const keys={...settings.keys}
   delete keys[provider]
   const change=settings.provider===provider?identity(provider,''):{}
   persist({...settings,keys,...change})
   delete settings.keys[provider];vault.forget(provider);env[provider]=''
   if(settings.provider===provider){committed++;stop(true);Object.assign(settings,change);switched();activate(create())}
   return profile()
 }
 return {config,transport,bind,unbind,cancelBinding,recheck,availability:()=>active.status()}
}
module.exports={connections}
