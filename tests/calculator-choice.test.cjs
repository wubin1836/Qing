'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os')
const {workflow}=require('../app/work.cjs')
const {workRequest}=require('../app/work.js')
const {conductor}=require('../app/conductor.cjs')
const {parse}=require('../app/routes.js')
const request=workRequest('计算128乘以36，把结果写入WPS表格')
const chain=parse('计算128乘以36，把结果写入WPS表格，再生成飞书草稿')
const signal=new AbortController().signal
async function fixture(t,handler){
 const folder=await fs.mkdtemp(path.join(os.tmpdir(),'calc-choice-'))
 t.after(()=>fs.rm(folder,{recursive:true,force:true}))
 const calls=[],opens=[]
 const options={folder,platform:'darwin',apps:{launch:async()=>({pid:9})},
  native:async(cmd,p)=>{if(cmd==='check')return {screen:true};assert.equal(cmd,'compute');calls.push(p.previous);return handler(p)},
  openGenerated:async item=>{opens.push(item.file);return true},delay:async()=>{}}
 const w=workflow(options),c=conductor(options)
 const run=token=>w.run(token,signal,()=>{})
 return {folder,w,c,run,calls,opens}
}
test('Never treat a previous answer as approval to clear an identical reading',async t=>{
 let displayed='0'
 const {w,run,calls}=await fixture(t,p=>{
   if(displayed!=='0'&&p.previous!==displayed)return {occupied:true,current:displayed}
   displayed='4608';return {display:displayed}
 })
 const a=await run(w.offer(request).token)
 assert.equal(a.value,'4608')
 const b=await run(w.offer(request).token)
 assert.equal(b.occupied,true)
 assert.deepEqual(calls,[undefined,undefined])
})
test('Keeping a busy display runs exact local math, creates one checked spreadsheet, ignores stale choices',async t=>{
 const {w,run,calls,folder}=await fixture(t,()=>({occupied:true,current:'25'}))
 const pending=await run(w.offer(request).token)
 assert.ok(pending.localToken&&pending.localToken!==pending.token)
 assert.equal((await fs.readdir(folder)).length,0)
 const local=await run(pending.localToken)
 assert.equal(local.value,'4608')
 assert.equal(local.local,true)
 assert.match(local.steps[0],/本机/)
 assert.equal(calls.length,1)
 assert.ok((await fs.readFile(w.pathFor(local.token))).includes(Buffer.from('4608')))
 await assert.rejects(run(pending.token),/过期/)
 await assert.rejects(run(pending.localToken),/过期/)
 assert.equal((await fs.readdir(folder)).length,1)
})
test('A changed value requires a second review, no stale permission survives',async t=>{
 const {w,run,calls}=await fixture(t,p=>p.previous==='38'?{display:'4608'}:{occupied:true,current:p.previous?'38':'25'})
 const first=await run(w.offer(request).token)
 const next=await run(first.token)
 assert.equal(next.current,'38')
 await assert.rejects(run(first.localToken),/过期/)
 const done=await run(next.token)
 assert.equal(done.value,'4608')
 assert.deepEqual(calls,[undefined,'25','38'])
})
test('Denied key presses offer local work but never create a file until accepted',async t=>{
 const {w,run,calls,folder}=await fixture(t,()=>{throw Object.assign(Error('未允许按键'),{code:'AX_DENIED'})})
 const denied=await run(w.offer(request).token)
 assert.ok(denied.localToken&&!denied.token)
 assert.equal((await fs.readdir(folder)).length,0)
 await assert.rejects(run(undefined),/过期/)
 assert.equal((await run(denied.localToken)).value,'4608')
 assert.equal(calls.length,1)
})
test('Mismatched readback or focus loss cannot be converted to a local success',async t=>{
 const {w,run,folder}=await fixture(t,()=>{throw Error('计算器焦点改变，已停止输入。')})
 await assert.rejects(run(w.offer(request).token),/焦点改变/)
 assert.equal((await fs.readdir(folder)).length,0)
})
test('A multi-output route may preserve a nonzero reading and finish without repeating the app launch',async t=>{
 const {c,calls,opens}=await fixture(t,()=>({occupied:true,current:'33'}))
 const paused=await c.run(c.offer(chain,{}).token,signal)
 assert.equal(paused.occupied,'33')
 await assert.rejects(c.run(paused.token,signal,null,true,false,true),/选择/)
 const final=await c.run(paused.token,signal,null,false,false,true)
 assert.deepEqual(calls,[undefined])
 assert.equal(opens.length,1)
 assert.equal(final.done,true)
 assert.match(final.items.at(-1).draft,/4608/)
 assert.match(final.items[0].note,/保留.*本机/)
})
