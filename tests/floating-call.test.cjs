'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const {onsetFrame}=require('../app/voice-frame.js')
const quiet=new Int16Array(1024),talk=quiet.map(()=>2400)
test('Speech onset is held locally until server VAD confirms it, at most once per second',()=>{
 let i=0
 const slot=onsetFrame(()=>++i)
 for(let t=0;t<12000;t+=64)assert.equal(slot.sample(t,quiet,false),undefined)
 assert.equal(i,0)
 assert.equal(slot.sample(12000,talk,false),undefined)
 assert.equal(slot.sample(12500,talk,false),undefined)
 assert.equal(slot.sample(12700,talk,true),1)
 assert.equal(slot.sample(13700,talk,true),undefined)
 assert.equal(slot.sample(13760,talk,true),2)
})
test('Mute, pause and expiry discard the locally held frame',()=>{
 for(const clear of [false,true]){
  let i=0
  const slot=onsetFrame(()=>++i)
  slot.sample(10,talk,false)
  if(clear)slot.clear()
  assert.equal(slot.sample(clear?100:1410,talk,true),2)
 }
})
function render(){
 const tasks=new Map()
 let id=0
 const ctx={window:{light:{on(){}}},requestAnimationFrame(cb){tasks.set(++id,cb);return id},cancelAnimationFrame(id){tasks.delete(id)}}
 vm.runInNewContext(fs.readFileSync(require.resolve('../app/duplex.js'),'utf8'),ctx)
 const tick=()=>{for(const cb of [...tasks.values()])cb();tasks.clear()}
 return {ctx,tick,tasks}
}
test('A burst of 1000 partial captions triggers one paint, with no stale writes after stop',()=>{
 const {ctx,tick,tasks}=render()
 const line={textContent:''}
 const out=ctx.liveCaptions(line,()=>true)
 for(let i=0;i<1000;i++)out.write(String(i))
 assert.equal(tasks.size,1);tick();assert.equal(line.textContent,'999')
 out.write('stale');out.cancel();tick()
 assert.equal(line.textContent,'999')
})
test('Interruption and final captions preempt pending text and never cross session boundaries',()=>{
 const {ctx,tick}=render()
 let active=true
 const line={textContent:''},out=ctx.liveCaptions(line,()=>active)
 out.write('old')
 out.write('listening',true);tick();assert.equal(line.textContent,'listening')
 out.write('answer');active=false;tick();assert.equal(line.textContent,'listening')
})
test('Voice and shared-window sessions keep the same stream when toggled and Escape remains a stop',()=>{
 const js=fs.readFileSync(require.resolve('../app/main.cjs'),'utf8')
 const states=[],ctx={mini:false,inSetup:false,duplexId:'a',sightId:'a',compact:flag=>{ctx.mini=flag;states.push(flag)},show(){},globalShortcut:{isRegistered(){throw Error('stop path')}}}
 vm.runInNewContext(js.slice(js.indexOf('function toggleQuick'),js.indexOf('function setHotkey')),ctx)
 for(let i=0;i<100;i++)ctx.toggleQuick()
 assert.equal(states.length,100);assert.equal(ctx.mini,false)
 assert.match(js,/register\('Escape',\(\)=>\{endSight\(id\)/)
})
test('Scheduled playback clears immediately even when packets arrive faster than actual audio',()=>{
 const {ctx}=render()
 let stopped=0,disconnected=0
 ctx.atob=atob
 const player=ctx.duplexPlayer({currentTime:0,createBuffer(_,n){return {duration:n/24000,getChannelData:()=>new Float32Array(n)}},createBufferSource(){return {connect(){},start(){},stop(){stopped++},disconnect(){disconnected++}}}},()=>assert.fail())
 for(let i=0;i<200;i++)player.play('AAAAAA==')
 assert.ok(player.playing)
 player.flush();player.flush()
 assert.equal(player.playing,false);assert.equal(stopped,200);assert.equal(disconnected,200)
})
test('Short noise does not drop audio. Local speech lowers playback, silence and mute restore it',()=>{
 const states=[],duck=require('../app/voice-frame.js').localDucking(v=>states.push(v))
 duck.feed(talk);duck.feed(quiet);duck.feed(talk)
 assert.deepEqual(states,[])
 duck.feed(talk);duck.feed(talk)
 for(let i=0;i<10;i++)duck.feed(quiet)
 assert.deepEqual(states,[true,false])
 duck.feed(talk);duck.feed(talk);duck.reset()
 assert.deepEqual(states,[true,false,true,false])
})
test('Resize burst keeps PCM in order, preserves picture boundaries, and never exceeds two IPC calls',async()=>{
 const {audioOutbox}=require('../app/voice-frame.js')
 const sent=[],done=[]
 const box=audioOutbox(q=>new Promise(resolve=>{done.push(resolve);sent.push(q)}),assert.fail)
 for(let i=0;i<17;i++)box.push(new Int16Array(1024).fill(i),i===4?'one':i===6?'two':undefined)
 assert.equal(sent.length,2)
 while(done.length){assert.ok(done.length<=2);done.shift()();await Promise.resolve()}
 assert.ok(sent.length<10)
 assert.ok(sent.every(q=>q.pcm.length<=3200))
 assert.deepEqual(sent.flatMap(q=>Array.from(q.pcm.filter((v,i)=>i%1024===0))),Array.from({length:17},(_,i)=>i))
 assert.deepEqual(sent.filter(q=>q.jpeg).map(q=>[q.pcm[0],q.jpeg]),[[4,'one'],[6,'two']])
})
test('Queue discards unsent media on mute, teardown, transport failure and sustained backlog',async()=>{
 const {audioOutbox}=require('../app/voice-frame.js')
 for(const action of ['clear','stop','timeout','overflow','reject']){
  const errors=[],pending=[]
  let time=0,sent=0
  const box=audioOutbox(()=>new Promise((resolve,reject)=>{sent++;pending.push({resolve,reject})}),msg=>errors.push(msg),()=>time)
  for(let i=0;i<(action==='overflow'?25:6);i++)box.push(talk)
  if(action==='timeout')time=1500
  if(action==='reject')pending[0].reject(Error('offline'))
  if(box[action])box[action]()
  for(const p of pending)p.resolve()
  await Promise.resolve()
  assert.equal(sent,2);assert.equal(errors.length,['stop','clear'].includes(action)?0:1)
 }
})
