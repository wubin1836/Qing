'use strict'
const {serviceError}=require('./stream.cjs')
const base='https://ai-hive.cn/api'
function retryDelay(headers,body,now) {
  const h=headers?.get?.('retry-after')?.trim()
  if(h){
    const delay=/^\d+(?:\.\d+)?$/.test(h)?Number(h)*1000:Date.parse(h)-now
    if(Number.isFinite(delay)&&delay>0)return Math.ceil(delay)
  }
  const ms=Number(body?.retryAfterMs||body?.error?.retryAfterMs)
  return ms>0&&Number.isFinite(ms)?Math.ceil(ms):30000
}
function fault(kind,text,until=0,status=0){
 return Object.assign(new Error(text),{kind,until,status,hive:true})
}
function cancelled(signal){
 if(signal?.reason?.hive)return signal.reason
 if(signal?.reason?.name==='TimeoutError')return fault('timeout','AI-HIVE 响应超时，未自动重试。')
 return fault('stop','已停止')
}
// Detach immediately from a delayed native operation even if it ignores AbortSignal.
function interruptible(promise,signal){
 if(!signal)return promise
 return new Promise((resolve,reject)=>{
   const abort=()=>reject(cancelled(signal))
   if(signal.aborted)abort()
   else signal.addEventListener('abort',abort,{once:true})
   const done=fn=>v=>{signal.removeEventListener('abort',abort);fn(v)}
   Promise.resolve(promise).then(done(resolve),done(reject))
 })
}
function gateway({net,now=Date.now,notify=()=>{},wait=ms=>new Promise(r=>setTimeout(r,ms))}){
 let state,clock=0
 const publish=()=>notify(status())
 function reset(key){
   state?.life.abort(fault('changed','连接设置已变更，请重新发送'))
   state={key,life:new AbortController(),expires:0,low:false,busy:false,last:null,available:null,pending:null,lastLookup:-Infinity,limits:0}
   publish()
 }
 function stateInfo(){
   const a=state
   if(!a)return {kind:'idle'}
   if(a.last?.until>now())return {kind:a.last.kind,until:a.last.until,message:a.last.message,status:a.last.status}
   if(a.low)return {kind:'balance',message:'蜂巢余额不足，已暂停云端请求。补充余额后可重新检查。'}
   return {kind:a.available===true?'ready':'idle'}
 }
 function status(){
   const data=stateInfo()
   if(state?.amount!=null){data.balanceMicros=state.amount;data.checkedAt=state.checkedAt}
   return data
 }
 function current(key){if(state?.key!==key)reset(key);return state}
 function check(s){
  if(s.last?.until>now())throw s.last
  if(s!==state)throw fault('changed','连接设置已变更，请重新发送')
 }
 function low(s){
   s.low=true;s.expires=now()+120000;s.available=false;publish()
   throw fault('balance','蜂巢余额不足。请补充余额或切换密钥。仍可使用本地定位、文字提取和语音输入。')
 }
 function handle(s,res,data,url){
   check(s)
   const stage=url.includes('user-info')?'余额查询':url.includes('models')?'模型查询':'模型对话'
   const code=String(data?.error?.code||data?.code||'').toUpperCase()
   const n=res.status||Number(data?.error?.status||data?.status||code)||0
   const hint=String(data?.error?.message||data?.message||(typeof data?.error==='string'?data.error:'')).slice(0,450)
   if(n===402||/CREDIT_BALANCE_EXHAUSTED|INSUFFICIENT_BALANCE|BALANCE_INSUFFICIENT|INSUFFICIENT_FUNDS|INSUFFICIENT_QUOTA/.test(code)||/余额不足|insufficient balance/i.test(hint))low(s)
   let err
   if(n===429||/RATE_LIMIT|TOO_MANY_REQUESTS/.test(code)||/请求过于频繁|rate limit|too many requests/i.test(hint)){
     const delay=retryDelay(res.headers,data,now())
     const ms=delay===30000&&!res.headers?.get('retry-after')&&!data?.retryAfterMs&&!data?.error?.retryAfterMs?Math.min(180000,delay*2**Math.min(s.limits,3)):delay
     s.limits++
     err=fault('limit',stage+'被 AI-HIVE 限流。输入已保留，倒计时后可手动重试。',now()+ms,n||429)
   }else if([500,502,503,504].includes(n)){
     err=fault('server','蜂巢暂时不可用（'+n+'）。草稿已保留，未自动重发。',now()+Math.max(10000,res.headers?.get('retry-after')?retryDelay(res.headers,data,now()):0),n)
   }else if(n===401||n===403){
     err=fault('key','当前密钥无效或没有权限，请检查密钥类型。',now()+8000,n)
   }
   if(err){s.last=err;publish();throw err}
   return res
 }
 function payloadFault(s,res,data,url,signal){
   if(signal.aborted)return cancelled(signal)
   try{handle(s,{headers:res.headers},data,url)}catch(e){return e}
   return fault('service','AI-HIVE 未完成本次请求，未自动重发。')
 }
 async function perform(s,url,opts){
  check(s)
  if(!url.startsWith(base+'/'))throw fault('host','仅允许访问 AI-HIVE')
  const {signal}=opts
  for(let pass=0;pass<2;pass++){
    if(signal.aborted)throw cancelled(signal)
    let res
    try{res=await interruptible(net(url,opts),signal)}
    catch(e){
       if(signal.aborted)throw cancelled(signal)
       check(s)
       const err=fault('network','蜂巢连接中断，请检查网络。没有自动重发。',now()+8000)
       s.last=err;publish();throw err
    }
    if(signal.aborted)throw cancelled(signal)
    check(s)
    if(opts.method==='GET'&&pass===0&&[502,503,504].includes(res.status)&&!res.headers?.get('retry-after')){
      try{await interruptible(res.body?.cancel(),signal)}catch{}
      if(signal.aborted)throw cancelled(signal)
      await interruptible(wait(1250),signal);check(s);continue
    }
    if(res.ok)return res
    let data={}
    try{data=await interruptible(res.json(),signal)}catch{}
    if(signal.aborted)throw cancelled(signal)
    return handle(s,res,data,url)
  }
 }
 async function balance(s,p){
   const url=base+'/openapi/v1/user-info'
   const signal=AbortSignal.any([s.life.signal,p.controller.signal,AbortSignal.timeout(16000)])
   try{
     const res=await perform(s,url,{method:'GET',headers:{Authorization:'Bearer '+s.key,Accept:'application/json'},redirect:'error',signal})
     if(!res.ok)throw fault('wallet','暂时无法检查蜂巢余额（'+res.status+'）')
     const payload=await interruptible(res.json(),signal)
     if(signal.aborted)throw cancelled(signal)
     check(s)
     if(serviceError(payload))throw payloadFault(s,res,payload,url,signal)
     if(['number','string'].includes(typeof payload?.userId))s.owner=String(payload.userId)
     const data=payload?.wallet
     if(data?.balanceMicros==null||!Number.isFinite(Number(data.balanceMicros)))throw fault('wallet','暂时无法读取蜂巢余额')
     if(!/^-?\d{1,22}$/.test(String(data.balanceMicros)))throw fault('wallet','蜂蜜数值无效')
     s.amount=String(data.balanceMicros);s.checkedAt=now()
     if(Number(data.balanceMicros)<=0)low(s)
     s.low=false;s.last=null;s.expires=now()+90000;s.available=true;publish()
     return status()
   }catch(e){
     if(signal.aborted)throw cancelled(signal)
     if(e.hive)throw e
     throw fault('wallet','暂时无法读取蜂巢余额，请稍后再试')
   }finally{if(s.pending===p)s.pending=null}
 }
 async function wallet(key,force=false,signal){
   if(!key)throw fault('key','请先绑定 API 密钥')
   if(signal?.aborted)throw cancelled(signal)
   const s=current(key);check(s)
   let p=s.pending
   if(!p){
     if((!force&&s.expires>now())||now()-s.lastLookup<4500){
       if(s.low)throw fault('balance',status().message)
       if(s.available!==null)return status()
       throw fault('pace','刚检查过连接，请稍候再试')
     }
     s.lastLookup=now()
     p=s.pending={controller:new AbortController(),users:0}
     p.result=balance(s,p)
   }
   // One chat may stop while another caller is still inspecting this balance.
   p.users++
   try{return await interruptible(p.result,signal)}
   finally{
     if(--p.users===0&&s.pending===p){
       s.pending=null;s.lastLookup=-Infinity;p.controller.abort()
     }
   }
 }
 async function transport(url,opts,decode){
   if(opts.signal?.aborted)throw cancelled(opts.signal)
   const key=opts.headers.Authorization.slice(7)
   const s=current(key);check(s)
   const signal=opts.signal?AbortSignal.any([opts.signal,s.life.signal]):s.life.signal
   const post=opts.method==='POST'
   if(post&&s.busy)throw fault('busy','上一次请求仍在进行，已阻止重复提交。')
   if(post)s.busy=true
   try{
     if(post){
       if(now()<clock)await interruptible(wait(clock-now()),signal)
       check(s)
       if(signal.aborted)throw cancelled(signal)
       if(url.startsWith(base+'/openapi/'))await wallet(key,false,signal)
       else if(s.low&&s.expires>now())throw fault('balance',status().message)
       check(s)
       if(signal.aborted)throw cancelled(signal)
       clock=now()+1600
     }
     const res=await perform(s,url,{...opts,signal})
     if(signal.aborted)throw cancelled(signal)
     // The busy flag covers JSON decoding and the complete SSE stream.
     const result=decode?await interruptible(decode(res,signal,data=>payloadFault(s,res,data,url,signal)),signal):res
     if(signal.aborted)throw cancelled(signal)
     check(s)
     if(post&&res.ok){s.limits=0;s.low=false;s.last=null;s.available=true;publish()}
     return result
   }finally{if(post)s.busy=false}
 }
 transport.consume=transport
 return {transport,wallet,status,reset,owner:()=>state?.owner,matches:key=>!!key&&state?.key===key}
}
module.exports={gateway,retryDelay}
