'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {command,segmenter,createDrive}=require('../app/live-drive.cjs')
const {bridge}=require('../app/sight.cjs')
const delay=ms=>new Promise(r=>setTimeout(r,ms))
const target={pid:4,id:'45',app:'Chrome',name:'Dashboard',w:1000,h:750}
const pcm=new Int16Array(1024)
const loud=Int16Array.from(pcm,()=>4300)
const jpeg='/9j/AA=='
const rows=[{text:'数据',x:.36,y:.31},{text:'筛选',x:.5,y:.31},{text:'搜索框',x:.71,y:.31}]
const io=()=>({warm(){},cancel(){},async transcribe(){return '向下滚动'}})
function harness(t,custom={}){
 const c=new AbortController(),events=[],actions=[]
 let pixels=0,now=0
 const image=()=>'/9j/'+Buffer.from(String(pixels)).toString('base64')
 const d=createDrive({target,signal:c.signal,watch:async()=>target,verify(){},now:()=>now,speech:io(),
  native:async(kind,args)=>{
   if(kind==='ocr')return rows
   if(kind==='apply'){actions.push(args);pixels++;return true}
   throw Error('unexpected call '+kind)
  },emit:e=>{
   events.push(e)
   if(e.state==='frame')queueMicrotask(()=>d.control({action:'frame',frame:{nonce:e.nonce,base64:image(),width:1000,height:750}}))
  },...custom})
 t.after(()=>c.abort())
 const submit=text=>d.control({action:'submit',text})
 d.push({pcm,jpeg})
 return {d,c,events,actions,submit,advance:v=>{now+=v},change:()=>pixels++}
}
test('only unambiguous commands, never questions, negatives or sensitive operations',()=>{
 for(const s of ['向下滚动吗？','别点击详情','请不要向上滚动','帮我发送','点击付款','点击删除','如何点击数据','帮我向下滚动七次','如果向下滚动','帮我在密码框输入123'])assert.equal(command(s),null,s)
 assert.deepEqual(command('听一下，改成向上滚动。').steps,[{scroll:'up'}])
 assert.equal(command('点击数据，然后点击筛选。').steps.length,2)
 assert.equal(command('向下滚动3次。').steps.length,3)
 assert.equal(command('帮我在搜索框输入蓝色兔子。').steps[0].type,'蓝色兔子')
 assert.equal(command('停一下').stop,true)
})
test('64ms onset, variable packet boundaries and bounded clips',()=>{
 let starts=0,ends=0,long=0
 const v=segmenter(()=>starts++,s=>{assert(s instanceof Float32Array);ends++},()=>long++)
 v.feed(loud.slice(0,845));assert.equal(starts,0)
 v.feed(loud.slice(845));assert.equal(starts,1)
 for(let i=0;i<7;i++)v.feed(pcm)
 assert.equal(ends,1)
 for(let i=0;i<180;i++)v.feed(loud)
 assert.equal(long,1);assert.equal(ends,1)
})
test('same underlying video survives codec noise, target changes never do',()=>{
 const {samePixels}=require('../app/live-drive.cjs')
 const a={width:480,height:360,bytes:Buffer.alloc(480*360*4,34)}
 const b={...a,bytes:Buffer.alloc(a.bytes.length,31)}
 const p={x:.5,y:.5}
 assert(samePixels(a,b,p))
 b.bytes.fill(255,4*480*180+4*240,4*480*180+4*250)
 assert(!samePixels(a,b,p))
 assert(!samePixels(a,{...b,width:479},p))
})
test('serial navigation uses current frames and verifies each action',async t=>{
 const h=harness(t)
 h.submit('点击数据，然后点击筛选')
 await delay(720)
 assert.deepEqual(h.actions.map(a=>a.x),[.36,.5])
 assert.equal(h.events.at(-1).state,'done')
})
test('speech onset before second step interrupts immediately even without server VAD',async t=>{
 const h=harness(t)
 h.submit('向下滚动三次')
 await delay(30)
 assert.equal(h.actions.length,1)
 h.d.push({pcm:loud})
 assert.equal(h.events.at(-1).interrupted,true)
 await delay(360)
 assert.equal(h.actions.length,1)
})
test('explicit control window required and id scoped',async()=>{
 const b=bridge({agent:{},createDrive(){throw Error('unreachable')},openDuplex:async()=>({})})
 await assert.rejects(b.arm({mode:'ask',duplex:true,mic:true,audioOnly:true,drive:true}))
 assert.equal(b.driveCommand({action:'submit',id:'bad',text:'点击详情'}),false)
})
test('approval has one use, covers exact user text and never sends enter',async t=>{
 const h=harness(t)
 h.submit('帮我在搜索框输入蓝色兔子')
 await delay(15)
 assert.equal(h.actions.length,0)
 const token=h.events.at(-1).token
 assert(token)
 assert.equal(h.d.control({action:'approve',token:'forged'}),false)
 assert(h.d.control({action:'approve',token}))
 assert(!h.d.control({action:'approve',token}))
 await delay(25)
 assert.equal(h.actions[0].text,'蓝色兔子')
})
test('model proposals always require confirmation and become invalid on a new utterance',async t=>{
 const h=harness(t,{plan:async()=>({action:'click',label:'面板',x:.5,y:.3})})
 h.submit('帮我切换到汇总页')
 await delay(15)
 const {token}=h.events.at(-1)
 assert(token)
 h.d.push({pcm:loud})
 assert(!h.d.control({action:'approve',token}))
 assert.equal(h.actions.length,0)
})
test('a changed frame, expired review or stopped job cannot authorize an input',async t=>{
 for(const scenario of ['change','timeout','stop','mute','end']){
  const h=harness(t)
  h.submit('帮我再搜索框输入蓝色兔子。')
  await delay(16)
  const token=h.events.at(-1).token
  assert(token)
  if(scenario==='change')h.change()
  if(scenario==='timeout')h.advance(16000)
  if(scenario==='end')h.c.abort()
  if(scenario==='mute'||scenario==='stop')h.d.control({action:scenario==='mute'?'mute':'pause'})
  const ok=h.d.control({action:'approve',token})
  assert.equal(ok,scenario==='change')
  await delay(15)
  assert.equal(h.actions.length,0,scenario)
 }
})
test('an obsolete raster nonce cannot be used for the next command',async t=>{
 const received=[],h=harness(t,{emit:e=>received.push(e)})
 h.submit('向下滚动')
 await delay(10)
 const old=received.at(-1)
 assert(old.nonce)
 h.submit('向上滚动')
 await delay(10)
 const frame={width:1000,height:750,base64:jpeg,nonce:old.nonce}
 assert(!h.d.control({action:'frame',frame}))
 frame.nonce=received.at(-1).nonce
 assert(!h.d.control({action:'frame',frame:{...frame,width:123}}))
 await delay(10)
 assert.equal(h.actions.length,0)
})
test('late ASR and visual replies cannot resurrect an aborted job',async t=>{
 let resolve
 const result=new Promise(done=>{resolve=done})
 const h=harness(t,{speech:{...io(),transcribe:()=>result},plan:()=>result})
 h.d.push({pcm:loud})
 for(let i=0;i<8;i++)h.d.push({pcm})
 h.d.control({action:'pause'})
 resolve('点击数据')
 await delay(20)
 assert.equal(h.actions.length,0)
 let later
 const cloud=harness(t,{plan:async()=>new Promise(d=>{later=d})})
 cloud.submit('帮我切换到详情')
 await delay(20)
 cloud.d.control({action:'mute'})
 later({action:'click',label:'详情',x:.4,y:.4})
 await delay(25)
 assert(!cloud.events.some(e=>e.token))
 assert.equal(cloud.actions.length,0)
})
test('no change after a click never triggers a blind retry',async t=>{
 let count=0
 const h=harness(t,{native:async kind=>{if(kind==='ocr')return rows;if(kind==='apply')count++}})
 h.submit('点击数据，然后点击筛选')
 await delay(1050)
 assert.equal(count,1)
 assert.equal(h.events.at(-1).state,'stopped')
})
test('a Qwen label is scoped to a locally heard intent, grounded via OCR and still reviewed',async t=>{
 const h=harness(t,{speech:{...io(),transcribe:async()=>'帮我打开这个项目的详细信息'},native:async kind=>kind==='ocr'?[{text:'详情',x:.24,y:.22}]:true})
 assert.equal(h.d.bindTurn(),undefined)
 h.d.push({pcm:loud})
 const select=h.d.bindTurn()
 assert.equal(h.d.bindTurn(),undefined)
 const result=select('详情')
 for(let i=0;i<8;i++)h.d.push({pcm})
 await delay(25)
 const proposal=h.events.at(-1)
 assert.equal(proposal.state,'review')
 assert.match(proposal.label,/千问建议.*详情/)
 h.d.control({action:'pause'})
 assert.equal(await result,'cancelled')
 assert(!h.d.control({action:'approve',token:proposal.token}))
})
test('a question cannot start a job on a model suggestion',async t=>{
 const h=harness(t,{speech:{...io(),transcribe:async()=>'详情在哪里？'}})
 h.d.push({pcm:loud})
 const result=h.d.bindTurn()('数据')
 for(let i=0;i<8;i++)h.d.push({pcm})
 assert.equal(await result,'cancelled')
 assert.equal(h.actions.length,0)
 assert(!h.events.some(e=>e.state==='review'))
})
test('manual pointer movement cancels while the model is thinking',async t=>{
 let x=0,release
 const h=harness(t,{target:{...target,x:15,y:40},cursor:()=>({x,y:42}),plan:()=>new Promise(r=>{release=r})})
 h.submit('帮我找到详情')
 await delay(20)
 x=160
 await delay(130)
 release({action:'click',label:'详情',x:.25,y:.4})
 assert.match(h.events.at(-1).label,/鼠标/)
 assert.equal(h.actions.length,0)
})

test('unpunctuated speech questions cannot trigger the planner, even after an action verb',async t=>{
 let plans=0
 const h=harness(t,{plan:async()=>{plans++}})
 for(const s of ['点一下数据在哪里','点击数据是什么意思','点击数据好不好','点数据还是点筛选','帮我打开哪个窗口','点击数据，然后点击筛选会怎样','点击数据是什么效果']){
  assert.equal(command(s),null,s)
  h.submit(s)
 }
 assert.equal(command('在搜索框输入数据在哪里').steps[0].type,'数据在哪里')
 for(const s of ['先停一下','请停止操作','停一停','先别继续'])assert.ok(command(s)?.stop,s)
 await delay(100)
 assert.equal(plans,0)
 assert.equal(h.actions.length,0)
})

test('pointer handoff between the last frame and dispatch prevents the first native action',async t=>{
 let samples=0
 const h=harness(t,{target:{...target,x:0,y:0},cursor:()=>({x:++samples===1?2:95,y:21})})
 h.submit('向下滚动')
 await delay(100)
 assert.ok(samples>=2)
 assert.equal(h.actions.length,0)
 assert.ok(h.events.some(e=>e.state==='stopped'&&JSON.stringify(e).includes('移动鼠标')))
})
