'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os')
const {parse,samples}=require('../app/routes.js')
const {session}=require('../app/session.cjs')
const {reportOf,dashboard}=require('../app/insights.cjs')
const {conductor,revise}=require('../app/conductor.cjs')
const {documentBytes}=require('../app/office.cjs')
const {settled,harmless}=require('../app/live.cjs')
const q=i=>parse(samples[i][4])
test('Nine editable recipes and a custom output order',()=>{
 for(let i=0;i<9;i++)assert.ok(q(i)?.dest.length>=2)
 assert.deepEqual(parse('帮我计算 12 × 9，把结果放到 WPS 表格里，然后生成 Chrome 看板').dest,['sheet','board'])
 for(const cmd of ['现在不要计算 3×4 → WPS 文档','打开终端 → WPS 文档','计算 1+2 → 邮件','计算 1+2 → 微信草稿 → 发送','打开 Chrome → 打开新链接','计算 1+2 → WPS 文档 → WPS 文档'])assert.equal(parse(cmd),null)
})
test('Read-only modes do not open, change or contact any app',async()=>{
 const a=session({native:()=>assert.fail(),ask:()=>assert.fail()})
 for(const mode of ['ask','guide'])for(const task of ['打开计算器','用 Chrome 在 B 站搜索篮球','新建文档，写入「测试」',samples[1][4]]){
   assert.equal((await a.send({task,mode})).action,'switch')
 }
})
test('Scenario math, named channels and escaped text',()=>{
 const first=reportOf(q(0)),roi=reportOf(q(3))
 assert.match(first.summary,/96 单.*11660/);assert.equal(first.rows.find(r=>r[0]===260)[4],11660)
 assert.deepEqual(roi.rows[0],['小红书',1800,9900,5.5])
 assert.equal(reportOf(q(4)).rows[0][3],100)
 assert.throws(()=>reportOf({...q(0),value:'售价 2，成本 2，投流 1，销量 10'}))
 const r=reportOf(q(1),'=1+1｜周三｜<script>evil()</script>')
 assert.ok(!dashboard(r,'stem').includes('<script>'))
 const b=documentBytes({kind:'sheet',report:r})
 assert.ok(!b.includes(Buffer.from('<f>'))&&b.includes(Buffer.from('=1+1')))
})
test('Changes cannot execute arbitrary actions or duplicate completed files',()=>{
 assert.deepEqual(revise('改成飞书草稿。',['sheet']),['lark'])
 assert.deepEqual(revise('跳过看板',['board','text']),['text'])
 assert.throws(()=>revise('发微信给所有人',[]))
 assert.throws(()=>revise('删除原表',[]))
})
async function make(t,more={}){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'ld40-check-'))
 t.after(()=>fs.rm(dir,{recursive:true,force:true}))
 const c=conductor({folder:dir,platform:'win32',native:async()=>[],delay:async()=>{},openGenerated:async()=>true,...more})
 return {dir,c,signal:new AbortController().signal}
}
test('Checkpoints preserve output and invalidate old plans',async t=>{
 let c,opens=0
 const x=await make(t,{openGenerated:async()=>{opens++;c.pause();return true}});c=x.c
 const start=c.offer(q(0),{})
 const midway=await c.run(start.token,x.signal)
 assert.equal(midway.paused,true);assert.equal(midway.index,2)
 assert.throws(()=>c.change(midway.token,'加一份 WPS 表格'))
 const changed=c.change(midway.token,'改成飞书草稿')
 await assert.rejects(c.run(midway.token,x.signal))
 const done=await c.run(changed.token,x.signal)
 assert.equal(opens,1);assert.ok(done.done&&done.items.at(-1).draft.includes('11660'))
 assert.equal((await fs.readdir(x.dir)).length,1)
 await assert.rejects(c.run(changed.token,x.signal))
})
test('Open failure only retries verification, never the write. Reopen checks bytes',async t=>{
 const {c,dir,signal}=await make(t,{openGenerated:async()=>{throw Error('app missing')}})
 const a=c.offer({...q(0),dest:['sheet','lark']},{})
 const result=await c.run(a.token,signal)
 assert.ok(result.done&&!result.items[1].visible&&result.items[2].draft)
 assert.equal(result.retries,1);assert.equal((await fs.readdir(dir)).length,1)
 const id=result.items[1].id
 await fs.appendFile(c.pathFor(id),'changed');await assert.rejects(c.open(id,signal))
})
test('Abort during an open stops every subsequent application',async t=>{
 const ac=new AbortController(),{c,dir}=await make(t,{openGenerated:async()=>{ac.abort();return true}})
 const p=c.offer(q(1),{})
 await assert.rejects(c.run(p.token,ac.signal),/停止/)
 assert.equal((await fs.readdir(dir)).length,1)
})
test('No public search in offline mode and no OCR without selected preview',async t=>{
 const {c}=await make(t)
 assert.throws(()=>c.offer(q(2),{offline:true}),/仅本机/)
 assert.throws(()=>c.offer(q(5),{}),/窗口/)
})
test('Auto-advance rejects ambiguous, sensitive, model-authored and text entry actions',()=>{
 const p={action:'click',local:true,label:'筛选',x:.2,y:.4},r={text:'筛选',x:.2,y:.4}
 assert.ok(harmless(p,[r],true))
 for(const filter of [{action:'type'},{local:false},{label:'发送'},{label:'支付'},{label:'登录'}])assert.ok(!harmless({...p,...filter},[r],true))
 assert.ok(!harmless(p,[r,r],true));assert.ok(!harmless(p,[r],false))
})
test('Transient stale capture heals, identity change stops capture',async()=>{
 const f={pid:9,id:'4',app:'Mock',name:'Test',w:600,h:300,base64:'BB'}
 let calls=0
 const config={prior:f,sample:async()=>{if(!calls++)throw Error('暂时无响应');return f},delay:async()=>{},signal:new AbortController().signal}
 assert.equal(await settled(config),f);assert.equal(calls,3)
 await assert.rejects(settled({...config,sample:async()=>({...f,pid:10})}))
})
test('MCP assisted steps stop at blank text before even unlocking or proposing another action',async()=>{
 for(const cloud of [false,true]){
  let count=0,unlocks=0,requests=0
  const f={pid:9,id:'4',app:'Mock',name:'Demo',w:600,h:300,width:600,height:300}
  const a=session({
   getConfig:full=>{if(full)unlocks++;return {provider:'mcp',key:'fixture'}},
   native:async cmd=>{
    if(cmd==='apply')count++
    return ({list:[f],activate:f,ocr:count?[]:[{text:'测试',x:.5,y:.3}],check:{access:true},capture:{...f,base64:'a'+count}})[cmd]
   },foreground(){},restore(){},bitmap:()=>Buffer.alloc(96*96*4),
   ask:async()=>{requests++;return {action:'scroll',direction:'down',x:.5,y:.5,reason:'滚动查看'}}
  })
  await a.list();const {frameId}=await a.choose('4')
  const p=await a.send({mode:'act',task:cloud?'查看页尾的脚注':'向下滚动，然后向下滚动',frameId})
  const r=await a.apply(p.id,false,true)
  assert.equal(count,1)
  assert.equal(requests,Number(cloud))
  assert.equal(unlocks,Number(cloud))
  assert.match(r.why,/暂未识别到文字/)
  assert.equal(r.next.ocr,'')
  assert.equal(r.proposal,undefined)
 }
})
test('Live window controller sees actual changed frames and avoids duplicate scroll at end',async()=>{
 function make(moving){
  let count=0
  const f={pid:9,id:'4',app:'Mock',name:'Test',w:600,h:300,width:600,height:300}
  const a=session({getConfig:()=>({provider:'api'}),native:async cmd=>{
   if(cmd==='apply')count++
   return ({list:[f],activate:f,check:{access:true},capture:{...f,base64:'a'+(moving?count:0)}})[cmd]
  },foreground(){},restore(){},bitmap:()=>Buffer.alloc(96*96*4)})
  return {a,calls:()=>count}
 }
 for(const moving of [true,false]){
   const {a,calls}=make(moving)
   await a.list();await a.choose('4');assert.equal(await a.observe(),null)
   const p=await a.send({mode:'act',task:'向下滚动，然后向下滚动',offline:true})
   assert.equal(p.chain,2)
   const r=await a.apply(p.id,false,true)
   assert.equal(calls(),moving?2:1);assert.equal(r.count,calls())
 }
})
test('Cloud planning can only suggest, never add data, recipients or destinations',async()=>{
 const {checked,compose}=require('../app/compose.cjs')
 const line=samples[0][4]
 assert.equal(checked(line,JSON.stringify({line})).summary,reportOf(q(0)).summary)
 for(const input of [line.replace('6800','680'),line.replace('微信','飞书'),line+' 并发给别人'])assert.throws(()=>checked(input,JSON.stringify({line})))
 await assert.rejects(compose('转账',{key:'synthetic'},()=>assert.fail(),new AbortController().signal))
})
test('Browser OCR omits tab chrome, addresses and secrets',()=>{
 const {excerpt}=require('../app/live.cjs')
 const rows=['标题栏','https://example.org','请明天交付','本机密码','/local/private','客户 13900000000'].map((text,i)=>({x:.2,y:i?.25+i/10:.06,text}))
 assert.equal(excerpt(rows,{app:'Google Chrome'}),'请明天交付\n客户 [号码]')
})

