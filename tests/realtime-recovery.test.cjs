'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const {connect,binding,MODEL}=require('../app/duplex.cjs')
const {driveReceipt}=require('../app/drive-ui.js')
const key='sk-'+'api-local-example'
function fixture(events,extra={}){
 const calls=[],progress=[],ctrl=new AbortController(),signals=[]
 let delay=0
 const config=()=>({provider:'api',key})
 const b=binding({config,progress:q=>progress.push(q),delay:async(s,t)=>{delay+=t},dial:opts=>{
  calls.push(opts)
  class Socket{
   constructor(){
    this.sent=[]
    signals.push(this)
    queueMicrotask(()=>{
     const fault=events.shift()
     if(fault==='lost')return this.onclose()
     if(fault)return this.msg({type:'error',error:fault})
     this.msg({type:'session.created',session:{model:MODEL}})
     this.msg({type:'session.updated',session:{model:MODEL,turn_detection:{type:'server_vad'}}})
    })
   }
   msg(e){this.onmessage({data:JSON.stringify(e)})}
   send(x){this.sent.push(JSON.parse(x))}
   close(){this.closed=true}
  }
  return connect({...opts,Socket})
 },...extra})
 return {b,ctrl,calls,signals,progress,wait:()=>delay}
}
test('One transient handshake retry, no microphone or frame transfer in readiness',async()=>{
 for(const fault of ['lost',{code:'server_error'},{code:'upstream_error'},{}]){
  const f=fixture([fault,null])
  const result=await f.b.check('one')
  assert.equal(result.retried,true)
  assert.equal(f.wait(),1250)
  assert.equal(f.calls.length,2)
  assert.deepEqual(f.progress,[{id:'one'}])
  assert.deepEqual(f.signals.flatMap(s=>s.sent.map(e=>e.type)),['session.update'])
  assert(f.signals.every(s=>s.closed))
 }
})
test('An outage makes at most two attempts, quota and denials never retry or echo details',async()=>{
 for(const code of ['invalid_api_key','rate_limit_exceeded','insufficient_balance','permission_denied','invalid_request','server_error']){
  const f=fixture([{code,message:'private details'},'lost',null])
  await assert.rejects(f.b.check(),e=>!e.message.includes('private details'))
  assert.equal(f.calls.length,code==='server_error'?2:1)
 }
 const f=fixture([{code:'upstream_error',message:'HTTP 429'}])
 await assert.rejects(f.b.check(),/频繁/);assert.equal(f.calls.length,1)
})
test('Cancel, account replacement and explicit stop invalidate retry even if wait completes',async()=>{
 let api,key2=key
 for(const reason of ['cancel','change','stop']){
  key2=key
  const f=fixture(['lost',null],{config:()=>({provider:'api',key:key2}),delay:async()=>{
   if(reason==='cancel'){assert.equal(api.cancelCheck('wrong'),false);assert.equal(api.cancelCheck('x'),true)}
   if(reason==='change')key2=key+'b'
   if(reason==='stop')api.cancel()
  }})
  api=f.b
  await assert.rejects(api.check('x'))
  assert.equal(f.calls.length,1)
 }
})
test('A streaming drop ends the session once without reconnecting or replaying',async()=>{
 const f=fixture([null,null]),errors=[]
 const link=await f.b.open({signal:f.ctrl.signal,onFail:e=>errors.push(e)})
 f.signals[0].onclose();f.signals[0].onclose()
 assert.equal(errors.length,1);assert.equal(f.calls.length,1)
 assert.throws(()=>link.push({pcm:new Int16Array(512)}))
})
test('Audio has priority over optional images when uplink is congested',async()=>{
 const f=fixture([null])
 const link=await f.b.open({signal:f.ctrl.signal})
 const s=f.signals[0]
 s.msg({type:'input_audio_buffer.speech_started'})
 s.bufferedAmount=210000
 link.push({pcm:new Int16Array(512),jpeg:'/9j/AAAA'})
 s.bufferedAmount=0
 link.push({pcm:new Int16Array(512),jpeg:'/9j/AAAA'})
 assert.deepEqual(s.sent.map(e=>e.type),['session.update','input_audio_buffer.append','input_audio_buffer.append','input_image_buffer.append'])
 link.close()
})
test('A partial operation is never described as verified and no entered text is retained',()=>{
 const r=driveReceipt()
 assert.equal(r.summary(),'')
 for(const state of ['understood','applying','observed','applying','stopped'])r.update({state,step:1,total:2,task:'sensitive'})
 assert.match(r.summary(),/核对 1 步.*1 步未核实/)
 assert.doesNotMatch(r.summary(),/sensitive/)
})
