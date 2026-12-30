'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {memory,explicit}=require('../app/memory.cjs')
const {createStudio}=require('../app/creative.cjs')
const {permissionMonitor}=require('../app/permissions.cjs')
function host(fn){return {getMediaAccessStatus:fn}}
test('coalesced passive preflight revalidates mismatches and never masks denial',async()=>{
 let ok=false,h='granted',access=false,v=0,calls=0
 const p=permissionMonitor({mac:true,system:host(()=>h),probe:async cmd=>{
  if(cmd==='check'){calls++;return {access,screen:ok}}
  v++;return {granted:true}
 }})
 const r=await Promise.all([p.refresh(),p.refresh()])
 assert.equal(calls,1);assert.equal(v,1)
 assert.equal(r[0].screen,'granted');assert.equal(r[0].access,'denied')
 h='denied';access=true
 assert.equal((await p.refresh()).screen,'denied')
 assert.equal((await p.refresh()).access,'granted');assert.equal(v,1)
})
test('late passive result cannot replace real refusal, force is queued',async()=>{
 let go,started,v=0
 const gate=new Promise(r=>started=r)
 const p=permissionMonitor({mac:true,system:host(()=>'granted'),probe:async cmd=>{
  if(cmd==='check'){started();if(!go)await new Promise(r=>go=r);return {screen:true,access:true}}
  if(cmd==='verify-screen'){v++;return {granted:true}}
  throw Object.assign(Error('denied'),{code:'SCREEN_DENIED'})
 }})
 const first=p.refresh()
 await gate;const check=p.refresh(true)
 await assert.rejects(p.native('capture'))
 go()
 assert.equal((await first).screen,'denied')
 assert.equal((await check).screen,'granted');assert.equal(v,1)
})
test('no permission prompts on ungranted passive state, transient failure unknown',async()=>{
 const p=permissionMonitor({mac:true,system:host(()=>'not-determined'),probe:async cmd=>{assert.equal(cmd,'check');throw Error('timeout')}})
 assert.equal((await p.refresh()).screen,'unknown')
 assert.equal((await p.refresh()).access,'unknown')
})
test('per-account journal, rotating credentials, privacy, expiry, compression and deletion',t=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'tavi-'))
 t.after(()=>fs.rmSync(folder,{recursive:true,force:true}))
 let tick=Date.now();const m=memory(folder,()=>tick)
 const a=m.scope('api','credential1','a'),b=m.scope('api','credential2','b')
 assert.equal(a,m.scope('api','credential2','a'));assert.notEqual(a,b);assert.throws(()=>m.open('../a'))
 const first=m.open(a)
 first.note('ask','以后叫我小林，以后请先给结论')
 assert.equal(first.view().name,'小林');assert.equal(first.view().style,'先给结论')
 assert.equal(first.hint(),'');assert.equal(m.open(b).view().name,'')
 first.change({action:'save',enabled:true,share:true,name:'小林',style:'先给结论'})
 assert.match(first.hint(),/小林/)
 first.note('act','不要记住 13800138000 sk-secret private@gmail.com 真实联系人')
 first.note('change','发给张三的表格改为 13800138000')
 for(let i=0;i<36;i++)first.note('shorter')
 assert.equal(first.view().recent.length,32);assert.equal(first.view().suggestion,'简明扼要')
 for(const file of fs.readdirSync(first.dir)){
  const f=path.join(first.dir,file)
  assert.doesNotMatch(fs.readFileSync(f,'utf8'),/1380|sk-secret|@|张三|真实联系人|credential/)
  if(process.platform!=='win32')assert.equal(fs.statSync(f).mode&0o777,0o600)
 }
 first.change({action:'compress'});assert.equal(first.view().recent.length,0);assert.equal(first.view().counts['精简草稿'],36)
 first.note('ask','以后不要叫我小林');assert.equal(first.view().name,'')
 tick+=604800001;assert.equal(first.view().recent.length,0)
 first.change({action:'save',enabled:false,share:false,style:'',name:''})
 first.note('ask','以后叫我阿明');assert.equal(first.view().name,'')
 first.change({action:'clear'});assert.deepEqual(fs.readdirSync(first.dir),[])
 assert.equal(explicit('叫我sk-test').name,undefined)
})
function demo(){
 const calls=[];let tick=0
 const studio=createStudio({config:async()=>({key:'synthetic',provider:'api'}),now:()=>tick,transport:async(url,req)=>{
  const body=req.body&&JSON.parse(req.body)
  if(url.includes('/v2/models')){
   const isVideo=url.includes('VIDEO')||url.endsWith('/video')
   const model={publicModelId:isVideo?'video':'image',modelType:isVideo?'VIDEO':'IMAGE',displayName:isVideo?'测试文生视频':'测试绘图',routingModes:['COST_FIRST'],paramsSchema:{properties:{}}}
   return {ok:true,json:async()=>url.includes('?')?{models:[model,{modelType:'TEXT',publicModelId:'llm',displayName:'llm'}]}:{model}}
  }
  calls.push({url,body})
  const data=url.endsWith('/models')?{data:[{id:'text',input_modalities:['text']},{id:'other',protocols:['RESPONSES']}]}:body?.dryRun?
   {readyToGenerate:true,wouldCreateTask:false,estimatedReservationMicros:'500000',pricingSnapshot:{ok:true}}:
   body?{taskId:'test-job'}:{task:{status:'SUCCESS',resultUrl:'https://files.ai-hive.cn/mock.mp4'}}
  return {ok:true,json:async()=>data}
 }})
 return {studio,calls,advance:ms=>tick+=ms}
}
test('only media can be selected and invalid account items are rejected',async()=>{
 const {studio}=demo()
 assert.deepEqual((await studio.catalog('video')).map(x=>x.id),['video'])
 await assert.rejects(studio.catalog('text'))
 await assert.rejects(studio.detail({id:'llm',kind:'video'}))
 await assert.rejects(studio.detail({id:'other',kind:'image'}))
 assert.equal(studio.pick,undefined)
 assert.equal(studio.model,undefined)
})
for(const kind of ['image','video'])test(kind+' uses dry run then exactly one confirmed request, polls original job',async()=>{
 const {studio,calls,advance}=demo()
 const quote=await studio.quote({id:kind,kind,prompt:'plane'})
 assert.equal(calls.length,1);assert.equal(calls[0].body.dryRun,true)
 const run=studio.commit(quote.id)
 await assert.rejects(studio.commit(quote.id));const task=await run
 assert.equal(calls.length,2);assert.ok(calls[1].body.clientRequestId)
 assert.ok((await studio.status(task.token)).wait>0)
 advance(6000);assert.equal((await studio.status(task.token)).done,true)
 assert.match(studio.result(task.token),/mock.mp4/)
 studio.reset();assert.throws(()=>studio.result(task.token))
 const another=await studio.quote({id:kind,kind,prompt:'plane'});advance(301000)
 await assert.rejects(studio.commit(another.id));assert.equal(calls.length,4)
})