test('A missing screen permission allows local export without a pointless reopen',async t=>{
 let opens=0,probes=0
 const {c,dir,signal}=await make(t,{platform:'darwin',native:async cmd=>{
   assert.equal(cmd,'check');probes++;return {screen:false}
 },openGenerated:async()=>{opens++;return false}})
 const a=c.offer(q(0),{})
 const r=await c.run(a.token,signal)
 assert.ok(r.done)
 assert.equal(probes,1);assert.equal(opens,2);assert.equal(r.retries,0)
 assert.equal((await fs.readdir(dir)).length,2)
 assert.equal(r.items.filter(x=>x.needsScreen&&!x.visible&&x.verified).length,2)
 assert.match(r.items[1].note,/未确认窗口/)
})
test('Draft labels match the target row, even when below the threshold or exactly on it',()=>{
 const {draftFor}=require('../app/drafts.cjs')
 for(const [n,match] of [[260,/比保本线多 164 单/],[96,/刚好达到保本单量/],[10,/还差 86 单/]]){
   const r=reportOf(q(0),q(0).value.replace('260',String(n)))
   const message=draftFor('live',r,'wechat')
   assert.ok(message.includes('成交额 ¥'+n*129))
   assert.ok(message.includes('商品成本 ¥'+n*58))
   assert.ok(message.includes('投流 ¥6800'))
   assert.match(message,match)
   assert.ok(message.includes('未扣平台费')&&!message.includes('0 · 0'))
 }
})
test('Task drafts show omitted rows. Ad and promotion drafts explain the metrics',()=>{
 const {draftFor}=require('../app/drafts.cjs')
 const t=reportOf(q(1),Array(10).fill('小林｜周四｜确认').join('；'))
 assert.match(draftFor('tasks',t,'lark'),/另有 2 项/)
 assert.match(draftFor('ad',reportOf(q(3)),'lark'),/小红书投放 ¥1800，成交 ¥9900，ROAS 5.5/)
 assert.match(draftFor('sale',reportOf(q(4)),'wechat'),/单件毛利/)
})
