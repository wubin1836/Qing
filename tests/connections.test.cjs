'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const {connections}=require('../app/connections.cjs')
const {credentials}=require('../app/vault.cjs')
const {run,MODEL,PUBLIC_ID}=require('../app/core.cjs')
function hold(){
 let next,start
 const gate=new Promise(resolve=>next=resolve)
 const ready=new Promise(resolve=>start=resolve)
 return {ready,release:next,delay(){start();return gate}}
}
function make(opts={}){
 const settings={provider:'api',keys:{},models:{api:MODEL,mcp:PUBLIC_ID}},env={api:'fixture-one',mcp:'fixture-mcp'}
 const events=[],requests=[],disk=[]
 let stopped=0,t=12000
 const vault=credentials({isAsyncEncryptionAvailable:async()=>true,encryptStringAsync:async()=>{await opts.seal?.();return Buffer.from('opaque-value')}},settings,env)
 const profile=()=>({provider:settings.provider,models:{...settings.models}})
 const c=connections({settings,env,vault,profile,now:()=>t,emit:(k,v)=>{if(k==='availability')events.push(v)},
   stop(){stopped++},write:next=>{if(opts.failWrite)throw Error('disk unavailable');disk.push(structuredClone(next||settings))},
   net:async(url,request)=>{
     const id=request.headers.Authorization.slice(7)
     const op=url.endsWith('user-info')?'balance':request.method==='GET'?'models':'send'
     requests.push({id,op})
     const result=await opts.intercept?.({id,op,request})
     if(result)return result
     if(op==='send')return Response.json({choices:[{message:{content:'收到'}}]})
     if(op==='models')return url.includes('/mcp/')?Response.json({model:{publicModelId:PUBLIC_ID}}):Response.json({data:[{id:MODEL}]})
     return Response.json({wallet:{balanceMicros:opts.empty===id?0:20}})
   }})
 const bind=(key,save=false)=>c.bind({provider:'api',model:MODEL,key,save})
 const send=async()=>run({...await c.config(true),mode:'ask',task:'合成问答'},c.transport)
 return {bind,c,events,requests,disk,settings,send,stops:()=>stopped,advance:ms=>t+=ms}
}
test('Testing a low-balance candidate does not block the connected account',async()=>{
 const s=make({empty:'fixture-two'})
 await s.c.recheck();s.events.length=0
 const sample=await s.bind('fixture-two')
 assert.match(sample.warning,/余额不足/)
 assert.equal(s.c.availability().kind,'ready')
 assert.deepEqual(s.events,[])
 assert.equal(s.disk.length,0)
 assert.equal(s.stops(),0)
 assert.equal((await s.send()).reason,'收到')
 assert.equal(s.requests.filter(r=>r.op==='balance').length,2)
})
test('Candidate denied by gateway never sets active rate limit or key warning',async()=>{
 for(const status of [401,403,429,502]){
   const s=make({intercept:({id})=>id==='fixture-two'?new Response('',{status,headers:{'Retry-After':'15'}}):null})
   await s.c.recheck();s.events.length=0
   await assert.rejects(s.bind('fixture-two'))
   assert.equal(s.c.availability().kind,'ready')
   assert.deepEqual(s.events,[])
 }
})
test('Previewing a healthy account cannot clear a real active cooldown',async()=>{
 const s=make({intercept:({op})=>op==='send'?new Response('',{status:429,headers:{'Retry-After':'35'}}):null})
 await assert.rejects(s.send(),/限流/)
 const prior=s.c.availability()
 await s.bind('fixture-two')
 assert.deepEqual(s.c.availability(),prior)
})
test('Testing another account does not abort a reply from the current one',async()=>{
 const gate=hold()
 const s=make({intercept:async({op})=>{if(op==='send')await gate.delay()}})
 const active=s.send().catch(e=>e)
 await gate.ready;await s.bind('fixture-two')
 gate.release()
 assert.equal((await active).reason,'收到')
 assert.equal(s.stops(),0)
})
test('A write failure leaves the active credential, account state, and tasks intact',async()=>{
 const s=make({failWrite:true})
 await s.c.recheck()
 await assert.rejects(s.bind('fixture-two',true))
 assert.equal((await s.c.config(true)).key,'fixture-one')
 assert.deepEqual(s.settings.keys,{})
 assert.equal(s.stops(),0)
 assert.equal(s.c.availability().kind,'ready')
})
test('A failed removal does not discard the working connection',async()=>{
 const s=make({failWrite:true})
 await s.c.recheck()
 await assert.rejects(async()=>s.c.unbind('api'))
 assert.equal((await s.c.config(true)).key,'fixture-one')
 assert.equal(s.stops(),0)
})
test('Removing an inactive provider does not stop active work or erase active limits',async()=>{
 const s=make({empty:'fixture-one'})
 await assert.rejects(s.c.recheck(),/余额/)
 await s.c.unbind('mcp')
 assert.equal(s.c.availability().kind,'balance')
 assert.equal(s.stops(),0)
})
test('Late probe cannot overwrite a newer committed binding',async()=>{
 const gate=hold()
 const s=make({intercept:async({op,id})=>{if(op==='balance'&&id==='fixture-two')await gate.delay()}})
 const earlier=s.bind('fixture-two',true).catch(e=>e)
 await gate.ready
 await s.bind('fixture-three',true)
 gate.release()
 assert.ok((await earlier) instanceof Error)
 assert.equal((await s.c.config(true)).key,'fixture-three')
 assert.equal(s.disk.length,1)
 assert.equal(s.stops(),1)
})
test('Check followed by save reuses only its own recent success, commits once and leaks no key',async()=>{
 const s=make()
 const first=await s.bind('fixture-two')
 const next=await s.bind('fixture-two',true)
 assert.equal(s.requests.length,2)
 assert.equal(s.disk.length,1)
 assert.equal(s.stops(),1)
 assert.equal((await s.c.config(true)).key,'fixture-two')
 assert.doesNotMatch(JSON.stringify([first,next,s.disk,s.events]),/fixture-/)
 assert.equal((await s.send()).reason,'收到')
 assert.equal(s.requests.filter(r=>r.op==='balance').length,1)
})
test('Expired checks and changed keys always need a fresh model and balance query',async()=>{
 const s=make()
 await s.bind('fixture-two');s.advance(60000)
 await s.bind('fixture-two',true)
 await s.bind('fixture-three',true)
 assert.equal(s.requests.length,6)
 assert.equal((await s.c.config(true)).key,'fixture-three')
})
test('A new provider commit resets the previous limit, with no balance GET for MCP',async()=>{
 const s=make({empty:'fixture-one'})
 await assert.rejects(s.c.recheck(),/余额/)
 const out=await s.c.bind({provider:'mcp',key:'fixture-mcp',model:PUBLIC_ID,save:true})
 assert.equal(out.profile.provider,'mcp')
 assert.equal(s.requests.filter(r=>r.op==='balance').length,1)
 assert.notEqual(s.c.availability().kind,'balance')
})

