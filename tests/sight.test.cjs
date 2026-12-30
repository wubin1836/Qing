'use strict'
const {test}=require('node:test'), assert=require('node:assert/strict')
const {bridge,wave,packet,sourceFor,recognize}=require('../app/sight.cjs')
const {session}=require('../app/session.cjs')
const screen={width:720,height:550,url:'data:image/jpeg;base64,/9j/YQ=='}
const frame={at:10,jpeg:screen.url}
const input={frames:[frame],task:'刚才哪里变了',mode:'ask',screen}
const target={app:'合成测试',name:'样本',id:'58',pid:863,w:720,h:550,width:720,height:550}
function fixture(){
 const state={count:0,provider:'api',raw:'YQ==',row:{...target},actions:0,signals:[],ended:[],closed:[],time:0}
 const agent=session({getConfig:()=>({provider:state.provider,key:'fixture'}),now:()=>1,
  bitmap:u=>Buffer.alloc(96*96*4,u.endsWith('YQ==')?12:220),
  native:async cmd=>{
   if(cmd==='list'){if(state.holdList)await state.holdList;return [state.row]}
   if(cmd==='capture'){state.onCapture?.();return {...state.row,base64:state.raw}}
   if(cmd==='check')return {access:true}
   if(cmd==='activate')return state.row
   if(cmd==='apply'){state.actions++;return}
   throw Error('unexpected native command '+cmd)
  },foreground(){},restore(){},highlight:async()=>{state.shown=true}})
 const recv={},req={frame:recv,videoRequested:true,audioRequested:false}
 const b=bridge({agent,receiver:()=>recv,expired:(id,reason)=>state.ended.push(reason),
 closed:id=>state.closed.push(id),clock:()=>state.time,
 sources:async()=>[{id:'window:58:0',name:target.name}],recognize:async q=>{
   state.count++;state.signals.push(q.signal)
   if(state.delay)await state.delay
   return state.result||{action:'answer',reason:'收到'}
 }})
 const connect=async(mode='ask',continuous=false)=>{
  await agent.list()
  const {frameId}=await agent.choose(target.id)
  const id=await b.arm({frameId,mode,continuous})
  let grant
  await b.grant(req,v=>grant=v)
  assert.equal(grant.video?.id,'window:58:0')
  return {id,frames:[frame],task:'查看时间线',frameId}
 }
 return {b,state,agent,connect,req}
}
test('only a unique external window with the exact title and matching window ID can be selected',()=>{
 const w={id:'window:58:0',name:'样本'}
 assert.equal(sourceFor([w],target),w)
 for(const bad of [[],[w,w],[{...w,id:'window:58:1'}],[{...w,name:'别的文档'}],[{...w,id:'screen:58:0'}]])assert.equal(sourceFor(bad,target),undefined)
})
test('raster changes are allowed only for the same grant, never for actual size or owner changes',async()=>{
 for(const key of ['name','id','w','h','pid']){
  const {b,state,connect}=fixture()
  const q=await connect()
  try{
   assert.equal(await b.checkRaster('wrong'),false)
   assert.equal(await b.checkRaster(q.id),true)
   state.row[key]+='2'
   assert.equal(await b.checkRaster(q.id),false)
   assert.deepEqual(state.closed,[q.id])
   await assert.rejects(b.review(q));assert.equal(state.count,0)
  }finally{b.end()}
 }
})
test('bounded chronological images plus raw voice are sent only to AI-HIVE GPT-6.3',async()=>{
 const pcm=new Float32Array(9000).fill(.02)
 const body=packet({...input,pcm})
 const audio=body.input[0].content.find(x=>x.type==='input_audio')
 assert.equal(body.model,'gpt-6.3-astra')
 assert.equal(body.store,false)
 const wav=Buffer.from(audio.audio_url.split(',')[1],'base64')
 assert.equal(wav.readUInt32LE(24),16000);assert.equal(wav.length,44+pcm.length*2)
 for(const bad of [new Float32Array(16000),new Float32Array(180000),new Uint8Array(8000)])assert.throws(()=>wave(bad))
 for(const frames of [[frame,frame],[{...frame,jpeg:'https://bad.invalid'}],[frame,frame,frame,frame]])assert.throws(()=>packet({...input,frames}))
 const reply=async(raw,status='completed')=>recognize({...input,mode:'act',signal:new AbortController().signal,key:'fixture'},async(url,o)=>{
  assert.equal(url,'https://ai-hive.cn/api/openapi/native/v1/responses')
  const req=JSON.parse(o.body)
  assert.equal(req.input[0].content.at(-1).image_url,screen.url)
  return Response.json({status,output:[{type:'message',role:'assistant',content:[{type:'output_text',text:raw}]}]})
 })
 const text=JSON.stringify({action:'click',x:360,y:275,label:'支付'})
 assert.equal((await reply(text)).action,'manual')
 await assert.rejects(reply(text,'incomplete'),/没有完成/)
 await assert.rejects(reply('{'),/完整/)
})
test('sight source permission cannot be replayed or used from other frames or for system audio',async()=>{
 const {b,agent,req}=fixture()
 await agent.list();const {frameId}=await agent.choose(target.id)
 const id=await b.arm({frameId,mode:'ask'})
 try{
  const grant=q=>new Promise(resolve=>b.grant(q,resolve))
  assert.deepEqual(await grant({...req,frame:{}}),{})
  assert.deepEqual(await grant({...req,audioRequested:true}),{})
  assert.ok((await grant(req)).video)
  assert.deepEqual(await grant(req),{})
 }finally{b.end(id)}
})
test('only one in-flight request, at most three analyses and no mic on follow mode',async()=>{
 const {b,state,connect}=fixture()
 const q=await connect('ask',true)
 try{
  await assert.rejects(b.review({...q,pcm:new Float32Array(8000)}))
  const first=b.review(q)
  await assert.rejects(b.review(q))
  assert.equal((await first).left,2)
  await b.review(q);await b.review(q);await assert.rejects(b.review(q))
  assert.equal(state.count,3);assert.equal(state.actions,0)
 }finally{b.end()}
})
test('cancel, identity switch and late responses cannot revive a motion proposal',async()=>{
 for(const kind of ['stop','title','provider','changed']){
  const {b,state,connect,agent}=fixture()
  const q=await connect('act')
  try{
   state.result={action:'click',label:'预览',x:.5,y:.52,reason:'查看'}
   let unblock
   state.delay=new Promise(r=>unblock=r)
   const next=b.review(q)
   await new Promise(r=>setImmediate(r))
   assert.equal(state.count,1)
   if(kind==='stop'){b.end(q.id);assert.ok(state.signals[0].aborted)}
   if(kind==='title')state.row.name='另一份文档'
   if(kind==='provider')state.provider='mcp'
   if(kind==='changed')state.raw='other'
   unblock()
   if(kind==='changed'){const r=await next;assert.ok(r.stale);assert.equal(r.result.id,undefined)}
   else await assert.rejects(next)
   await assert.rejects(agent.apply('old'),/过期/)
   assert.equal(state.actions,0)
  }finally{b.end()}
 }
})
test('guide cannot click, ask cannot act, act requires separate one-time approval',async()=>{
 for(const mode of ['ask','guide','act']){
  const {b,state,connect,agent}=fixture()
  const q=await connect(mode)
  state.result={action:'click',label:'详情',x:.45,y:.4,reason:'查看'}
  const r=await b.review(q)
  assert.equal(state.actions,0)
  if(mode==='ask'){assert.equal(r.result.action,'answer');assert.equal(r.result.id,undefined);continue}
  assert.notEqual(r.attached.frameId,q.frameId)
  await agent.apply(r.result.id)
  assert.equal(state.actions,mode==='act'?1:0)
  await assert.rejects(agent.apply(r.result.id),/过期/)
 }
})
test('cancel a slow preflight and restart before the old list arrives, without ending the new request',async()=>{
 const {b,agent,state,req}=fixture()
 await agent.list()
 const {frameId}=await agent.choose(target.id)
 const ticket='60e5bc54-63e4-4bc4-af9e-60325fa117cd'
 let release
 state.holdList=new Promise(r=>release=r)
 const first=b.arm({frameId,mode:'ask',ticket})
 const stopped=assert.rejects(first)
 try{
  assert.equal(b.end({ticket:'different'}),false)
  assert.equal(b.end({ticket}),true)
  state.holdList=null
  const id=await b.arm({frameId,mode:'ask'})
  release();await stopped
  assert.equal(b.end({ticket}),false)
  assert.ok((await new Promise(cb=>b.grant(req,cb))).video)
  const answer=await b.review({id,frames:[frame],task:'哪一项完成了'})
  assert.equal(answer.result.reason,'收到')
  assert.equal(state.closed.length,2)
  assert.equal(state.closed.at(-1),id)
 }finally{b.end();release();await stopped}
})
test('response before the next monitor tick cannot leak a stale answer into a different window',async()=>{
 for(const key of ['name','pid','id','w']){
  const {b,state,connect}=fixture()
  const q=await connect('ask',true)
  try{
   let release
   state.delay=new Promise(r=>release=r)
   const work=b.review(q)
   await new Promise(r=>setImmediate(r))
   assert.equal(state.count,1)
   state.row[key]+='2'
   release()
   await assert.rejects(work,/窗口/)
   assert.deepEqual(state.closed,[q.id])
   await assert.rejects(b.review(q))
   assert.equal(state.count,1)
  }finally{b.end()}
 }
})
test('a duplicate or stale review never closes the active request, accepted errors release it once',async()=>{
 const {b,state,connect}=fixture()
 const q=await connect('ask',true)
 try{
  let release
  state.delay=new Promise(r=>release=r)
  const work=b.review(q)
  await new Promise(r=>setImmediate(r))
  await assert.rejects(b.review(q))
  await assert.rejects(b.review({...q,id:'old'}))
  assert.deepEqual(state.closed,[])
  release()
  assert.equal((await work).left,2)
  state.row.name='变了'
  await assert.rejects(b.review(q))
  assert.deepEqual(state.closed,[q.id])
  assert.equal(b.end(q.id),false)
 }finally{b.end()}
})
test('crossing 60 seconds during trusted capture cannot start a model request',async()=>{
 const {b,state,connect}=fixture()
 const q=await connect('ask')
 try{
  state.onCapture=()=>{state.time=60001}
  await assert.rejects(b.review(q))
  assert.equal(state.count,0)
  assert.deepEqual(state.closed,[q.id])
 }finally{b.end()}
})
test('ending a replaced review must not clear a newer manual point',async()=>{
 const {b,agent,state,connect}=fixture()
 const q=await connect('act')
 let release
 state.delay=new Promise(r=>release=r)
 const old=b.review(q)
 await new Promise(r=>setImmediate(r))
 const next=agent.mark({frameId:q.frameId,action:'point',x:.4,y:.5})
 b.end(q.id);release()
 await assert.rejects(old)
 assert.deepEqual(await agent.apply(next.id),{guided:true})
 assert.ok(state.shown);assert.equal(state.actions,0)
})
test('a new workbench video task starts its own sequence counter on the same window',async()=>{
 const {b,agent,state,connect,req}=fixture()
 const q=await connect('act')
 state.result={action:'click',label:'预览',x:.5,y:.52,reason:'查看'}
 const first=await agent.apply((await b.review(q)).result.id)
 assert.equal(first.count,1)
 const id=await b.arm({frameId:first.next.frameId,mode:'act'})
 try{
  assert.ok((await new Promise(cb=>b.grant(req,cb))).video)
  const second=await b.review({...q,id,task:'找一下详情'})
  assert.equal((await agent.apply(second.result.id)).count,1)
  assert.equal(state.actions,2)
 }finally{b.end()}
})
