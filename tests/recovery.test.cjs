'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os')
const {session}=require('../app/session.cjs')
const {conductor}=require('../app/conductor.cjs')
const {samples,parse}=require('../app/routes.js')
async function scratch(t){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ld-recovery-'))
 t.after(()=>fs.rm(dir,{recursive:true,force:true}))
 return dir
}
const cfg=()=>({provider:'api',offline:true})
async function pausedSession(t){
 const folder=await scratch(t)
 const opened=[]
 const app=session({folder,platform:'win32',getConfig:cfg,
   native:async cmd=>cmd==='list'?[{app:'wps',name:path.basename(opened.at(-1))}]:[],
   openPath:async p=>{opened.push(p);if(opened.length===1)app.routePause();return ''}})
 const plan=await app.send({mode:'act',task:samples[0][4]})
 const paused=await app.routeRun(plan)
 assert.equal(paused.paused,true)
 assert.equal(paused.index,2)
 return {app,paused,opened,folder,file:paused.items[1]}
}
test('Reviewing a verified file during pause keeps the checkpoint and never regenerates it',async t=>{
 const {app,paused,file,opened,folder}=await pausedSession(t)
 assert.ok(await app.reopenFile(file.id))
 assert.deepEqual(opened,[opened[0],opened[0]])
 const changed=app.routeChange(paused.token,'改成飞书草稿')
 const done=await app.routeRun(changed)
 assert.ok(done.done)
 assert.equal(done.items.at(-1).kind,'lark')
 assert.deepEqual(await fs.readdir(folder),[file.name])
 assert.ok((await fs.readFile(opened[0])).includes(Buffer.from('11660')))
})
test('Declining to reopen a changed document leaves other approved steps available',async t=>{
 const {app,paused,file,opened}=await pausedSession(t)
 await fs.appendFile(opened[0],'edited')
 await assert.rejects(app.reopenFile(file.id),/修改/)
 const changed=app.routeChange(paused.token,'跳过看板')
 assert.equal((await app.routeRun(changed)).items.at(-1).kind,'wechat')
 assert.equal(opened.length,1)
})
test('Esc during an app handoff prevents a late activation after catalog resolves',async()=>{
 let release,launched=0
 const catalog=new Promise(ok=>{release=ok})
 const app=session({platform:'darwin',getConfig:cfg,native:async cmd=>{
   if(cmd==='catalog')return catalog
   if(cmd==='launch'){launched++;return {pid:17}}
   assert.fail(cmd)
 }})
 const handoff=app.handoff('wechat')
 app.abort()
 release([{bundle:'com.tencent.xinWeChat'}])
 await assert.rejects(handoff,/停止/)
 assert.equal(launched,0)
})
test('A pause while opening the first file does not start repair while the user takes over',async t=>{
 const folder=await scratch(t)
 const nativeCalls=[]
 const flow=conductor({folder,platform:'darwin',delay:async()=>{},native:async cmd=>{
    nativeCalls.push(cmd);return cmd==='check'?{screen:true}:[]
 },openGenerated:async()=>{flow.pause();return false}})
 const plan=flow.offer(parse(samples[0][4]),{})
 const signal=new AbortController().signal
 const paused=await flow.run(plan.token,signal)
 assert.equal(paused.paused,true)
 assert.equal(paused.retries,0)
 assert.deepEqual(nativeCalls,['check'])
 assert.equal(paused.items[1].visible,false)
 assert.ok(paused.items[1].verified)
 assert.match(paused.items[1].note,/未确认/)
})
test('Unrelated application with the same generated filename cannot verify a WPS window',async t=>{
 const folder=await scratch(t)
 let title
 const flow=conductor({folder,platform:'darwin',delay:async()=>{},
   native:async cmd=>cmd==='check'?{screen:true}:[{name:title,app:'Finder'}],
   openGenerated:async item=>{title=item.stem;return false}})
 const plan=flow.offer({...parse(samples[0][4]),dest:['sheet']},{})
 const done=await flow.run(plan.token,new AbortController().signal)
 assert.equal(done.items[1].visible,false)
})

test('Missing WPS offers an explicit fallback only for the verified original document',async t=>{
 const folder=await scratch(t)
 const opened=[],signal=new AbortController().signal
 const c=conductor({folder,platform:'darwin',delay:async()=>{},
  native:async cmd=>cmd==='check'?{screen:false}:assert.fail('no screen access'),
  openGenerated:async()=>{throw Error('app missing')},openPath:async f=>{opened.push(f);return ''}})
 const a=c.offer({...parse(samples[0][4]),dest:['sheet','board','lark']},{})
 const done=await c.run(a.token,signal)
 assert.equal(done.done,true)
 const [,sheet,board,draft]=done.items
 assert.ok(sheet.verified&&!sheet.visible&&sheet.allowDefault)
 assert.match(sheet.note,/WPS 未打开/)
 assert.equal(board.allowDefault,undefined)
 assert.equal(draft.kind,'lark')
 assert.equal(opened.length,0)
 await assert.rejects(c.openDefault(board.id,signal),/选择/)
 await assert.rejects(c.openDefault('foreign',signal),/轻点文档/)
 await c.openDefault(sheet.id,signal)
 assert.equal(opened.length,1)
 assert.equal(opened[0],path.join(folder,sheet.name))
 await fs.appendFile(opened[0],'edited')
 await assert.rejects(c.openDefault(sheet.id,signal),/修改/)
 assert.equal(opened.length,1)
})
test('Esc after a paused result is opened prevents both a late success and resuming the route',async t=>{
 const {app,paused,file}=await pausedSession(t)
 const p=app.reopenFile(file.id)
 app.abort()
 await assert.rejects(p,/停止/)
 await assert.rejects(app.routeRun(paused),/过期/)
})
test('A cancelled warm catalog lookup cannot start an app on the next turn',async()=>{
 let launched=0
 const app=session({platform:'darwin',native:async cmd=>{
   if(cmd==='catalog')return [{bundle:'com.electron.lark'}]
   if(cmd==='launch'){launched++;return {pid:3}}
   assert.fail(cmd)
 }})
 await app.apps(false)
 const p=app.handoff('lark')
 app.abort()
 await assert.rejects(p,/停止/)
 assert.equal(launched,0)
})

test('Opening and dismissing the window selector does not discard a paused route',async t=>{
 const {app,paused,opened}=await pausedSession(t)
 const original=opened.length
 await app.list()
 const changed=app.routeChange(paused.token,'改成飞书草稿')
 const done=await app.routeRun(changed)
 assert.equal(done.done,true)
 assert.equal(done.items.at(-1).kind,'lark')
 assert.equal(opened.length,original)
})
