'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const path=require('node:path'),fs=require('node:fs/promises'),os=require('node:os')
const {session}=require('../app/session.cjs')
const {conductor}=require('../app/conductor.cjs')
const {parse}=require('../app/routes.js')
const live='直播保本：售价 129，成本 58，投流 6800，销量 260 → 微信草稿 → WPS 表格 → Chrome 看板'
const simple='打开计算器，计算 128 × 36，把结果放到 WPS 表格里'
const scratch=async t=>{
 const folder=await fs.mkdtemp(path.join(os.tmpdir(),'ld-stop-'))
 t.after(()=>fs.rm(folder,{recursive:true,force:true}))
 return folder
}
test('Verified route artifacts survive stop during the first application open, without starting the next app',async t=>{
 const folder=await scratch(t),saved=[],opened=[]
 const a=session({platform:'win32',folder,getConfig:()=>({offline:true}),
   progress:e=>{if(e.saved)saved.push(e.saved)},
   openPath:async p=>{opened.push(p);a.abort();return ''},native:async()=>assert.fail('unexpected native call')})
 const plan=await a.send({task:live})
 await assert.rejects(a.routeRun(plan),/停止/)
 assert.equal(opened.length,1)
 assert.equal(saved.length,2)
 assert.match(saved[0].item.draft,/11660/)
 const {token,index,item}=saved[1]
 assert.equal(token,plan.token)
 assert.equal(index,2)
 assert.equal(item.verified,true)
 assert.equal(item.visible,false)
 assert.equal(item.name,path.basename(opened[0]))
 assert.equal(a.fileFor(item.id),opened[0])
 assert.ok(!JSON.stringify(saved).includes(folder))
 assert.ok((await fs.readFile(opened[0])).includes(Buffer.from('11660')))
 assert.equal((await fs.readdir(folder)).length,1)
 await assert.rejects(a.routeRun(plan),/过期/)
})
test('One-step calculator receipt is available before dispatch and remains accessible after stop',async t=>{
 const folder=await scratch(t),saved=[]
 let opened=0
 const a=session({folder,platform:'win32',progress:e=>{if(e.saved)saved.push(e.saved)},openPath:async()=>{opened++;a.abort();return ''}})
 const plan=await a.send({task:simple})
 await assert.rejects(a.executeWork(plan.token),/停止/)
 assert.equal(saved.length,1)
 assert.equal(saved[0].token,plan.token)
 assert.equal(saved[0].item.id,plan.token)
 assert.match(saved[0].item.summary,/4608/)
 assert.equal(opened,1)
 const file=a.fileFor(plan.token)
 assert.equal(path.basename(file),saved[0].item.name)
 assert.ok((await fs.readFile(file)).includes(Buffer.from('4608')))
})
test('A modified one-step file cannot be reopened automatically even with the same length and inode',async t=>{
 const folder=await scratch(t)
 let opened=0
 const a=session({folder,platform:'win32',openPath:async()=>{opened++;return ''}})
 const plan=await a.send({task:simple})
 await a.executeWork(plan.token)
 const file=a.fileFor(plan.token),content=await fs.readFile(file)
 content[10]^=1
 await fs.writeFile(file,content)
 await assert.rejects(a.reopenFile(plan.token),/修改|替换/)
 assert.equal(opened,1)
})
test('Stop during asynchronous one-step file verification prevents dispatch',async t=>{
 const folder=await scratch(t)
 let opened=0
 const a=session({folder,platform:'win32',openPath:async()=>{opened++;return ''}})
 const plan=await a.send({task:simple})
 await a.executeWork(plan.token)
 const later=a.reopenFile(plan.token)
 a.abort()
 await assert.rejects(later,/停止/)
 assert.equal(opened,1)
})
test('Pausing as the file becomes ready skips activation and preserves the next destination',async t=>{
 const folder=await scratch(t),opens=[]
 const c=conductor({folder,platform:'darwin',delay:async()=>{},native:async()=>({screen:true}),
   saved:e=>{if(e.item.name)c.pause()},openGenerated:async item=>{opens.push(item.kind);return true}})
 const plan=c.offer({...parse(live),dest:['sheet','lark']},{})
 const signal=new AbortController().signal
 const half=await c.run(plan.token,signal)
 assert.ok(half.paused)
 assert.deepEqual(opens,[])
 assert.equal(half.index,2)
 assert.match(half.items[1].note,/未打开/)
 const done=await c.run(half.token,signal)
 assert.ok(done.done);assert.match(done.items[2].draft,/11660/)
 assert.equal((await fs.readdir(folder)).length,1)
})
test('A signal-aborted run cannot be resubmitted using the same token',async t=>{
 const folder=await scratch(t),ac=new AbortController()
 const c=conductor({folder,platform:'win32',delay:async()=>{},openGenerated:async()=>{ac.abort();return true}})
 const p=c.offer(parse(live),{})
 await assert.rejects(c.run(p.token,ac.signal),/停止/)
 await assert.rejects(c.run(p.token,new AbortController().signal),/过期/)
 assert.equal((await fs.readdir(folder)).length,1)
})
test('Recovery after an interrupted window check does not generate a second file',async t=>{
 const folder=await scratch(t)
 let first=true
 const c=conductor({folder,platform:'win32',delay:async()=>{},native:async()=>[],openGenerated:async()=>false,
  progress:d=>{if(d.route.repair&&first){first=false;throw Error('测试中断')}}})
 const p=c.offer({...parse(live),dest:['doc','wechat']},{})
 const s=new AbortController().signal
 const paused=await c.run(p.token,s)
 assert.equal(paused.paused,true)
 const done=await c.run(p.token,s)
 assert.equal(done.items.length,3)
 assert.equal(done.items[1].id,paused.items[1].id)
 assert.equal(done.items[2].kind,'wechat')
 assert.equal((await fs.readdir(folder)).length,1)
})

test('A fresh pause at the start of a resumed step prevents its write even when repeated',async t=>{
 const folder=await scratch(t)
 let requests=0
 const c=conductor({folder,platform:'win32',delay:async()=>{},openGenerated:async()=>true,
   progress:({route})=>{if(route.index===1&&requests<2){requests++;c.pause()}}})
 const plan=c.offer({...parse(live),dest:['sheet','wechat']},{})
 const signal=new AbortController().signal
 for(let i=0;i<2;i++){
   const paused=await c.run(plan.token,signal)
   assert.equal(paused.paused,true)
   assert.equal(paused.index,1)
   assert.equal((await fs.readdir(folder)).length,0)
 }
 const done=await c.run(plan.token,signal)
 assert.ok(done.done)
 assert.equal((await fs.readdir(folder)).length,1)
})
