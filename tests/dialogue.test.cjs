'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {readResponses}=require('../app/stream.cjs')
const {bridge}=require('../app/sight.cjs')
const {launchIntent,launcher}=require('../app/apps.cjs')
test('spoken result destination and canonical Mandarin amounts survive ASR',()=>{
 const {parse}=require('../app/routes.js')
 for(const [words,formula] of [['一千零八除以二十','1008/20'],['七十八乘以二十','78*20'],['三十二点五减去六十六','32.5-66']]){
  const r=parse('帮我算'+words+'用表格记录结果再生成文本备忘')
  assert.equal(r?.value,formula)
  assert.deepEqual(r.dest,['sheet','text'])
 }
 assert.equal(parse('帮我算七十八乘以二十用表格记录结果再发送给客户'),null)
})
const delta=(sequence_number,delta)=>({type:'response.output_text.delta',sequence_number,delta})
const result=text=>({type:'response.completed',response:{status:'completed',output:[{role:'assistant',type:'message',content:[{type:'output_text',text}]}]}})
function sse(...events){
 const raw=Buffer.from(events.map(x=>'event: test\r\ndata: '+JSON.stringify(x)+'\r\n\r\n').join(''))
 const body=new ReadableStream({start(c){for(let i=0;i<raw.length;i+=2)c.enqueue(raw.subarray(i,i+2));c.close()}})
 return new Response(body,{headers:{'content-type':'text/event-stream; charset=utf-8'}})
}
const fail=()=>Error('gateway')
test('responses decodes split codepoints, preserves order, supports JSON',async()=>{
 const pieces=[]
 const data=await readResponses(sse(delta(0,'好'),delta(1,'的'),result('好的')),s=>pieces.push(s),null,fail)
 assert.deepEqual(data,result('好的').response)
 assert.deepEqual(pieces,['好','的'])
 assert.deepEqual(await readResponses(Response.json(data),assert.fail,null,fail),data)
})
test('a truncated, duplicated, aborted or mismatched preview cannot commit',async()=>{
 for(const events of [[delta(2,'A')],[delta(0,'A'),result('B')],[delta(3,'A'),delta(3,'B'),result('AB')],[{type:'response.incomplete'}],[{type:'response.failed'}]]){
  await assert.rejects(readResponses(sse(...events),()=>{},null,fail))
 }
 const c=new AbortController()
 await assert.rejects(readResponses(sse(delta(0,'A'),result('A')),()=>c.abort(),c.signal,fail),/停止/)
})
test('voice corrections use one grant, cap 3, reject stale replies and discard interrupted history',async t=>{
 const receiver={},win={id:82,name:'练习'},pieces=[],rounds=[]
 let start,release
 const began=new Promise(ok=>start=ok)
 const b=bridge({agent:{sightTarget:async()=>win,sightTurn:async(q,rec)=>({result:await rec(q)})},
  receiver:()=>receiver,sources:async()=>[{id:'window:82:0',name:win.name}],delta:v=>pieces.push(v.piece),
  recognize:async q=>{rounds.push(q.history);if(rounds.length===1){q.onDelta('开头');start();await new Promise(ok=>release=ok);q.onDelta('过期')}
   return {action:'answer',reason:'回答'+rounds.length}}})
 t.after(()=>b.end())
 const base={mode:'ask',frameId:'1',mic:true,dialogue:true}
 for(const v of [{mode:'guide'},{mode:'act'},{mic:false},{continuous:true}])await assert.rejects(b.arm({...base,...v}))
 const id=await b.arm(base)
 await b.grant({frame:receiver,videoRequested:true},v=>assert.ok(v.video))
 const opts={id,pcm:Float32Array.of(1)}
 const p=b.review(opts);await began
 assert.equal(b.interrupt({id,turn:3}),false)
 assert.equal(b.interrupt({id,turn:1}),true)
 release()
 assert.ok((await p).interrupted)
 assert.deepEqual(pieces,['开头'])
 await b.review(opts);await b.review(opts)
 assert.deepEqual(rounds,[[],[],['回答2']])
 await assert.rejects(b.review(opts))
})
test('creative applications resolve through installed inventory only',async()=>{
 assert.equal(launchIntent('打开PS').id,'photoshop')
 assert.equal(launchIntent('打开 Blender，然后点击预览').id,'blender')
 const rows=['Adobe Photoshop 2026','Blender 4.5 LTS','剪映专业版','Blender Native Other','PS unrelated']
 const a=launcher(async()=>rows.map((name,i)=>({name,appId:'Fixture'+i})),'win32')
 assert.deepEqual((await a.list()).map(v=>v.id),['photoshop','blender','capcut'])
 await assert.rejects(a.launch('uninstalled'))
})
test('only explicit, corroborated native Blender workspaces below title bar qualify',()=>{
 const {localPlan}=require('../app/local.cjs')
 const {parsePlan}=require('../app/core.cjs')
 const s={width:1220,height:868,workspaceHeight:868}
 const rows=['Layout','Modeling','Sculpting'].map((text,i)=>({x:.24+.05*i,y:45/868,text}))
 const plan=(r,scr=s)=>localPlan({text:'modeling',click:true},r,scr,'act')
 assert.equal(plan(rows).action,'click')
 assert.equal(plan(rows,{...s,workspaceHeight:null}).action,'manual')
 assert.equal(plan(rows.slice(0,2)).action,'manual')
 assert.equal(plan(rows.map(r=>({...r,y:.022}))).action,'manual')
 assert.equal(plan([...rows,rows[1]]).action,'answer')
 assert.equal(parsePlan(JSON.stringify({action:'click',label:'Modeling',x:350,y:45}), 'act',s).action,'manual')
})
test('Blender modified marker only refreshes matching post-click preview',async()=>{
 const {session}=require('../app/session.cjs')
 for(const [suffix,expected] of [['* Untitled',true],['* New',false],['Untitled Copy',false]]){
  const target={app:'Blender',name:'Untitled',id:'93',pid:596,w:1220,h:868,width:1220,height:868}
  let acted=false
  const a=session({platform:'darwin',getConfig:()=>({provider:'api'}),bitmap:()=>Buffer.alloc(96*96*4),
   native:async cmd=>{
    if(cmd==='list')return [target]
    if(cmd==='capture')return {...target,workspaceBar:true,name:acted?suffix:target.name,base64:acted?'b':'a'}
    if(cmd==='ocr')return ['Layout','Modeling','Sculpting'].map((text,i)=>({x:.24+.05*i,y:45/868,text}))
    if(cmd==='activate')return target
    if(cmd==='check')return {access:true}
    if(cmd==='apply'){acted=true;return}
    assert.fail(cmd)
   },foreground(){},restore(){}})
  await a.list()
  const {frameId}=await a.choose(target.id)
  const p=await a.send({frameId,task:'点击Modeling',offline:true,mode:'act'})
  const r=await a.apply(p.id)
  assert.ok(r.applied)
  assert.equal(!!r.next,expected)
  await assert.rejects(a.apply(p.id))
 }
})
