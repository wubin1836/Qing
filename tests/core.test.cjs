const test=require('node:test'),assert=require('node:assert/strict')
const {parsePlan,run,probe,PUBLIC_ID,MODEL}=require('../app/core.cjs')
const {intent,localPlan}=require('../app/local.cjs')
const {session,difference}=require('../app/session.cjs')
const screen={width:600,height:230,url:'data:image/jpeg;base64,ABC'}
const proposed={action:'click',reason:'定位到筛选按钮',label:'筛选',x:145,y:148}
const plan=(a,mode='act')=>parsePlan(JSON.stringify({...proposed,...a}),mode,screen)
const key='example-dummy'
test('Guide cannot click',()=>assert.equal(plan({},'guide').action,'point'))
test('Cannot submit sensitive actions',()=>{for(const label of ['发送','确认付款','提交申请','删除','安装','授权','发布','确定','send','confirm'])assert.equal(plan({label}).action,'manual')})
test('Deny command, unexpected action, bad coordinates and malformed JSON',()=>{
 for(const a of [{action:'bash'},{action:'hotkey'},{x:600},{y:-1},{x:0.3},{x:'42'}])assert.throws(()=>plan(a))
 for(const v of ['','{','[]','null','["click"]','{"action":"click"}'])assert.throws(()=>parsePlan(v,'act',screen))
})
test('Unicode allowed, control and formula payloads rejected',()=>{
 assert.equal(plan({action:'type',text:'简体中文 👋'}).text,'简体中文 👋')
 for(const text of ['=1+2','a\n','\t确认','+CMD','x'.repeat(401)])assert.throws(()=>plan({action:'type',text}))
})
test('Local Chinese routing requires one unambiguous target',()=>{
 const rows=[{text:'筛选',x:.4,y:.2}]
 let c=intent('请帮我找到「筛选」按钮。','act')
 assert.equal(localPlan(c,rows,screen,'act').action,'point')
 c=intent('点击筛选','act')
 assert.equal(localPlan(c,rows,screen,'act').action,'click')
 assert.equal(localPlan(c,rows.concat(rows),screen,'act').action,'answer')
 assert.equal(localPlan(c,[],screen,'act'),null)
 assert.equal(intent('给我解释一下筛选','guide'),null)
 assert.equal(localPlan(intent('向下滚动一下','act'),[],screen,'act').direction,'down')
 assert.equal(localPlan(intent('点击发送','act'),[{text:'发送',x:.6,y:.5}],screen,'act').action,'manual')
})
test('MCP follows Hive price snapshot and sends extracted text only',async()=>{
 let sent=[]
 const f=async(url,o)=>{
   sent.push([url,o.body])
   assert.equal(o.headers.Authorization,'Bearer '+key)
   assert.equal(o.redirect,'error')
   return Response.json(o.body?{content:JSON.stringify({action:'point',target:1,label:'筛选'})}:{model:{publicModelId:PUBLIC_ID,pricingSnapshot:[{routingMode:'COST_FIRST',price:3}]}})
 }
 assert.deepEqual(await probe('mcp',key,PUBLIC_ID,f),[PUBLIC_ID])
 const r=await run({provider:'mcp',key,model:PUBLIC_ID,task:'请定位筛选入口',mode:'guide',screen,ocr:[{id:1,text:'筛选',x:.4,y:.3}]},f)
 assert.equal(r.x,.4);assert.ok(sent[2][0].includes('/api/mcp/chat/text?'))
 assert.ok(!sent[2][1].includes('base64'));assert.equal(JSON.parse(sent[2][1]).pricingSnapshot.price,3)
})
test('No exposed server secrets or silent retries on error',async()=>{
 let count=0
 await assert.rejects(()=>probe('api',key,MODEL,async()=>{count++;return Response.json({error:key},{status:401})}),e=>!e.message.includes(key))
 assert.equal(count,1)
})
test('API mode sends only the chosen screenshot to Hive',async()=>{
 let r=await run({provider:'api',key,model:MODEL,task:'查找菜单',mode:'guide',screen},async(url,o)=>{
   assert.equal(url,'https://ai-hive.cn/api/openapi/native/v1/chat/completions')
   const body=JSON.parse(o.body)
   assert.equal(body.messages.at(-1).content[1].image_url.url,screen.url)
   return Response.json({choices:[{message:{content:JSON.stringify(proposed)}}]})
 })
 assert.equal(r.action,'point')
})
test('Visual drift blocks changed target',()=>{
 const a=Buffer.alloc(96*96*4),b=Buffer.from(a)
 assert.equal(difference(a,b,{x:.5,y:.5}),false)
 b.fill(255,96*48*4,96*50*4);assert.equal(difference(a,b,{x:.5,y:.5}),true)
})
function mock(ask=async()=>plan({})){
 const row={id:'9',pid:77,name:'编辑器',app:'测试',x:1,y:2,w:600,h:230}
 let calls=[],t=0
 const native=async(cmd,r)=>{
  calls.push(cmd)
  if(cmd==='list')return [row,{...row,app:'Terminal',id:'10'}]
  if(cmd==='capture')return {...row,width:600,height:230,base64:'ABC'}
  if(cmd==='activate')return row
  if(cmd==='check')return {access:true}
  if(cmd==='ocr')return [{id:0,text:'筛选',x:.4,y:.5}]
  return {ok:true}
 }
 const a=session({native,bitmap:()=>Buffer.alloc(96*96*4),getConfig:()=>({provider:'api',key}),ask,now:()=>t,foreground(){},restore(){},highlight:async()=>{calls.push('pointer')}})
 return {a,calls,advance:n=>t+=n,init:async()=>{let ws=await a.list();assert.equal(ws.length,1);await a.choose('9')}}
}
test('Pending tokens are single use, scoped and expire',async()=>{
 const {a,init,advance,calls}=mock();await init()
 const p=await a.send({mode:'act',task:'点击筛选'})
 assert.equal(p.local,true);assert.equal(calls.includes('apply'),false)
 await assert.rejects(()=>a.apply('made-up'))
 const applied=await a.apply(p.id)
 assert.equal(applied.count,1)
 await assert.rejects(()=>a.apply(p.id))
 const q=await a.send({mode:'act',task:'点击筛选'});advance(61000)
 await assert.rejects(()=>a.apply(q.id));assert.equal(calls.filter(v=>v==='apply').length,1)
})
test('Cancelling before provider reply invalidates every later action',async()=>{
 let answer
 const {a,init,calls}=mock(()=>new Promise(resolve=>answer=resolve));await init()
 const p=a.send({mode:'act',task:'整理表格'})
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(typeof answer,"function")
 a.abort();answer(plan({}))
 await assert.rejects(()=>p)
 assert.equal(calls.includes('apply'),false)
})
test('Escape during foreground switch cancels before any injection',async()=>{
 const {a,init,calls}=mock();await init()
 const plan=await a.send({task:'整理表格',mode:'act'})
 let p=a.apply(plan.id)
 setTimeout(()=>a.abort(),30)
 await assert.rejects(()=>p)
 assert.equal(calls.includes('apply'),false)
})
test('Previewing a suggested action only draws a marker',async()=>{
 const {a,init,calls}=mock();await init()
 const p=await a.send({mode:'act',task:'点击筛选'})
 await a.apply(p.id,true)
 assert.ok(calls.includes('pointer'));assert.ok(!calls.includes('apply'))
 a.abort(true);await assert.rejects(()=>a.apply(p.id))
})
