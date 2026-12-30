const assert=require('node:assert/strict'),test=require('node:test')
const path=require('node:path'),fs=require('node:fs/promises'),os=require('node:os')
const {workRequest}=require('../app/work.js')
const {arithmetic,planWork,workflow}=require('../app/work.cjs')
const {documentBytes}=require('../app/office.cjs')
const {chooseTitle}=require('../app/browser.cjs')
const {session}=require('../app/session.cjs')
const task='打开计算器，计算 128 × 36，把结果放到 WPS 表格里'
test('Explicit tasks only, text is inert, no arbitrary path or overwrite',()=>{
 assert.equal(workRequest(task).expression,'128*36')
 assert.equal(workRequest('请帮我用计算器算一下0.1 + 0.2，并把结果放到WPS里').expression,'0.1+0.2')
 assert.equal(workRequest('打开文本编辑，新建文档，写入「测试」').text,'测试')
 assert.equal(workRequest('打开WPS，新建文档，写入「计划\n打样」').text,'计划\n打样')
 assert.equal(workRequest('新建 WPS 文档，写入「新建的文档」').kind,'doc')
 for(const s of ['执行：'+task,'打开计算器，计算 2+3，把结果写入WPS的预算.xlsx','新建文档，写入a然后发送','打开文档，写入「xxx」保存到/path','新建文档，写入「xxx」并转账','打开计算器，计算 alert(1) 放入WPS','请删掉文档'])assert.equal(workRequest(s),null)
})
test('Independent decimal math fails closed on precision or syntax errors',()=>{
 for(const [text,answer] of [['0.1+0.2','0.3'],['8/2','4'],['32.5-66','-33.5'],['0.001*0.001','0.000001'],['12*7','84']])assert.equal(arithmetic(text),answer)
 for(const text of ['1/3','1/0','1+2+3','0x3','1e20+1','999999999*999999999'])assert.throws(()=>arithmetic(text))
})
test('Readback mismatch cannot create a document, no model or screen needed',async()=>{
 const calls=[]
 const a=session({platform:'darwin',native:async(cmd,q)=>{
   calls.push(cmd)
   if(cmd==='catalog')return [{bundle:'com.apple.calculator'}]
   if(cmd==='launch')return {pid:32}
   if(cmd==='compute'){assert.equal(q.expression,'128*36');assert.equal(q.pid,32);assert.equal(q.expected,undefined);return {display:'456'}}
   throw Error('unexpected')
 }})
 const r=await a.send({task,offline:true})
 assert.equal(r.action,'work');assert.deepEqual(calls,[])
 await assert.rejects(a.executeWork(r.token),/不一致/)
 assert.deepEqual(calls,['catalog','launch','compute'])
 await assert.rejects(a.executeWork(r.token),/过期/)
 assert.equal(a.fileFor(r.token),undefined)
})
test('Cancel before confirmation invalidates action',async()=>{
 const a=session({platform:'darwin',native:()=>assert.fail('no side effects')})
 const r=await a.send({task})
 a.abort(true);await assert.rejects(a.executeWork(r.token))
})
test('Macro-free documents escape markup. Windows declares a local calculation and default app.',()=>{
 const data=planWork(workRequest('新建 WPS 文档，写入「A & B <f> =3」'),'darwin')
 assert.ok(documentBytes(data).includes(Buffer.from('A &amp; B &lt;f&gt; =3')))
 const win=planWork(workRequest(task),'win32')
 assert.equal(win.physical,false);assert.equal(win.app,'默认应用')
 assert.ok(documentBytes(win).includes(Buffer.from('<v>4608</v>')))
})
test('Non-overwriting output, unique paths, cancel and expiry',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ld-office-'))
 t.after(()=>fs.rm(dir,{recursive:true,force:true}))
 let now=0
 const runner=workflow({now:()=>now,platform:'win32',folder:dir,openPath:async()=>''})
 const run=signal=>runner.run(runner.offer(workRequest(task)).token,signal,()=>{})
 const ac=new AbortController()
 const a=await run(ac.signal),b=await run(ac.signal)
 assert.notEqual(a.name,b.name)
 ac.abort();await assert.rejects(run(ac.signal))
 const c=runner.offer(workRequest(task));now=300000
 await assert.rejects(runner.run(c.token,new AbortController().signal,()=>{}),/过期/)
 assert.equal((await fs.readdir(dir)).length,2)
})
test('Search OCR excludes header, advertisements and unrelated labels',()=>{
 assert.equal(chooseTitle([{text:'篮球广告',y:.5,x:.5},{text:'篮球集锦',y:.21,x:.32},{text:'篮球十大经典绝杀',y:.55,x:.2}],'篮球','篮球集锦').text,'篮球十大经典绝杀')
})
