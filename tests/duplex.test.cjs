'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {connect,binding,endpoint,MODEL}=require('../app/duplex.cjs')
const {bridge}=require('../app/sight.cjs')
const host='llm-testproject.cn-beijing.maas.aliyuncs.com',key='sk-synthetic_value'
const pcm=new Int16Array(1024),jpeg='/9j/AAAA'
function wire(extra={}){
 let ws,now=2000
 const controller=new AbortController(),out=[],messages=[],errors=[]
 class Socket{
  constructor(url,opts){ws=this;this.url=url;this.opts=opts}
  send(s){messages.push(JSON.parse(s))}
  receive(type,extra={}){this.onmessage({data:JSON.stringify({type,...extra})})}
  close(){this.closed=true}
 }
 const pending=connect({host,key,Socket,clock:()=>now,signal:controller.signal,onEvent:e=>out.push(e),onFail:s=>errors.push(s),...extra})
 async function ready(){
  ws.receive('session.created',{session:{model:MODEL}})
  ws.receive('session.updated',{session:{model:MODEL,turn_detection:{type:'server_vad'}}})
  return pending
 }
 return {ready,pending,ws,controller,out,messages,errors,advance:t=>now+=t}
}
test('Dedicated Bailian host only, no credentials in URL, task or event stream',async()=>{
 for(const invalid of [host+'.invalid',host+'@wrong.test','http://'+host,host+'/',host+':80',host+'?k',host+'\n','llm-user.example.com','localhost'])assert.throws(()=>endpoint(invalid))
 const w=wire()
 const link=await w.ready()
 assert.equal(w.ws.opts.headers.Authorization,'Bearer '+key)
 assert.equal(w.ws.url,'wss://'+host+'/api-ws/v1/realtime?model='+MODEL)
 assert.equal(JSON.stringify(w.messages).includes(key),false)
 assert.equal(w.messages[0].session.audio.input.format.sample_rate,16000)
 assert.equal(w.messages[0].session.audio.output.format.sample_rate,24000)
 link.close()
})
test('No images during silence. While speaking send PCM first and cap pictures to 1 fps',async()=>{
 const w=wire(),link=await w.ready()
 link.push({pcm,jpeg});w.ws.receive('input_audio_buffer.speech_started')
 link.push({pcm,jpeg});w.advance(900);link.push({pcm,jpeg});w.advance(100);link.push({pcm,jpeg})
 w.ws.receive('input_audio_buffer.speech_stopped');w.advance(1200);link.push({pcm,jpeg})
 const images=w.messages.map((m,i)=>m.image?i:null).filter(Boolean)
 assert.deepEqual(images,[3,6])
 assert.equal(Buffer.from(w.messages[2].audio,'base64').length,2048)
 assert.throws(()=>link.push({pcm,jpeg:'a'.repeat(270000)}))
 assert.throws(()=>link.push({pcm:new Float32Array(1024)}))
 link.close()
})
test('Barge-in while output is active drops late old chunks across turns',async()=>{
 const w=wire(),link=await w.ready(),recv=(...args)=>w.ws.receive(...args)
 recv('response.created',{response:{id:'A'}})
 recv('response.audio.delta',{response_id:'A',delta:'AAEA'})
 link.push({pcm})
 recv('input_audio_buffer.speech_started')
 recv('response.audio.delta',{response_id:'A',delta:'AAEA'})
 recv('response.created',{response:{id:'B'}})
 recv('response.done',{response:{id:'A',status:'cancelled'}})
 recv('response.audio.delta',{response_id:'A',delta:'AAAA'})
 recv('response.audio.delta',{response_id:'B',delta:'AgAA'})
 recv('response.done',{response:{id:'B',status:'completed'}})
 assert.deepEqual(w.out.map(v=>v.kind),['reply','audio','listening','reply','audio','done'])
 assert.equal(w.out.at(-2).pcm,'AgAA')
 w.controller.abort()
 assert.throws(()=>link.push({pcm}))
 assert.ok(w.ws.closed)
})
test('Cancel signal first, then speech detection, flushes completed playback too',async()=>{
 const w=wire(),link=await w.ready()
 w.ws.receive('response.created',{response:{id:'1'}})
 w.ws.receive('response.done',{response:{id:'1',status:'cancelled'}})
 w.ws.receive('input_audio_buffer.speech_started')
 assert.deepEqual(w.out.map(t=>t.kind),['reply','interrupted','listening'])
 link.close()
})
test('Provider errors are redacted. An aborted handshake closes immediately',async()=>{
 const w=wire()
 w.ws.receive('error',{message:key})
 await assert.rejects(w.pending,e=>!e.message.includes(key))
 const x=wire()
 x.controller.abort()
 await assert.rejects(x.pending)
 assert.ok(x.ws.closed)
 const z=wire({timeout:12})
 await assert.rejects(z.pending,/超时/)
})
test('Closed transport, backpressure and unanswered requests terminate streaming',async()=>{
 for(const event of ['network','queue','stall']){
  const w=wire(),link=await w.ready()
  if(event==='queue'){w.ws.bufferedAmount=500000;link.push({pcm})}
  if(event==='network')w.ws.onclose()
  if(event==='stall'){w.ws.receive('input_audio_buffer.speech_stopped');w.advance(19000);await new Promise(r=>setTimeout(r,1150))}
  assert.equal(w.errors.length,1);assert.ok(w.ws.closed)
  assert.throws(()=>link.push({pcm}))
 }
})
test('Binding uses the vault independently of AI-HIVE and isolates other accounts',async()=>{
 const settings={keys:{api:'untouched'},provider:'api',memoryId:'one'}
 let written,seen
 const b=binding({settings,write:q=>{written=q},vault:{seal:async()=>'<sealed>',reveal:async()=>key},dial:async args=>{seen=args;return {close(){}}}})
 await b.save({host,key})
 assert.equal(b.host(),host);assert.equal(JSON.stringify(written).includes(key),false)
 assert.equal(settings.keys.api,'untouched');assert.equal(settings.provider,'api')
 const signal=new AbortController().signal
 await b.open({signal});assert.equal(seen.key,key)
 await assert.rejects(b.save({host:host.replace('test','other')}))
 settings.memoryId='two';assert.equal(b.host(),'')
 await assert.rejects(b.open({signal}))
 settings.memoryId='one';await b.save({remove:true});assert.equal(b.host(),'')
})
test('A failed credential write leaves the old connection unchanged',async()=>{
 const settings={memoryId:'one'}
 const b=binding({settings,write(){throw Error('disk')},vault:{seal:async()=>'<sealed>'},dial:async()=>({close(){}})})
 await assert.rejects(b.save({host,key}),/disk/)
 assert.equal(settings.realtime,undefined)
})
const opts={mode:'ask',mic:true,duplex:true,audioOnly:true}
function scene(){
 const target={id:18,name:'QA'},receiver={}
 let link,now=1000
 const service=bridge({clock:()=>now,agent:{sightTarget:async()=>target},receiver:()=>receiver,
  sources:async()=>[{id:'window:18:0',name:'QA'}],
  openDuplex:async q=>{link=q;return {push(){}}},expired(){},recognize(){throw Error('unexpected AI-HIVE request')}})
 return {service,receiver,link:()=>link,expire:()=>now+=181000}
}
test('Audio-only sessions cannot grab a window or fall through to AI-HIVE',async()=>{
 const {service:b,receiver,link}=scene()
 const id=await b.arm(opts)
 await b.grant({frame:receiver,videoRequested:true},v=>assert.deepEqual(v,{}))
 await assert.rejects(b.review({id,pcm}))
 await b.startDuplex({id})
 assert.throws(()=>b.sendDuplex({id,jpeg,pcm}))
 b.sendDuplex({id,pcm})
 assert.ok(b.end(id));assert.ok(link().signal.aborted)
 assert.throws(()=>b.sendDuplex({id,pcm}))
})
test('A window requires a fresh grant and a single live stream per session',async()=>{
 const {service:b,receiver,link,expire}=scene()
 const id=await b.arm({...opts,audioOnly:false,frameId:7})
 await assert.rejects(b.startDuplex({id}))
 await b.grant({frame:receiver,videoRequested:true},v=>assert.ok(v.video))
 await b.startDuplex({id})
 await assert.rejects(b.startDuplex({id}))
 assert.throws(()=>b.sendDuplex({id:'stale',pcm}))
 b.sendDuplex({id,pcm,jpeg})
 expire();assert.throws(()=>b.sendDuplex({id,pcm}))
 assert.ok(link().signal.aborted)
})
test('Duplex sessions never authorize actions, guide overlays or another voice mode',async()=>{
 const {service:b}=scene()
 for(const x of [{mode:'act'},{mode:'guide'},{mic:false},{continuous:true},{dialogue:true},{frameId:'7'},{duplex:false}]){
  await assert.rejects(b.arm({...opts,...x}))
 }
})
