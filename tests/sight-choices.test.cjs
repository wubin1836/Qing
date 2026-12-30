'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {session}=require('../app/session.cjs')
const {harmless}=require('../app/live.cjs')
const left={text:'预览',x:.24,y:.48},right={text:'预览',x:.76,y:.48}
const screen={id:'72',pid:264,name:'清单',app:'练习',width:800,height:500,w:800,h:500}
function rig({first=false,race=false,platform='darwin',provider='api'}={}){
 const state={time:0,target:{...screen},rows:[right,left],provider,hits:[],reads:0,shots:0}
 const a=session({platform,now:()=>state.time,getConfig:full=>{assert.ok(!full);return {provider:state.provider}},
  bitmap:()=>Buffer.alloc(96*96*4),foreground(){},restore(){},native:async(cmd,q)=>{
   if(cmd==='list')return [state.target]
   if(cmd==='activate')return state.target
   if(cmd==='check')return {access:true}
   if(cmd==='capture'){
    const step=state.hits.length
    const base64=(!first&&!step)?'begin':step>(first?0:1)?'after'+step:race&&++state.shots<3?'one':state.image||'pair'
    return {...state.target,base64}
   }
   if(cmd==='ocr'){
    state.reads++
    if(q.base64==='begin')return [{text:'展开',x:.25,y:.4}]
    if(q.base64==='one')return [left]
    if(q.base64.startsWith('after'))return [{text:'详情',x:.56,y:.4}]
    return state.rows.map(r=>({...r}))
   }
   if(cmd==='apply'){state.hits.push(q.x);return}
   throw Error(cmd)
  }})
 const start=async()=>{
  await a.list()
  const {frameId}=await a.choose('72')
  if(first)return {result:await a.send({mode:'act',frameId,task:'点击预览'}),attached:{frameId}}
  const p=await a.sightTurn({mode:'act',frameId,task:'先点击展开，再点击预览，再点详情',frames:[]},()=>assert.fail('no model'))
  const paused=await a.apply(p.result.id,false,true)
  assert.deepEqual(state.hits,[.25])
  return {result:paused.proposal,attached:paused.next}
 }
 return {state,a,start}
}
test('a distant duplicate or a spacing variant invalidates unattended navigation',()=>{
 const p={action:'click',label:'预览',x:left.x,y:left.y,local:true}
 for(const text of ['预览','预 览','「预览」'])assert.equal(harmless(p,[left,{...right,text}],true),false)
})
for(const race of [true,false])test('choose one preview, reconfirm once and finish the remaining step, late duplicate '+race,async()=>{
 const {a,state,start}=rig({race})
 const {result:p,attached}=await start()
 assert.ok(p?.choice)
 assert.deepEqual(p.marks.map(q=>q.x),[.24,.76])
 assert.equal(p.remaining,2)
 await assert.rejects(a.apply(p.id,false,true))
 for(const index of [-1,2,1.1,'1'])await assert.rejects(a.pickMatch({id:p.id,frameId:attached.frameId,index}))
 const select=()=>a.pickMatch({id:p.id,frameId:attached.frameId,index:1})
 const picked=await select()
 await assert.rejects(select())
 assert.equal(picked.result.x,.76);assert.equal(picked.result.chain,2)
 assert.deepEqual(state.hits,[.25])
 const done=await a.apply(picked.result.id,false,true)
 assert.equal(done.count,3);assert.deepEqual(state.hits,[.25,.76,.56])
 await assert.rejects(a.apply(picked.result.id))
})
test('expiry, cancellation, changed identity, renamed or shifted candidates prevent a stale selection',async()=>{
 for(const change of ['time','cancel','identity','shift','provider','missing','add']){
  const {a,state,start}=rig({first:true})
  const {result:p,attached}=await start()
  assert.ok(p.choice)
  if(change==='time')state.time=60001
  if(change==='cancel')a.abort()
  if(change==='identity')state.target.name='别的文档'
  if(change==='provider')state.provider='mcp'
  if(change==='shift')state.rows=[{...right,x:.62},left]
  if(change==='missing')state.rows=[left]
  if(change==='add')state.rows.push({...right,y:.82})
  await assert.rejects(a.pickMatch({id:p.id,frameId:attached.frameId,index:0}))
  assert.deepEqual(state.hits,[])
 }
})
test('after selection the same-image Windows tree and changed-image macOS OCR are rechecked before click',async()=>{
 for(const platform of ['win32','darwin']){
  const {a,state,start}=rig({first:true,platform})
  const {result:p,attached}=await start()
  assert.ok(p.choice)
  const r=await a.pickMatch({id:p.id,frameId:attached.frameId,index:1})
  state.rows=[left,{...right,x:.8}]
  if(platform==='darwin')state.image='changed'
  await assert.rejects(a.apply(r.result.id),/位置|目标|变化/)
  assert.deepEqual(state.hits,[])
 }
})
test('MCP duplicate selection stays local and only approved targets can be clicked',async()=>{
 const {a,state,start}=rig({first:true,provider:'mcp'})
 const {result:p,attached}=await start()
 assert.ok(p.choice)
 const picked=await a.pickMatch({id:p.id,frameId:attached.frameId,index:0})
 assert.deepEqual(state.hits,[])
 assert.equal(picked.result.chain,undefined)
 assert.equal((await a.apply(picked.result.id)).count,1)
 assert.deepEqual(state.hits,[.24])
})
test('overlapping labels, too many matches and non-navigation actions are not selectable',async()=>{
 for(const rows of [[left,{...left,x:.241}],Array.from({length:6},(_,i)=>({...left,x:.15+i*.11})),[{...left,text:'提交'},{...right,text:'提交'}]]){
  const {a,state}=rig({first:true})
  state.rows=rows
  await a.list()
  const {frameId}=await a.choose('72')
  const p=await a.send({frameId,mode:'act',task:'点击'+rows[0].text})
  assert.ok(!p.id&&!p.choice)
  assert.deepEqual(state.hits,[])
 }
})
test('a truncated recognition result cannot prove uniqueness',async()=>{
 for(const provider of ['mcp','api']){
  const {state,start}=rig({first:true,provider})
  const filler=Array.from({length:provider==='mcp'?159:199},(_,i)=>({text:'清单'+i,x:.52,y:.37}))
  state.rows=[left,...filler,...(provider==='mcp'?[right]:[])]
  const {result}=await start()
  assert.equal(result.action,'answer')
  assert.match(result.reason,/上限/)
  assert.ok(!result.id&&!result.choice)
  assert.deepEqual(state.hits,[])
 }
})
