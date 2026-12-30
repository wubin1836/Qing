'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {session}=require('../app/session.cjs')
async function fixture(task='点击筛选'){
 const row={id:'130',name:'面板',app:'测试',pid:234,w:480,h:310,width:480,height:310}
 const state={pixels:0,hits:0,time:0,pos:[.4],label:'筛选',pid:row.pid}
 const a=session({native:async(cmd,params)=>{
  if(cmd==='check')return {access:true}
  if(cmd==='list')return [row]
  if(cmd==='capture')return {...row,base64:'sample'+state.pixels}
  if(cmd==='activate')return {...row,pid:state.pid}
  if(cmd==='ocr'){
   if(state.cancel)a.abort()
   return state.pos.map(x=>({text:state.label,x,y:.56}))
  }
  if(cmd==='apply'){state.hits++;return {}}
  throw Error(cmd)
 },bitmap:url=>Buffer.alloc(96*96*4,Number(url.slice(-1))*90),now:()=>state.time,
 foreground(){},restore(){},getConfig:()=>({provider:'api'}),ask:()=>assert.fail('unexpected network')})
 await a.list()
 const initial=await a.choose(row.id)
 const plan=await a.send({mode:'act',task})
 state.pixels=1
 return {a,state,initial,plan}
}
test('focus change refreshes from active app and requires fresh user confirmation',async()=>{
 const {a,state,initial,plan}=await fixture()
 const review=await a.apply(plan.id)
 assert.equal(review.review,true)
 assert.equal(state.hits,0)
 assert.notEqual(review.next.frameId,initial.frameId)
 assert.ok(review.next.screen.url.endsWith('sample1'))
 assert.notEqual(review.proposal.id,plan.id)
 assert.equal(review.proposal.action,'click')
 assert.equal(review.proposal.cloud,undefined)
 await assert.rejects(a.apply(plan.id))
 assert.ok((await a.apply(review.proposal.id)).applied)
 assert.equal(state.hits,1)
 await assert.rejects(a.apply(review.proposal.id))
})
test('second appearance change stops without authorizing another click',async()=>{
 const {a,state,plan}=await fixture()
 const review=await a.apply(plan.id);state.pixels=2
 await assert.rejects(a.apply(review.proposal.id),/画面改变/)
 assert.equal(state.hits,0)
})
test('new foreground plan expires independently',async()=>{
 const {a,state,plan}=await fixture()
 const review=await a.apply(plan.id);state.time=60001
 await assert.rejects(a.apply(review.proposal.id),/过期/)
 assert.equal(state.hits,0)
})
for(const [label,change] of Object.entries({renamed:{label:'删除'},moved:{pos:[.6]},ambiguous:{pos:[.3,.4]},missing:{pos:[]}})){
 test('changed target '+label+' cannot be reused',async()=>{
  const {a,state,plan}=await fixture()
  Object.assign(state,change)
  const review=await a.apply(plan.id)
  assert.equal(review.review,true);assert.equal(review.proposal,undefined)
  await assert.rejects(a.apply(plan.id))
  assert.equal(state.hits,0)
 })
}
test('a typed value never follows a changed target',async()=>{
 const {a,state,plan}=await fixture('在「筛选」输入「合成数据」')
 assert.equal(plan.action,'type')
 await assert.rejects(a.apply(plan.id),/画面改变/)
 assert.equal(state.hits,0)
})
test('cancellation during recognition invalidates refresh',async()=>{
 const {a,state,plan}=await fixture();state.cancel=true
 await assert.rejects(a.apply(plan.id),/已停止/)
 assert.equal(state.hits,0)
})
test('process identity changes before review still stop',async()=>{
 const {a,state,plan}=await fixture();state.pid++
 await assert.rejects(a.apply(plan.id),/目标窗口已变化/)
 assert.equal(state.hits,0)
})
