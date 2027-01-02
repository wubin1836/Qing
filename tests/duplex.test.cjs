'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {connect,binding,endpoint,MODEL,migrate}=require('../app/duplex.cjs')
const {bridge}=require('../app/sight.cjs')
const key='sk-'+'api-synthetic_value'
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
 const pending=connect({key,Socket,clock:()=>now,signal:controller.signal,onEvent:e=>out.push(e),onFail:s=>errors.push(s),...extra})
 async function ready(){
  ws.receive('session.created',{session:{model:MODEL}})
  ws.receive('session.updated',{session:{model:MODEL,turn_detection:{type:'server_vad'}}})
  return pending
 }
 return {ready,pending,ws,controller,out,messages,errors,advance:t=>now+=t}
}
test('Fixed AI-HIVE endpoint keeps credentials out of URLs and events',async()=>{
 assert.equal(endpoint('untrusted.invalid'),'wss://ai-hive.cn/api/openapi/native/v1/realtime?model='+MODEL)
 const w=wire()
 const link=await w.ready()
 assert.equal(w.ws.opts.headers.Authorization,'Bearer '+key)
 assert.equal(w.ws.url,endpoint())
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
test('Upgrade drops only the legacy secret envelope and never re-saves it',()=>{
 const current={provider:'api',keys:{api:'sealed'},recent:'history',memoryId:'one'}
 const settings={...current,realtime:{owner:'old',encrypted:'obsolete',host:'old.invalid'}}
 const writes=[]
 migrate(settings,record=>writes.push({...record}))
 migrate(settings,record=>writes.push({...record}))
 assert.deepEqual(writes,[current]);assert.deepEqual(settings,current)
 const failed={...current,realtime:{encrypted:'obsolete'}}
 assert.throws(()=>migrate(failed,()=>{throw Error('disk')}),/disk/)
 assert.deepEqual(failed,current)
})
test('Only the active AI-HIVE API can open a session, with no MCP fallback',async()=>{
 let provider='api',account='one',closed=0
 const seen=[]
 const b=binding({config:withKey=>({provider,key:withKey?account:null}),dial:async opts=>{seen.push(opts);return {close(){closed++}}}})
 await b.check()
 assert.equal(closed,1)
 assert.equal(seen[0].key,'one')
 provider='mcp'
 await assert.rejects(b.check(),/AI-HIVE API/)
 provider='api';account='two'
 const signal=new AbortController().signal
 await b.open({signal,task:'demo',key:'other',host:'untrusted',Socket:class{}})
 assert.equal(seen[1].key,'two');assert.equal(seen[1].task,'demo')
 assert.ok(!('host' in seen[1])&&!('Socket' in seen[1]))
 account=''
 await assert.rejects(b.open({signal}),/绑定/)
 assert.equal(seen.length,2)
})
test('Credential changes cancel the pending realtime probe before a socket is created',async()=>{
 let complete
 const b=binding({config:auth=>auth?new Promise(resolve=>{complete=resolve}):{provider:'api'},dial:()=>assert.fail()})
 const checking=b.check()
 await assert.rejects(b.check(),/稍候/)
 b.cancel();complete({provider:'api',key})
 await assert.rejects(checking,/改变/)
})
test('Invalid model, disabled interruption and inactive keys fail closed',async()=>{
 const w=wire()
 w.ws.receive('session.created',{session:{model:'wrong'}})
 await assert.rejects(w.pending,/不匹配/)
 const x=wire()
 x.ws.receive('session.created',{session:{model:MODEL}})
 x.ws.receive('session.updated',{session:{model:MODEL,turn_detection:{type:'server_vad',interrupt_response:false}}})
 await assert.rejects(x.pending,/检测/)
 for(const k of ['','sk-'+'ws-synthetic-value','sk-'+'mcp-synthetic-value','bad'])assert.throws(()=>connect({key:k}),/AI-HIVE/)
})
test('Account errors are actionable and redact server data',async()=>{
 for(const [code,message] of [['insufficient_balance','蜂蜜不足'],['invalid_api_key','重新绑定'],['permission_denied','授权'],['rate_limit_exceeded','频繁']]){
  const w=wire()
  w.ws.receive('error',{error:{code,message:key}})
  await assert.rejects(w.pending,e=>e.message.includes(message)&&!e.message.includes(key))
  assert.ok(w.ws.closed)
 }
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
test('Audio-only sessions cannot grab a window or start a second analysis',async()=>{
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
test('AI-HIVE output_audio and transcript events drive playback and captions',async()=>{
 const w=wire(),link=await w.ready()
 const recv=(name,data)=>w.ws.receive('response.'+name,{response_id:'live',...data})
 recv('created',{response:{id:'live'}})
 recv('output_audio_transcript.delta',{delta:'你好'})
 recv('output_audio.delta',{delta:'AAEA'})
 recv('output_audio_transcript.done',{transcript:'你好。'})
 recv('done',{response:{status:'completed',id:'live'}})
 recv('output_audio.delta',{delta:'AAEA'})
 assert.deepEqual(w.out.map(e=>e.kind),['reply','text','audio','transcript','done'])
 link.close()
})
test('the realtime label tool is scoped to drive and conveys no window content in its result',async()=>{
 const seen=[]
 const w=wire({drive:true,onTurn:()=>label=>{seen.push(label);return 'changed'}})
 const link=await w.ready()
 assert.equal(w.messages[0].session.tools[0].function.name,'select_control')
 w.ws.receive('input_audio_buffer.speech_started')
 w.ws.receive('input_audio_buffer.speech_stopped')
 w.ws.receive('response.created',{response:{id:'r'}})
 const args={name:'select_control',response_id:'r',call_id:'f',arguments:'{"label":"详情"}'}
 w.ws.receive('response.function_call_arguments.done',{...args,response_id:'stale'})
 w.ws.receive('response.function_call_arguments.done',args)
 w.ws.receive('response.function_call_arguments.done',args)
 assert.deepEqual(seen,[])
 w.ws.receive('response.done',{response:{id:'r',status:'completed'}})
 await new Promise(resolve=>setImmediate(resolve))
 assert.deepEqual(seen,['详情'])
 assert.deepEqual(w.messages.slice(1),[{type:'conversation.item.create',item:{type:'function_call_output',call_id:'f',output:'{"status":"changed"}'}},{type:'response.create'}])
 link.close()
 const plain=wire()
 const normal=await plain.ready()
 assert.equal(plain.messages[0].session.tools,undefined)
 normal.close()
})
test('new speech invalidates a pending tool response, without an unsolicited continuation',async()=>{
 let finish
 const w=wire({drive:true,onTurn:()=>()=>new Promise(r=>{finish=r})})
 const link=await w.ready()
 w.ws.receive('input_audio_buffer.speech_started')
 w.ws.receive('input_audio_buffer.speech_stopped')
 w.ws.receive('response.created',{response:{id:'r'}})
 w.ws.receive('response.function_call_arguments.done',{name:'select_control',response_id:'r',call_id:'a',arguments:'{"label":"详情"}'})
 w.ws.receive('response.done',{response:{id:'r',status:'completed'}})
 w.ws.receive('input_audio_buffer.speech_started')
 finish('changed')
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(w.messages.length,1)
 link.close()
})

for(const duration of [47,107])test('Shared window suppresses stale reply and tools on delayed VAD '+duration+'ms',async()=>{
 let calls=0
 const w=wire({windowShared:true,drive:true,onTurn:()=>()=>{calls++}}),link=await w.ready()
 const event=(name,args)=>w.ws.receive(name,args)
 event('input_audio_buffer.speech_started');link.push({pcm,jpeg});w.advance(1000)
 event('input_audio_buffer.speech_stopped');event('response.created',{response:{id:'one'}})
 event('response.audio.delta',{response_id:'one',delta:'AAAA'})
 w.advance(11073)
 event('input_audio_buffer.speech_started');link.push({pcm,jpeg});w.advance(duration)
 event('input_audio_buffer.speech_stopped')
 event('response.created',{response:{id:'two'}})
 event('response.audio.delta',{response_id:'two',delta:'BBBB'})
 event('response.function_call_arguments.done',{response_id:'two',name:'select_control',call_id:'stale',arguments:'{"label":"查询"}'})
 event('response.done',{response:{id:'two',status:'completed'}})
 assert.equal(w.ws.closed,true)
 assert.match(w.errors[0],/最新画面/)
 assert.equal(calls,0)
 assert.deepEqual(w.out.filter(e=>e.kind==='audio').map(e=>e.pcm),['AAAA'])
})
test('No shared reply on a missing, outdated or throttled frame, or a reply before stop',async()=>{
 for(const issue of ['missing','old','congested','early']){
  const w=wire({windowShared:true}),link=await w.ready()
  w.ws.receive('input_audio_buffer.speech_started')
  if(issue==='congested')w.ws.bufferedAmount=150*1024
  link.push({pcm,jpeg:issue==='missing'?undefined:jpeg})
  w.advance(issue==='old'?2500:900)
  if(issue!=='early')w.ws.receive('input_audio_buffer.speech_stopped')
  w.ws.receive('response.created',{response:{id:'lost'}})
  assert.equal(w.ws.closed,true);assert.equal(w.out.some(e=>e.kind==='reply'),false)
 }
})
test('Audio-only never needs a frame and each healthy shared turn can respond',async()=>{
 for(const windowShared of [true,false]){
  const w=wire({windowShared}),link=await w.ready()
  for(const id of ['one','two']){
   w.ws.receive('input_audio_buffer.speech_started')
   link.push({pcm,jpeg:windowShared?jpeg:undefined});w.advance(900)
   w.ws.receive('input_audio_buffer.speech_stopped')
   w.ws.receive('response.created',{response:{id}})
   w.ws.receive('response.done',{response:{id,status:'completed'}})
   w.advance(800)
  }
  assert.equal(w.out.filter(e=>e.kind==='done').length,2)
  assert.deepEqual(w.errors,[])
  link.close()
 }
})
