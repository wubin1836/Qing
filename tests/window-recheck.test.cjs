'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os')
const {session}=require('../app/session.cjs')
const {workflow}=require('../app/work.cjs')
const {workRequest}=require('../app/work.js')
const {conductor}=require('../app/conductor.cjs')
const {parse}=require('../app/routes.js')
const simple='新建 WPS 文档，写入「只写进新文档」'
const live='直播保本：售价 129，成本 58，投流 6800，销量 260 → WPS 表格 → 微信草稿'
async function setup(t,platform='win32'){
 const folder=await fs.mkdtemp(path.join(os.tmpdir(),'ld-recheck-'))
 t.after(()=>fs.rm(folder,{recursive:true,force:true}))
 const fx={folder,window:[],calls:[],opened:[],screen:true}
 fx.options={platform,folder,delay:async()=>{},openTimeout:50,openPath:async file=>{fx.opened.push(file);return ''},
  native:async cmd=>{
   fx.calls.push(cmd)
   if(cmd==='check')return {screen:fx.screen}
   if(cmd==='list')return fx.window
   assert.fail('Unexpected native action '+cmd)
  }}
 fx.s=new AbortController().signal
 return fx
}
test('An explicit late check finds a single-step document in Word without activating it or writing again',async t=>{
 const fx=await setup(t),a=session(fx.options)
 const p=await a.send({task:simple}),out=await a.executeWork(p.token)
 assert.equal(out.visible,false)
 assert.equal(fx.opened.length,1)
 fx.window=[{app:'WINWORD',name:out.name+' - Word'}]
 assert.equal(await a.checkFile(p.token),true)
 assert.equal(fx.opened.length,1)
 assert.deepEqual(await fs.readdir(fx.folder),[out.name])
 await assert.rejects(a.checkFile('not-in-this-session'),/文档|文件/)
 await fs.appendFile(fx.opened[0],'用户编辑')
 await assert.rejects(a.checkFile(p.token),/修改|替换/)
 assert.equal(fx.opened.length,1)
})
test('Do not mark a Windows spreadsheet as seen in Explorer, a browser tab, wrong extension or similar name',async t=>{
 const fx=await setup(t)
 const c=conductor({...fx.options,openGenerated:async item=>{
  fx.window=[{app:'explorer',name:path.basename(item.file)}];return false
 }})
 const result=await c.run(c.offer(parse(live),{}).token,fx.s)
 const item=result.items[1]
 assert.equal(item.visible,false)
 const stem=path.parse(item.name).name
 for(const [app,name] of [['chrome',item.name],['explorer',item.name],['et',stem+'0.xlsx'],['excel',stem+'.docx'],['et',item.name+'.bak'],['Excel','副本'+item.name],['OneNote',stem],['Excel',stem+'-copy.xlsx']]){
   fx.window=[{app,name}]
   assert.equal(await c.checkFile(item.id,fx.s),false,app+' '+name)
 }
 for(const [app,name] of [['et',stem+' - WPS Office'],['EXCEL',item.name+' - Excel'],['WPS',item.name]]){
  fx.window=[{app,name}]
  assert.equal(await c.checkFile(item.id,fx.s),true)
 }
 assert.equal(fx.opened.length,0)
})
test('Rechecking a paused route updates the checkpoint. The next draft never reruns the file',async t=>{
 const fx=await setup(t,'darwin')
 fx.screen=false
 const c=conductor({...fx.options,openGenerated:async()=>{c.pause();return false}})
 const p=await c.run(c.offer(parse(live),{}).token,fx.s)
 const x=p.items[1]
 assert.ok(p.paused&&!x.visible)
 await assert.rejects(c.checkFile(x.id,fx.s),/录屏/)
 assert.ok(!fx.calls.includes('list'))
 fx.screen=true;fx.window=[{app:'WPS Office',name:x.name+' - WPS'}]
 assert.equal(await c.checkFile(x.id,fx.s),true)
 const revised=c.change(p.token,'改成飞书草稿')
 assert.equal(revised.items[1].visible,true)
 const done=await c.run(revised.token,fx.s)
 assert.equal(done.items[1].visible,true)
 assert.equal(done.items[2].kind,'lark')
 assert.deepEqual(await fs.readdir(fx.folder),[x.name])
 assert.equal(fx.opened.length,0)
})
test('Esc and edits during the native window lookup both invalidate a successful-looking receipt',async t=>{
 const fx=await setup(t)
 let ready,rows
 const a=session({...fx.options,native:async cmd=>{if(cmd==='list'){ready.resolve();return rows.promise}return []}})
 const p=await a.send({task:simple}),out=await a.executeWork(p.token)
 for(const userAction of ['stop','edit']){
   ready=Promise.withResolvers();rows=Promise.withResolvers()
   const check=a.checkFile(p.token)
   await ready.promise
   if(userAction==='stop')a.abort()
   else await fs.appendFile(fx.opened[0],'changed')
   rows.resolve([{app:'wps',name:out.name}])
   await assert.rejects(check,/停止|修改|替换/)
 }
 assert.equal(fx.opened.length,1)
})
test('A missing Mac office app offers default opening of the verified single result only by explicit choice',async t=>{
 const fx=await setup(t,'darwin')
 const w=workflow({...fx.options,openGenerated:async()=>{throw Error('目标应用不可用')}})
 const p=w.offer(workRequest(simple))
 const result=await w.run(p.token,fx.s,()=>{})
 assert.ok(result.allowDefault)
 assert.equal(fx.opened.length,0)
 await w.openDefault(p.token,fx.s)
 assert.deepEqual(fx.opened,[path.join(fx.folder,result.name)])
 fx.window=[{app:'Microsoft Word',name:result.name+' - Word'}]
 assert.ok(await w.checkFile(p.token,fx.s))
 await fs.appendFile(fx.opened[0],'changed')
 await assert.rejects(w.openDefault(p.token,fx.s),/修改|替换/)
 assert.equal(fx.opened.length,1)
})
