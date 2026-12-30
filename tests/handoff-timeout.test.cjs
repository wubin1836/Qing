'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path')
const {workflow}=require('../app/work.cjs'),{conductor}=require('../app/conductor.cjs')
const {workRequest}=require('../app/work.js'),{parse}=require('../app/routes.js')
const {setTimeout:wait}=require('node:timers/promises')
const input='计算 128 × 36，把结果放到 WPS 表格里'
async function fixture(t){
 const folder=await fs.mkdtemp(path.join(os.tmpdir(),'ld-application-'))
 t.after(()=>fs.rm(folder,{recursive:true,force:true}))
 const started=Promise.withResolvers(),pending=Promise.withResolvers(),calls=[],saved=[]
 const options={folder,platform:'win32',openTimeout:40,saved:e=>saved.push(e),native:async()=>[],delay:async()=>{},
  openPath:async file=>{calls.push(file);started.resolve(file);return pending.promise}}
 const w=workflow(options),c=conductor(options)
 const ac=new AbortController(),s=ac.signal
 const work=()=>w.run(w.offer(workRequest(input)).token,s,()=>{})
 const route=()=>c.run(c.offer(parse(input+'，再做一份飞书草稿'),{}).token,s)
 const bounded=async incoming=>{
   const deadline=new AbortController()
   try{return await Promise.race([incoming,wait(550,null,{signal:deadline.signal}).then(()=>assert.fail('Task still blocked by application'))])}
   finally{deadline.abort()}
 }
 return {ac,s,w,folder,calls,saved,work,route,bounded,pending,started}
}
test('Windows no response after XLSX save returns the verified file and never reopens it twice',async t=>{
 const {work,w,folder,calls,bounded,pending,s}=await fixture(t)
 const output=await bounded(work())
 assert.equal(output.timedOut,true)
 assert.equal(output.visible,false)
 assert.ok((await fs.readFile(w.pathFor(output.token))).includes(Buffer.from('4608')))
 await assert.rejects(w.reopen(output.token,s),/仍在等待/)
 assert.equal(calls.length,1)
 pending.resolve('')
 await wait(10)
 assert.equal(await w.reopen(output.token,s),false)
 assert.equal(calls.length,2)
 assert.equal(calls[0],calls[1])
 assert.equal((await fs.readdir(folder)).length,1)
})
test('A stalled default app cannot block the subsequent draft or trigger a second dispatch',async t=>{
 const {route,calls,bounded,pending,saved}=await fixture(t)
 const result=await bounded(route())
 assert.equal(result.done,true)
 assert.match(result.items[1].note,/未回应/)
 assert.equal(result.items[1].visible,false)
 assert.equal(result.retries,0)
 assert.match(result.items.at(-1).draft,/4608/)
 pending.reject(Error('late fixture rejection'))
 await wait(10)
 assert.equal(calls.length,1)
 assert.equal(saved.length,2)
})
test('Esc cancels the wait even if Windows never replies. No following draft',async t=>{
 const {route,ac,bounded,saved,started,pending}=await fixture(t)
 const running=route()
 await started.promise
 ac.abort()
 await assert.rejects(bounded(running),/停止/)
 assert.equal(saved.length,1)
 pending.resolve('')
})
test('A real opening error is distinct from a timeout and still keeps the saved file',async t=>{
 const {work,pending,w}=await fixture(t)
 pending.resolve('missing handler')
 const result=await work()
 assert.equal(result.dispatched,false)
 assert.ok(!result.timedOut&&!!w.pathFor(result.token))
})