test('Leaving settings before storage completes discards the pending switch',async()=>{
 const gate=hold()
 const s=make({seal:gate.delay})
 await s.c.recheck()
 const save=s.bind('fixture-two',true)
 await gate.ready
 s.c.cancelBinding()
 gate.release()
 await assert.rejects(save,/未保存/)
 assert.equal(s.stops(),0)
 assert.equal(s.disk.length,0)
 assert.equal((await s.c.config(true)).key,'fixture-one')
 assert.equal(s.c.availability().kind,'ready')
})
test('Cancelling a preview requires a new check even when pasting the same value again',async()=>{
 const s=make()
 await s.bind('fixture-two')
 s.c.cancelBinding()
 await s.bind('fixture-two',true)
 assert.deepEqual(s.requests.map(r=>r.op),['models','balance','models','balance'])
 assert.equal(s.stops(),1)
})
test('A restricted text catalog does not prevent voice and media account binding',async()=>{
 const s=make({intercept:({op})=>op==='models'?Response.json({data:[]}):null})
 const r=await s.bind('fixture-voice',true)
 assert.match(r.warning,/GPT-6.3/)
 assert.equal((await s.c.config(true)).key,'fixture-voice')
})
test('Do not transmit a legacy realtime key to the account verification endpoint',async()=>{
 const s=make()
 await assert.rejects(s.bind('sk-'+'ws-not-a-hive-key',true),/AI-HIVE/)
 assert.deepEqual(s.requests,[]);assert.deepEqual(s.disk,[])
})
