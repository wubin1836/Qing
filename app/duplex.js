'use strict'
function renderDuplexPrefs(){
 const box=$('duplexPrefs')
 const api=profile.realtime
 box.innerHTML=`<div class="between"><h3>实时对话</h3><small>${api?'使用当前 AI-HIVE 账号':'需连接 AI-HIVE API'}</small></div>
 <p class="muted" style="margin:8px 0">千问 3.8 Omni Flash Realtime · ${api?'按当前账号的模型权限和蜂蜜余额使用。':'请在上方绑定自己的 API 密钥。MCP 连接不支持实时语音。'}</p>
 ${api?'<div class="row"><button class="secondary" id="checkVoice">测试实时连接</button><small id="duplexStatus" role="status">仅验证已绑定的账号，不打开麦克风或窗口。</small></div>':''}`
 if(!api)return
 const button=$('checkVoice'),status=$('duplexStatus')
 button.onclick=async()=>{
  if($('secret')?.value.trim()||settingsProvider!=='api'){
   status.textContent='请先绑定要使用的 API 账号。';return
  }
  button.disabled=true;status.textContent='正在验证实时模型…'
  try{
   await call('checkRealtime')
   status.textContent='连接正常，可以在工作台开始实时对话。'
  }catch(e){status.textContent=e.message}
  finally{button.disabled=false}
 }
}
function duplexSettings(){
 if(modal.open)modal.close()
 document.querySelector('[data-do="settings"]')?.click()
 if(settingsProvider!=='api'){settingsProvider='api';settings()}
 requestAnimationFrame(()=>$('secret')?.focus())
}
function showDuplex(){
 if(phase||plan||liveRoute||activeSight||recording)return notify('请先结束当前任务。')
 freezeObserve()
 if(!profile.realtime){
  dialog('实时对话','<p>可以直接说话、随时打断，也可以一起看一个窗口。请先绑定自己的 AI-HIVE API 密钥，模型权限和蜂蜜用量归你的账号。</p><button class="primary" id="duplexLink">连接 AI-HIVE</button>')
  $('duplexLink').onclick=duplexSettings;return
 }
 dialog('实时对话',`<section id="sightBox" class="duplexBox">
  <div class="liveScene"><span id="sightClock"></span>
   <div id="duplexWave" aria-hidden="true">${[10,20,30,18,40,26,14].map(h=>'<i style="height:'+h+'px"></i>').join('')}</div>
   <b id="liveLabel">想聊点什么？</b><span id="liveTip">轻点回答时，你可以直接插话</span>
  </div>
  <div id="sightLine" role="status"></div>
  <p id="sightPrivacy">语音发往 AI-HIVE，使用你账号的蜂蜜。仅语音时不读取屏幕或输入框。每次最长 3 分钟，只回答，不操作。</p>
  <div class="sightActions"><span>Esc 随时停止</span>
   <button class="secondary" id="liveShare">${icon('scan')} 一起看窗口</button>
   <button class="primary" id="liveVoice">${icon('mic')} 开始语音</button>
   <button class="secondary" id="liveMute" hidden>静音</button>
   <button class="primary" id="liveEnd" hidden>结束对话</button>
  </div></section>`)
 $('liveShare').onclick=()=>windows('duplex')
 $('liveEnd').onclick=()=>stopSight('实时对话已结束。')
 $('liveVoice').onclick=async()=>{
  if(activeSight)return
  $('liveVoice').hidden=$('liveShare').hidden=true
  $('liveEnd').hidden=false
  const r=activeSight={ticket:crypto.randomUUID(),duplex:true,audioOnly:true,frames:[],text:'',ready:true,started:performance.now()}
  const current=()=>activeSight===r&&modal.open&&!!$('liveEnd')
  const fail=msg=>{if(activeSight===r)stopSight(msg)}
  const update=()=>{if(current())$('liveLabel').textContent=r.voiceState||'正在连接 AI-HIVE…'}
  update()
  r.timer=setInterval(()=>{
   if(!current())return fail('')
   const remaining=180-Math.floor((performance.now()-r.started)/1000)
   if(remaining<=0)return fail('本次对话已结束。')
   $('sightClock').textContent=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')
  },250)
  try{
   const id=await call('armSight',{ticket:r.ticket,mode:'ask',duplex:true,mic:true,audioOnly:true})
   if(!current()){call('endSight',id).catch(()=>{});return}
   r.id=id
   await startDuplexVoice(r,current,update,fail)
  }catch(e){fail(e.name==='NotAllowedError'?'请在系统设置中允许轻点使用麦克风。':e.message)}
 }
}

