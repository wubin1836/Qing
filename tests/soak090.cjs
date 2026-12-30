'use strict'
// Deterministic synthetic traffic only. No sockets or real users.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const assert=require('node:assert/strict')
const {run,MODEL}=require('../app/core.cjs')
const {gateway}=require('../app/hive.cjs')
const {session}=require('../app/session.cjs')
const {health}=require('../app/health.cjs')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'qing-soak-'))
let tick=Date.now(),posts=0,attempt=0,currentError=0,reads=0
const metrics=health(dir,()=>tick)
const cloud=gateway({now:()=>tick,net:async(url,opts)=>{
  if(opts.method==='GET'){reads++;return Response.json({wallet:{balanceMicros:'10000000'}})}
  posts++
  assert.equal(url,'https://ai-hive.cn/api/openapi/native/v1/chat/completions')
  const body=JSON.parse(opts.body)
  assert.equal(body.model,MODEL)
  assert.ok(body.messages.length<=8)
  assert.ok(body.messages.at(-1).content.includes('data-'+attempt+'!'))
  for(const msg of body.messages.slice(0,-1))assert.ok(!msg.content.includes('data-'))
  if(currentError)return Response.json({error:{message:'fixture'}},{status:currentError,headers:{'retry-after':'1'}})
  return Response.json({choices:[{message:{content:'answer-'+attempt}}]})
}})
const agent=session({native:()=>assert.fail('unexpected computer action'),getConfig:()=>({provider:'api',key:'synthetic-only',model:MODEL}),ask:q=>run(q,cloud.transport)})
;(async()=>{
 const start=Date.now()
 const report={environment:'local injected HTTP responses and synthetic time, real session and journal, no external requests',success:0,simulated429:0,simulated502:0,blockedDuringCooldown:0,recoveredOnNextRequest:0,unexpected:0}
 let recovery=false
 for(attempt=1;attempt<=3200;attempt++){
    tick+=3500
    currentError=attempt%100===50?429:attempt%100===75?502:0
    const q={task:'请概括这份样例',mode:'ask',materials:[{kind:'file',name:'qa.txt',text:'data-'+attempt+'!',images:[]}]}
    const call=()=>agent.send(q)
    if(currentError){
      const prev=posts
      await assert.rejects(metrics.measure('send',call),e=>e.status===currentError)
      report['simulated'+currentError]++
      await assert.rejects(call)
      assert.equal(posts,prev+1)
      report.blockedDuringCooldown++
      tick+=360000
      recovery=true
    }else{
      const r=await metrics.measure('send',call)
      assert.equal(r.reason,'answer-'+attempt)
      report.success++
      if(recovery)report.recoveredOnNextRequest++
      recovery=false
    }
 }
 const stored=health(dir,()=>tick).status()
 assert.equal(stored.total,3200)
 assert.equal(stored.ok,3136)
 assert.equal(stored.failed,64)
 assert.equal(posts,3200)
 assert.equal(report.recoveredOnNextRequest,64)
 assert.ok(!JSON.stringify(fs.readdirSync(dir).map(p=>fs.readFileSync(path.join(dir,p),'utf8'))).includes('data-'))
 Object.assign(report,{posts,reads,ms:Date.now()-start})
 console.log(JSON.stringify(report,null,2))
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(dir,{recursive:true,force:true}))
