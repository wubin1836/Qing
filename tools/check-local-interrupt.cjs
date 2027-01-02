'use strict'
// Replay 16 kHz mono s16le against the shipped renderer. Only the audio
// device, DOM and network transport are simulated. No microphone or key.
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm')
const assert=require('node:assert/strict')
const root=process.argv[2]?path.resolve(process.argv[2]):path.resolve(__dirname,'../app')
const fixture=Int16Array.from({length:512*8},(_,i)=>Math.round([1900,3300,2400,3600,2200,3400,1900,2100][Math.floor(i/512)]*Math.sin(2*Math.PI*i*194/16000)))
async function test(samples,expectCut,checkWait=false){
 let stopped=0,started=0,now=0,port,low,cut,trackEnded=0
 const track={stop(){trackEnded++}},stream={getTracks:()=>[track],getAudioTracks:()=>[track]}
 const tag=()=>({setAttribute(){},before(){},classList:{toggle(){}},textContent:''})
 const dom={liveMute:tag(),sightLine:tag()}
 dom.liveMute.before=btn=>{dom.cut=btn}
 class Device{
  constructor(){this.sampleRate=16000;this.currentTime=0;this.state='running';this.audioWorklet={addModule:async()=>{}}}
  createGain(){return {connect(){},gain:{setTargetAtTime(value){if(value<1)low??=now}}}}
  createBuffer(_,n){return {duration:n/24000,getChannelData:()=>new Float32Array(n)}}
  createBufferSource(){return {connect(){},start(){started++},stop(){cut??=now;stopped++},disconnect(){}}}
  createMediaStreamSource(){return {connect(){},disconnect(){}}}
  async resume(){}
  async close(){}
 }
 const timers=new Map()
 const ctx={atob,setTimeout(fn,ms){timers.set(ms,fn);return ms},clearTimeout(ms){timers.delete(ms)},window:{light:{on(){}}},document:{createElement:tag},$:n=>dom[n],navigator:{mediaDevices:{getUserMedia:async()=>stream}},
  performance:{now:()=>now},AudioContext:Device,call:async()=>true,requestAnimationFrame:()=>1,cancelAnimationFrame(){},
  AudioWorkletNode:class{constructor(){this.port=port={close(){}}}connect(){}disconnect(){}}}
 vm.createContext(ctx)
 for(const name of ['voice-frame.js','duplex.js'])vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),ctx)
 const r={id:1,audioOnly:true,ready:true}
 await ctx.startDuplexVoice(r,()=>true,()=>{},assert.fail)
 const audio=()=>r.receiveDuplex({kind:'audio',pcm:'AAAAAA=='})
 if(checkWait){
  const emit=kind=>r.receiveDuplex({kind})
  emit('listening');emit('thinking')
  assert.equal(dom.cut.hidden,false)
  timers.get(2500)();assert.match(r.voiceState,/等待语音/)
  emit('reply');timers.get(8000)();assert.match(r.voiceState,/回复较慢/)
  dom.cut.onclick();assert.equal(timers.size,0)
  emit('reply');audio();assert.equal(started,0)
  emit('listening');emit('thinking');r.cutDriveVoice(true)
  assert.equal(timers.size,0);emit('reply');audio();assert.equal(started,0)
  emit('listening');emit('thinking');emit('reply');audio()
  assert.equal(started,1);assert.equal(timers.size,0)
  r.cutDriveVoice(true);audio();assert.equal(stopped,1);assert.equal(started,1)
  emit('listening');emit('thinking');emit('done');assert.equal(timers.size,0)
  emit('listening');emit('thinking');r.stopVoice();assert.equal(timers.size,0)
  return
 }
 r.receiveDuplex({kind:'reply'})
 for(let i=0;i<50;i++)audio()
 for(let i=0;i+512<=samples.length;i+=512){
  now=(i+512)/16
  port.onmessage({data:samples.slice(i,i+512)})
  await Promise.resolve()
  if(cut)break
 }
 if(expectCut){
  assert.equal(stopped,50)
  audio();assert.equal(started,50,'Late audio must stay silent after local interruption')
  r.receiveDuplex({kind:'listening'});r.receiveDuplex({kind:'thinking'});r.receiveDuplex({kind:'reply'})
  audio();assert.equal(started,51,'A fresh turn must be audible')
 }else assert.equal(stopped,0)
 const timings={low,cut}
 r.stopVoice();r.stopVoice();assert.equal(trackEnded,1)
 return timings
}
;(async()=>{
 await test(fixture,true,true)
 console.log('Waiting, pre-audio interruption, manual stop, late reply and timer cleanup OK')
 const timings=await test(fixture,true)
 assert.deepEqual(timings,{low:64,cut:160})
 await test(fixture.slice(0,1024),false)
 await test(new Int16Array(8192).fill(4000),false)
 console.log('Playback queue, short burst, DC, late packets, next turn and teardown OK')
 for(const file of process.argv.slice(3)){
  const b=fs.readFileSync(file),samples=new Int16Array(b.buffer,b.byteOffset,b.length/2)
  console.log(path.basename(file),await test(samples,true))
 }
})().catch(e=>{console.error(e);process.exitCode=1})