// Playback is explicitly scheduled, so an interruption can cancel even sound
// that arrived earlier than the speakers could play it.
function duplexPlayer(ctx,onDrain){
 const nodes=new Set()
 let next=0
 function flush(){
  for(const n of nodes){n.onended=null;n.stop();n.disconnect()}
  nodes.clear();next=0
 }
 function play(encoded){
  const raw=atob(encoded)
  if(!raw.length||raw.length%2||next-ctx.currentTime>45)throw Error('声音缓冲异常，已停止实时对话。')
  const buf=ctx.createBuffer(1,raw.length/2,24000)
  const samples=buf.getChannelData(0)
  for(let i=0;i<samples.length;i++){
   const v=raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8)
   samples[i]=(v<<16>>16)/32768
  }
  const n=ctx.createBufferSource()
  n.buffer=buf;n.connect(ctx.destination)
  n.onended=()=>{n.disconnect();nodes.delete(n);if(!nodes.size)onDrain()}
  nodes.add(n)
  next=Math.max(ctx.currentTime+.015,next)
  n.start(next);next+=buf.duration
 }
 return {play,flush,get playing(){return nodes.size>0}}
}
function duplexPicture(){
 const canvas=$('sightCanvas')
 for(const quality of [.72,.48,.28]){
  const jpeg=canvas.toDataURL('image/jpeg',quality).split(',')[1]
  if(jpeg?.length<=256*1024)return jpeg
 }
 throw Error('窗口画面过大，请缩小窗口。')
}

async function startDuplexVoice(r,current,update,fail){
 if(!await call('mic'))throw Error('请在系统设置中允许轻点使用麦克风。')
 if(!current())return
 const stream=await navigator.mediaDevices.getUserMedia({video:false,audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
 let input,output,source,node,player,streaming=false,speaking=false,answering=false,muted=false,caption='',last=-Infinity,inflight=0
 const track=stream.getAudioTracks()[0],line=$('sightLine'),mute=$('liveMute')
 const release=r.stopVoice=()=>{
  streaming=false;r.receiveDuplex=null
  stream.getTracks().forEach(t=>t.stop())
  player?.flush()
  if(node){node.port.onmessage=null;node.port.close();node.disconnect()}
  source?.disconnect()
  for(const ctx of [input,output])ctx?.close().catch(()=>{})
 }
 if(!current())return release()
 if(!track)throw Error('未找到麦克风。')
 track.onended=()=>fail('麦克风已断开，实时对话已停止。')
 const state=value=>{
  if(!current())return
  r.voiceState=muted?'已静音':value
  $('duplexWave')?.classList.toggle('active',!muted&&(speaking||player?.playing))
  update()
 }
 const write=value=>{
  line.textContent=value
  line.scrollTop=line.scrollHeight
 }
 r.pauseDuplex=()=>{speaking=false;player?.flush()}
 state('正在连接 AI-HIVE…')
 input=new AudioContext({sampleRate:16000,latencyHint:'interactive'})
 output=new AudioContext({latencyHint:'interactive'})
 player=duplexPlayer(output,()=>{if(!answering)state('正在听')})
 await Promise.all([input.audioWorklet.addModule('./duplex-mic.js'),input.resume(),output.resume(),call('startDuplex',{id:r.id,task:r.text})])
 if(!current())return
 if(input.sampleRate!==16000||input.state!=='running'||output.state!=='running')throw Error('音频设备未就绪，请检查麦克风和扬声器。')
 source=input.createMediaStreamSource(stream)
 node=new AudioWorkletNode(input,'qing-duplex-mic',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]})
 r.receiveDuplex=e=>{
  if(!current()||!streaming||r.paused)return
  try{
   switch(e.kind){
    case 'listening':
     speaking=true;answering=false;player.flush();caption=''
     state('正在听');write('听到了，请继续…');break
    case 'thinking':speaking=false;state('正在想');break
    case 'interrupted':player.flush();answering=false;state('正在听');break
    case 'reply':caption='';answering=true;state('正在回答');break
    case 'audio':player.play(e.pcm);state('正在回答 · 可打断');break
    case 'text':caption=(caption+e.text).slice(-12000);write(caption);break
    case 'transcript':caption=e.text;write(caption);break
    case 'done':answering=false;if(!player.playing)state('正在听');break
   }
  }catch{fail('音频播放异常，实时对话已停止。')}
 }
 if(mute){
  mute.hidden=false
  mute.onclick=()=>{
   muted=!muted;track.enabled=!muted
   mute.textContent=muted?'打开麦克风':'静音'
   state(player.playing?'正在回答':'正在听')
  }
 }
 node.port.onmessage=({data})=>{
  if(!streaming||!current()||!r.ready||r.paused)return
  if(!r.audioOnly&&(r.track.muted||r.track.readyState!=='live'||performance.now()-r.started-r.lastGood>1500))return
  if(inflight>=10)return fail('连接积压，已停止共享。')
  try{
   const now=performance.now()
   let jpeg
   if(speaking&&!muted&&!r.audioOnly&&now-last>=1060){jpeg=duplexPicture();last=now}
   // Muting also suppresses audio blocks already queued in Chromium.
   if(muted)data.fill(0)
   inflight++
   call('sendDuplex',{id:r.id,pcm:data,jpeg}).catch(e=>fail(e.message)).finally(()=>inflight--)
  }catch(e){fail(e.message)}
 }
 source.connect(node);node.connect(input.destination)
 streaming=true;state('正在听')
 write(r.audioOnly?'已连接，可以直接说话。':'已连接，可以指着窗口提问。')
}
window.light.on((name,e)=>{
 if(name==='duplex'&&activeSight?.duplex&&activeSight.id===e.id)activeSight.receiveDuplex?.(e)
})
