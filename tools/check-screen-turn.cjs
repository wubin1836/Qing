'use strict'
// Exercise the same window grant, connection and teardown path as the app.
// Supply an extracted app/ directory to check a shipped build. No network.
const assert=require('node:assert/strict')
const path=require('node:path')
const app=process.argv[2]?path.resolve(process.argv[2]):path.resolve(__dirname,'../app')
const {bridge}=require(path.join(app,'sight.cjs'))
const {binding,connect,MODEL}=require(path.join(app,'duplex.cjs'))
async function replay(windowShared,gap){
 let now=1000,ws,closed=0
 const target={id:18,name:'QA'},receiver={},events=[],errors=[],sent=[]
 const clock=()=>now,pcm=new Int16Array(512),jpeg='/9j/AAAA'
 class Socket{
  constructor(){ws=this;queueMicrotask(()=>{
   this.receive('session.created',{session:{model:MODEL}})
   this.receive('session.updated',{session:{model:MODEL,turn_detection:{type:'server_vad'}}})
  })}
  send(payload){sent.push(JSON.parse(payload).type)}
  receive(type,extra={}){this.onmessage({data:JSON.stringify({type,...extra})})}
  close(){closed++}
 }
 const rt=binding({config:()=>({provider:'api',key:'sk-'+'api-synthetic_value'}),dial:opts=>connect({...opts,Socket,clock})})
 const service=bridge({clock,agent:{sightTarget:async()=>target},receiver:()=>receiver,
  sources:async()=>[{id:'window:18:0',name:'QA'}],openDuplex:rt.open,duplexEvent:e=>events.push(e.kind),
  expired:(id,reason)=>errors.push(reason)})
 const id=await service.arm({mode:'ask',duplex:true,mic:true,audioOnly:!windowShared,frameId:windowShared?7:null})
 try{
  if(windowShared)await service.grant({frame:receiver,videoRequested:true},result=>assert.ok(result.video))
  await service.startDuplex({id})
  for(const duration of [900,gap]){
   ws.receive('input_audio_buffer.speech_started')
   service.sendDuplex({id,pcm,jpeg:windowShared?jpeg:undefined})
   now+=duration
   ws.receive('input_audio_buffer.speech_stopped')
   ws.receive('response.created',{response:{id:String(now)}})
   ws.receive('response.audio.delta',{response_id:String(now),delta:'AAAA'})
   ws.receive('response.done',{response:{id:String(now),status:'completed'}})
   now+=13000
  }
  const blocked=windowShared&&gap<250
  assert.equal(sent.filter(t=>t==='input_image_buffer.append').length,windowShared?2:0)
  assert.equal(events.filter(t=>t==='audio').length,blocked?1:2)
  if(blocked){
   assert.equal(closed,1)
   assert.equal(errors.length,1)
   assert.match(errors[0],/最新画面/)
   assert.throws(()=>service.sendDuplex({id,pcm,jpeg}))
  }else assert.deepEqual(errors,[])
 }finally{service.end(id)}
 assert.equal(closed,1)
}
;(async()=>{
 for(const shared of [true,false])for(const gap of [47,107,249,250,800])await replay(shared,gap)
 console.log('10 window and voice-only scenarios passed through grant, transport and teardown')
})().catch(e=>{console.error(e);process.exitCode=1})
