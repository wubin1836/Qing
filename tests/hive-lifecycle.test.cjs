'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {gateway}=require('../app/hive.cjs')
const {run,MODEL}=require('../app/core.cjs')
const base={provider:'api',key:'fixture-one',mode:'ask',model:MODEL,task:'合成问题',onDelta(){}}
const wallet=()=>Response.json({wallet:{balanceMicros:123}})
const good=()=>Response.json({choices:[{message:{content:'已收到'}}]})
const tick=()=>new Promise(r=>setImmediate(r))
const delay=ms=>new Promise(r=>setTimeout(r,ms))
function defer(){
 let release
 const promise=new Promise(r=>release=r)
 return {promise,release}
}
function fixture({get=wallet,post=good,wait=async()=>{}}={}){
 let n=10000
 const gets=[],posts=[],events=[]
 const g=gateway({now:()=>n,wait,notify:v=>events.push(v),net:async(url,opts)=>{
   const method=opts.method==='GET'
   const list=method?gets:posts
   list.push(opts.signal)
   return (method?get:post)(list.length,opts)
 }})
 const send=(opts={})=>run({...base,...opts},g.transport)
 return {g,send,gets,posts,events,advance:v=>n+=v}
}
async function promptly(p){
 const outcome=await Promise.race([p.then(()=>false,e=>/停止|改变|变更/.test(e.message)),delay(120).then(()=>false)])
 assert.equal(outcome,true,'request should stop without waiting for the mock provider')
}
test('Stopping the only wallet caller releases the lock and allows an immediate fresh request',async()=>{
 const gate=defer(),s=fixture({get:n=>n===1?gate.promise:wallet()})
 const c=new AbortController()
 const p=s.send({signal:c.signal})
 assert.equal(s.gets.length,1)
 c.abort()
 try{
   await promptly(p)
   assert.ok(s.gets[0].aborted)
   assert.equal(s.posts.length,0)
   assert.equal((await s.send()).reason,'已收到')
   assert.equal(s.gets.length,2)
 }finally{gate.release(Response.json({wallet:{balanceMicros:-10}}));await tick()}
 assert.equal(s.g.status().kind,'ready')
 assert.equal(s.posts.length,1)
})
test('Stopping chat does not cancel a shared balance probe',async()=>{
 const gate=defer(),s=fixture({get:()=>gate.promise})
 const c=new AbortController()
 const p=s.send({signal:c.signal})
 const other=s.g.wallet(base.key,true)
 c.abort()
 try{await promptly(p);assert.equal(s.gets[0].aborted,false)}
 finally{gate.release(wallet());await other}
 assert.equal(s.gets.length,1)
 assert.equal(s.posts.length,0)
})
test('Stop while pacing cancels the wait and the model is not called again',async()=>{
 const gate=defer(),s=fixture({wait:()=>gate.promise})
 await s.send()
 const c=new AbortController()
 const p=s.send({signal:c.signal})
 c.abort()
 try{await promptly(p)}finally{gate.release()}
 assert.equal(s.posts.length,1)
})
test('Switching credentials after a GET starts rejects the old call and ignores its eventual payload',async()=>{
 const gate=defer(),s=fixture({get:n=>n===1?gate.promise:wallet()})
 const p=s.g.wallet(base.key)
 s.g.reset('fixture-two')
 try{
   await promptly(p)
   await s.g.wallet('fixture-two')
 }finally{gate.release(Response.json({wallet:{balanceMicros:0}}));await tick()}
 assert.equal(s.g.status().kind,'ready')
 assert.ok(!s.events.some(v=>v.kind==='balance'))
})
test('Old POST cannot publish or complete under a reset session, even with the same key',async()=>{
 const gate=defer(),s=fixture({post:()=>gate.promise})
 const p=s.send()
 await tick()
 assert.equal(s.posts.length,1)
 s.g.reset(base.key)
 try{await promptly(p)}
 finally{gate.release(good());await tick()}
 assert.equal(s.g.status().kind,'idle')
 assert.equal(s.posts.length,1)
})
test('A streaming response is busy through its last frame, not just its headers',async()=>{
 let controller
 const stream=new Response(new ReadableStream({start(c){controller=c}}),{headers:{'content-type':'text/event-stream'}})
 const s=fixture({post:n=>n===1?stream:good()})
 const p=s.send()
 await tick()
 try{
   await assert.rejects(s.send(),/重复提交/)
   assert.equal(s.posts.length,1)
 }finally{
   controller.enqueue(Buffer.from('data: {"choices":[{"delta":{"content":"完成"}}]}\n\ndata: [DONE]\n\n'))
   controller.close()
   await p
 }
 assert.equal((await s.send()).reason,'已收到')
})
test('Reset while receiving data stops the reader and prevents stale deltas',async()=>{
 let cancelled=false,controller,seen=''
 const s=fixture({post:()=>new Response(new ReadableStream({start(c){controller=c},cancel(){cancelled=true}}),{headers:{'content-type':'text/event-stream'}})})
 const p=s.send({onDelta:v=>{seen+=v}})
 await tick();s.g.reset('fixture-two')
 try{await promptly(p);assert.equal(cancelled,true)}
 finally{if(!cancelled){controller.enqueue(Buffer.from('data: {"choices":[{"delta":{"content":"过期"}}]}\n\ndata: [DONE]\n\n'));controller.close()}}
 assert.equal(seen,'')
})
test('HTTP 200 application errors preserve cooldown, headers and the real counter for SSE and JSON',async()=>{
 for(const kind of ['sse','json','plain']){
   const s=fixture({post:n=>{
     const headers=n===1?{'Retry-After':'17'}:{}
     const payload=n===1?{status:429,message:'synthetic redacted'}:{error:{code:'RATE_LIMIT'}}
     return kind==='sse'?new Response('data: '+JSON.stringify(payload)+'\n\n',{headers:{...headers,'content-type':'text/event-stream'}}):Response.json(payload,{headers})
   }})
   const q=()=>s.send(kind==='plain'?{onDelta:undefined}:{})
   await assert.rejects(q,e=>e.kind==='limit'&&!e.message.includes('redacted'))
   assert.equal(s.g.status().until,27000)
   s.advance(17000)
   await assert.rejects(q,/限流/)
   assert.equal(s.g.status().until,87000)
   await assert.rejects(q,/限流/)
   assert.equal(s.posts.length,2)
 }
})
test('Business error sent as wallet JSON rejects before POST and honors retry delay',async()=>{
 const s=fixture({get:()=>Response.json({code:429,message:'retry',retryAfterMs:5600})})
 await assert.rejects(s.send(),/限流/)
 assert.equal(s.g.status().until,15600)
 assert.equal(s.posts.length,0)
})
test('Error strings and invalid SSE fragment text never appear in the UI',async()=>{
 const s=fixture({post:()=>Response.json({error:'请求过于频繁 secret-text'})})
 await assert.rejects(s.send(),e=>e.kind==='limit'&&!e.message.includes('secret-text'))
 assert.equal(s.posts.length,1)
})
