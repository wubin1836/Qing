const test=require('node:test'),assert=require('node:assert/strict')
const {launcher,launchIntent}=require('../app/apps.cjs')
const {session}=require('../app/session.cjs')
const {run}=require('../app/core.cjs')
const {gateway}=require('../app/hive.cjs')
const {intent,localPlan}=require('../app/local.cjs')
const make=()=>{
 const calls=[],row={id:'24',pid:987,app:'Calculator',name:'Example',w:500,h:300,width:500,height:300}
 const native=async(cmd,v)=>{
   calls.push(cmd)
   if(cmd==='catalog')return [{bundle:'com.apple.calculator'},{bundle:'org.forbidden'}]
   if(cmd==='launch'){assert.deepEqual(v,{bundle:'com.apple.calculator'});return {pid:987}}
   if(cmd==='check')return {screen:true,access:true}
   if(cmd==='list')return [{...row,pid:403,id:'67'},row]
   if(cmd==='capture'){assert.equal(v.pid,987);return {...row,base64:'AA'}}
   if(cmd==='ocr')return [{text:'8',x:.4,y:.25},{text:'9',x:.65,y:.25}]
 }
 const a=session({native,platform:'darwin',getConfig:()=>({provider:'api',key:'example'}),ask:()=>{throw Error('unexpected cloud')}})
 return {a,calls}
}
test('Only a local installed entry can launch. No OS commands or links',async()=>{
 assert.deepEqual(launchIntent('请帮我打开计算器，点击 8'),{id:'calculator',task:'点击 8'})
 assert.equal(launchIntent('打开 Chrome;untrusted'),null)
 assert.equal(launchIntent('启动 https://example.org'),null)
 const {a,calls}=make();await assert.rejects(a.openApp({id:'path'}));assert.ok(!calls.includes('launch'))
})
test('Open a real entry by name without requesting screen or cloud access',async()=>{
 const {a,calls}=make();assert.equal((await a.send({task:'打开计算器',mode:'act'})).action,'launched')
 assert.deepEqual(calls,['catalog','launch'])
})
test('Compound task chooses only the matching PID, prepares but never clicks',async()=>{
 const {a,calls}=make();const r=await a.send({task:'打开计算器，点击 8',mode:'act',offline:true})
 assert.equal(r.suggested.action,'click');assert.equal(r.attached.name,'Example')
 assert.ok(!calls.includes('apply'))
 assert.equal((await a.send({task:'找到 9',mode:'guide'})).action,'point')
 assert.equal(calls.filter(x=>x==='ocr').length,1)
 await a.refresh();await a.send({task:'找到 9',mode:'guide'})
 assert.equal(calls.filter(x=>x==='ocr').length,2)
 await assert.rejects(a.send({task:'描述界面',mode:'ask',offline:true}),/AI-HIVE/)
})
test('Windows startup uses the discovered AppsFolder identity',async()=>{
 let sent
 const a=launcher(async(cmd,v)=>{if(cmd==='catalog')return [{name:'Calculator',appId:'Microsoft.WindowsCalculator_8wekyb3d8bbwe!App'}];sent=v;return {pid:0}},'win32')
 assert.ok((await a.launch('calculator')).match({app:'Calculator',name:'a'}))
 assert.deepEqual(sent,{appId:'Microsoft.WindowsCalculator_8wekyb3d8bbwe!App'})
})
test('Manual preview marks reject out-of-bounds, newline, formula and expire on reset',async()=>{
 const {a}=make();await a.list();await a.choose('24')
 for(const params of [{x:1},{x:-1},{action:'type',text:'=1'},{action:'type',text:'X\nY'}])assert.throws(()=>a.mark({x:.3,y:.4,action:'click',...params}))
 const p=a.mark({x:.3,y:.4,action:'click'});a.abort(true);await assert.rejects(a.apply(p.id))
})
test('multiple annotations are pointers only',()=>{
 const p=localPlan(intent('圈出筛选和排序','guide'),[{text:'筛选',x:.3,y:.5},{text:'排序',x:.8,y:.5}],{width:400,height:200},'guide')
 assert.deepEqual(p.marks.map(v=>v.action),['point','point'])
})
const stream=raw=>{const b=Buffer.from(raw);return new Response(new ReadableStream({start(c){for(const n of b)c.enqueue(Uint8Array.of(n));c.close()}}),{headers:{'Content-Type':'text/event-stream; charset=utf-8'}})}
const q={mode:'ask',key:'example',provider:'api',model:'gpt-6.3-astra',task:'synthetic',onDelta(){}}
const frame=s=>'data: '+JSON.stringify({choices:[{delta:{content:s}}]})+'\r\n\r\n'
test('UTF-8 split across byte boundaries streams without duplication',async()=>{
 let output=''
 const r=await run({...q,onDelta:s=>output+=s},async(u,o)=>{assert.ok(JSON.parse(o.body).stream);return stream(frame('早')+frame('上好')+'data: [DONE]\r\n\r\n')})
 assert.equal(output,'早上好');assert.equal(output,r.reason)
})
test('incomplete streams cannot become final answers',async()=>{
 await assert.rejects(run(q,async()=>stream(frame('partial'))),/中断/)
})
test('HTTP 200 containing an SSE or JSON throttle creates a real cooldown without a second POST',async()=>{
 for(const isStream of [true,false]){
  let hits=0
  const error={error:{message:'请求过于频繁',retryAfterMs:28000}}
  const g=gateway({now:()=>10000,net:async(u,o)=>{if(o.method==='GET')return Response.json({wallet:{balanceMicros:1}});hits++;return isStream?stream('data: '+JSON.stringify(error)+'\n\n'):Response.json(error)}})
  await assert.rejects(run(q,g.transport),/限流/);assert.equal(g.status().until,38000)
  await assert.rejects(run(q,g.transport),/限流/);assert.equal(hits,1)
 }
})
