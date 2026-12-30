'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const {localEar}=require('../app/ear.js')
const {conductor}=require('../app/conductor.cjs')
const {parse}=require('../app/routes.js')
const task=parse('直播保本：售价 129，成本 58，投流 6800，销量 260 → 微信草稿 → 飞书草稿')
function sound(){
 const ear=localEar(),events=[]
 const play=(power,count)=>{
   const a=new Float32Array(ear.block).fill(power)
   for(let i=0;i<count;i++){
     const event=ear.push(a)
     if(event.onset||event.pcm)events.push(event)
   }
   a.fill(0)
 }
 return {ear,events,play}
}
test('Short taps and a quiet noise floor do not pause the plan',()=>{
 const {play,events}=sound()
 play(.003,80);play(.08,1);play(.001,24);play(.3,2);play(0,50)
 assert.equal(events.length,0)
})
test('Soft speech interrupts once, keeps lead-in, and tolerates a short gap',()=>{
 const {play,events}=sound()
 play(.001,1000);play(.012,3)
 assert.deepEqual(events,[{onset:true}])
 play(0,17);play(.019,12)
 assert.equal(events.length,1)
 play(0,19)
 assert.equal(events.length,2)
 const pcm=events[1].pcm
 assert.ok(pcm[0]>0&&pcm[0]<.002)
 assert.ok(pcm.some(x=>x>.018)&&pcm.length<=16000*2.1)
 play(.6,10);play(0,25);assert.equal(events.length,2)
})
test('Speech capture is bounded and cancelled samples cannot be transcribed',()=>{
 const {play,events}=sound()
 play(.09,500)
 assert.equal(events.length,2)
 assert.ok(events[1].pcm.length<=16000*10+512)
 const other=sound()
 other.play(.08,8);other.ear.clear();other.play(0,25)
 assert.equal(other.events.length,1)
})
async function timing(listening,sourceMs){
 const times=[]
 let clock=0
 const flow=conductor({now:()=>clock,delay:async n=>{times.push(n);clock+=n},
   progress:({route})=>{if(!route.index)clock+=sourceMs}})
 const plan=flow.offer(task,{})
 const result=await flow.run(plan.token,new AbortController().signal,null,false,listening)
 assert.ok(result.done)
 return times
}
test('Extra speech time is opt-in, counts work already done and applies once',async()=>{
 assert.deepEqual(await timing(false,10),[230,230])
 assert.deepEqual(await timing('true',10),[230,230])
 assert.deepEqual(await timing(true,10),[1040,230])
 assert.deepEqual(await timing(true,600),[450,230])
 assert.deepEqual(await timing(true,3000),[230,230])
})
test('Pausing wakes an unfinished transition without waiting for the timer', {timeout:1000},async()=>{
 const ready=Promise.withResolvers()
 const flow=conductor({delay:ms=>{ready.resolve(ms);return new Promise(()=>{})}})
 const plan=flow.offer(task,{})
 const run=flow.run(plan.token,new AbortController().signal,null,false,true)
 assert.ok(await ready.promise>230)
 assert.equal(flow.pause('previous'),false)
 assert.equal(flow.pause(plan.token),true)
 const paused=await run
 assert.equal(paused.index,1)
 assert.equal(paused.paused,true)
 assert.equal(paused.items.length,1)
 const corrected=flow.change(plan.token,'改成飞书草稿')
 const done=await flow.run(corrected.token,new AbortController().signal)
 assert.equal(done.items.at(-1).kind,'lark')
 assert.equal(done.done,true)
})
test('Esc wakes pending speech grace period without creating a draft',{timeout:1000},async()=>{
 const ready=Promise.withResolvers(),ac=new AbortController()
 const flow=conductor({delay:ms=>{ready.resolve(ms);return new Promise(()=>{})},saved:()=>assert.fail('late draft')})
 const plan=flow.offer(task,{})
 const run=flow.run(plan.token,ac.signal,null,false,true)
 await ready.promise
 ac.abort()
 await assert.rejects(run,/已停止/)
 assert.equal(flow.pause(),false)
})
