const test=require('node:test'),assert=require('node:assert/strict')
const {gateway,retryDelay}=require('../app/hive.cjs')
const {run,MODEL}=require('../app/core.cjs')
const input={provider:'api',key:'test-key',mode:'ask',task:'今天',model:MODEL}
const good=()=>Response.json({choices:[{message:{content:'你好'}}]})
function setup(queue){
  let n=10000,gets=0,posts=0
  const g=gateway({now:()=>n,wait:async()=>{},net:async(url,opts)=>{
    if(opts.method==='GET')gets++;else posts++
    const item=queue.shift()
    if(!item)throw Error('unexpected')
    if(item==='ok')return Response.json({wallet:{balanceMicros:900000}})
    if(typeof item==='function')return await item()
    return item
  }})
  return {g,counts:()=>[gets,posts],advance:ms=>n+=ms,send:()=>run(input,g.transport)}
}
test('negative balance stops all inference; explicit recheck recovers',async()=>{
 const s=setup([Response.json({wallet:{balanceMicros:'-26148'}}),'ok',good])
 await assert.rejects(s.send,/余额不足/);await assert.rejects(s.send,/余额不足/)
 assert.deepEqual(s.counts(),[1,0])
 s.advance(5000);await s.g.wallet(input.key,true);assert.equal((await s.send()).reason,'你好')
})
test('an insufficient balance business error beats generic 400',async()=>{
 const s=setup(['ok',Response.json({error:{code:'INSUFFICIENT_BALANCE'}},{status:400})])
 await assert.rejects(s.send,/余额不足/);assert.equal(s.g.status().kind,'balance')
})
test('429 honors Retry-After and suppresses both rapid and late clicks',async()=>{
 const s=setup(['ok',new Response('no',{status:429,headers:{'Retry-After':'25'}}),good])
 await assert.rejects(s.send,/限流/)
 s.advance(24000);await assert.rejects(s.send,/限流/)
 assert.deepEqual(s.counts(),[1,1]);s.advance(1000)
 assert.equal((await s.send()).reason,'你好');assert.deepEqual(s.counts(),[1,2])
})
test('AI-HIVE credit_balance_exhausted takes precedence over HTTP 429, no auto replay',async()=>{
 for(const envelope of [{error:{code:'credit_balance_exhausted'}},{code:'credit_balance_exhausted'}]){
  const s=setup(['ok',Response.json(envelope,{status:429})])
  await assert.rejects(s.send,/余额不足/)
  assert.equal(s.g.status().kind,'balance')
  await assert.rejects(s.send,/余额不足/)
  assert.deepEqual(s.counts(),[1,1])
 }
})
test('HTTP date and body delay are interpreted',()=>{
 assert.equal(retryDelay(new Headers({'Retry-After':new Date(50000).toUTCString()}),{},10000),40000)
 assert.equal(retryDelay(null,{retryAfterMs:15000},10000),15000)
})
test('never auto-replay billed 502 and hide response bodies',async()=>{
 const s=setup(['ok',new Response('untrusted raw',{status:502})])
 await assert.rejects(s.send,e=>e.message.includes('502')&&!e.message.includes('raw'))
 s.advance(2000);await assert.rejects(s.send,/502/)
 assert.deepEqual(s.counts(),[1,1])
})
test('read-only probe may retry once on gateway errors',async()=>{
 const s=setup([new Response('',{status:502}),'ok',good])
 await s.send();assert.deepEqual(s.counts(),[2,1])
})
test('overlapping user commands and double-wallet probes are coalesced or blocked',async()=>{
 let complete
 const s=setup([()=>new Promise(r=>complete=r),good])
 const first=s.send(),probe=s.g.wallet(input.key)
 await assert.rejects(s.send,/重复提交/)
 complete(Response.json({wallet:{balanceMicros:1}}));await Promise.all([first,probe])
 assert.deepEqual(s.counts(),[1,1])
})
test('local text extraction does not send any request',async()=>{
 const row={id:'4',pid:23,app:'Sample',name:'Sheet',w:800,h:480}
 const s=require('../app/session.cjs').session({
  native:async cmd=>cmd==='list'?[row]:cmd==='ocr'?[{text:'报价清单'}]:{...row,base64:'AA',width:800,height:480},
  getConfig:()=>({provider:'api',key:''}),ask:()=>{throw Error('not offline')}
 })
 await s.list();await s.choose('4')
 const r=await s.send({mode:'ask',task:'提取窗口文字'})
 assert.equal(r.local,true);assert.equal(r.reason,'报价清单')
})
