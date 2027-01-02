'use strict'
// Scope progress and cancellation to the dialog that started the probe.
let probe
function cancelProbe(){
 if(!probe)return
 const {id}=probe
 probe=null
 call('cancelCheck',id).catch(()=>{})
}
async function probeRealtime(status){
 if(probe)return
 const id=crypto.randomUUID()
 probe={id,status}
 status.textContent='正在连接 AI-HIVE 实时模型…'
 try{
  const res=await call('checkRealtime',id)
  if(probe?.id===id)status.textContent=(res?.retried?'重试后已连接':'实时连接成功')+' · '+((res?.elapsed||0)/1000).toFixed(1)+' 秒 · 未发送声音或画面。'
 }catch(e){if(probe?.id===id)status.textContent=e.message}
 finally{if(probe?.id===id)probe=null}
}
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
   await probeRealtime(status)
  }catch(e){status.textContent=e.message}
  finally{button.disabled=false}
 }
}
async function duplexSettings(){
 if(isCompact)await call('compact',false)
 if(modal.open)modal.close()
 document.querySelector('[data-do="settings"]')?.click()
 if(settingsProvider!=='api'){settingsProvider='api';settings()}
 requestAnimationFrame(()=>$('secret')?.focus())
}
// A compact call is a layout change, never a second capture or socket.
function syncLiveDock(){
 const b=$('liveDock')
 if(!b)return
 b.textContent=isCompact?'展开工作台':'悬浮通话'
 b.title=isCompact?'展开并继续对话':'缩到悬浮窗，保持当前通话'
}
function installLiveDock(){
 const bar=modal.querySelector('.bar')
 bar.insertAdjacentHTML('afterbegin','<img class="liveAvatar" src="brand.webp" alt="">')
 bar.querySelector('button').setAttribute('aria-label','关闭实时对话')
 bar.querySelector('h3').insertAdjacentHTML('afterend','<button id="liveDock" data-do="compact"></button>')
 syncLiveDock()
}
function showDuplex(){
 if(phase||plan||liveRoute||activeSight||recording)return notify('请先结束当前任务。')
 freezeObserve()
 if(!profile.realtime){
  dialog('实时对话','<p>可以直接说话、随时打断，也可以一起看一个窗口。请先绑定自己的 AI-HIVE API 密钥，模型权限和蜂蜜用量归你的账号。</p><button class="primary" id="duplexLink">连接 AI-HIVE</button> <button class="link" data-do="readiness">开始前检查</button>')
  installLiveDock();$('duplexLink').onclick=duplexSettings;return
 }
 dialog('实时对话',`<section id="sightBox" class="duplexBox">
  <div class="liveScene"><span id="sightClock"></span>
   <div id="duplexWave" aria-hidden="true">${[10,20,30,18,40,26,14].map(h=>'<i style="height:'+h+'px"></i>').join('')}</div>
   <b id="liveLabel">想聊点什么？</b><span id="liveTip">直接开口打断，或点「边聊边做」控制窗口</span>
  </div>
  <div id="sightLine" role="status"></div>
  <p id="sightPrivacy">语音发往 AI-HIVE，使用你账号的蜂蜜。仅语音时不读取屏幕或输入框。每次最长 3 分钟，只回答，不操作。</p>
  <div class="sightActions"><span>Esc 随时停止</span>
   <button class="secondary" id="liveShare">${icon('scan')} 一起看窗口</button>
   <button class="secondary" id="liveOperate">边聊边做</button>
   <button class="primary" id="liveVoice">${icon('mic')} 开始语音</button>
   <button class="secondary" id="liveMute" hidden>静音</button>
   <button class="primary" id="liveEnd" hidden>结束对话</button>
  </div></section>`)
 installLiveDock()
 $('liveOperate').onclick=()=>windows('duplex',true)
 $('liveShare').onclick=()=>windows('duplex')
 $('liveEnd').onclick=()=>stopSight('实时对话已结束。')
 $('liveVoice').onclick=async()=>{
  if(activeSight)return
  $('liveOperate').hidden=$('liveVoice').hidden=$('liveShare').hidden=true
  $('liveEnd').hidden=false
  $('sightBox').classList.add('onCall')
  $('liveTip').textContent='仅语音 · 可以随时插话'
  const r=activeSight={ticket:crypto.randomUUID(),duplex:true,audioOnly:true,frames:[],text:'',ready:true,started:performance.now()}
  const current=()=>activeSight===r&&modal.open&&!!$('liveEnd')
  const fail=msg=>{if(activeSight===r)stopSight(msg)}
  const update=()=>{if(current())$('liveLabel').textContent=r.voiceState||'正在连接 AI-HIVE…'}
  update()
  r.timer=setInterval(()=>{
   if(!current())return fail('')
   const remaining=180-Math.floor((performance.now()-r.started)/1000)
   if(remaining<=0)return fail('本次对话已结束。')
   const time=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')
   if($('sightClock').textContent!==time)$('sightClock').textContent=time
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
function duplexPlayer(ctx,onDrain,destination=ctx.destination){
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
  n.buffer=buf;n.connect(destination)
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

// Coalesce transcript bursts. Audio, stop and barge-in bypass the display queue.
function liveCaptions(line,current){
 let frame=0,pending=''
 function paint(){
  frame=0
  if(!current()||line.textContent===pending)return
  line.textContent=pending
  line.scrollTop=line.scrollHeight
 }
 function cancel(){if(frame)cancelAnimationFrame(frame);frame=0}
 return {
  write(value,now=false){
   pending=value
   if(now){cancel();paint()}
   else if(!frame)frame=requestAnimationFrame(paint)
  },cancel
 }
}
async function startDuplexVoice(r,current,update,fail){
 if(!await call('mic'))throw Error('请在系统设置中允许轻点使用麦克风。')
 if(!current())return
 const stream=await navigator.mediaDevices.getUserMedia({video:false,audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
 let input,output,source,node,player,streaming=false,speaking=false,answering=false,muted=false,caption='',discard=false
 const track=stream.getAudioTracks()[0],line=$('sightLine'),mute=$('liveMute')
 const {write,cancel}=liveCaptions(line,current)
 const outbox=audioOutbox(chunk=>call('sendDuplex',{id:r.id,...chunk}),fail)
 const shot=r.audioOnly?null:onsetFrame(duplexPicture)
 let localImageAt=-Infinity
 const cut=document.createElement('button')
 cut.type='button';cut.className='secondary';cut.id='liveCut'
 cut.textContent='打断';cut.title='停止等待或播报，继续听你说话';cut.hidden=true
 mute.before(cut)
 // Measure until the first audible packet, including response.created
 // and transcript-only events. Never poll the gateway or replay a turn.
 let pendingAudio=false,waitTimers=[]
 function stopWaiting(){
  pendingAudio=false
  for(const timer of waitTimers)clearTimeout(timer)
  waitTimers=[]
 }
 function waiting(){
  if(pendingAudio)return
  pendingAudio=true
  for(const [ms,text] of [[2500,'等待语音 · 可打断'],[8000,'回复较慢 · 可打断']]){
   waitTimers.push(setTimeout(()=>{
    if(pendingAudio&&current()&&!released&&answering&&!discard&&!player.playing)state(text)
   },ms))
  }
 }
 function stopReply(message){
  if(!current()||!player||discard)return
  stopWaiting();discard=true;answering=speaking=false;player.flush();duck?.reset()
  state('正在听');if(message)write(message,true)
 }
 cut.onclick=()=>stopReply(player?.playing?'已停止播报，可以继续说。':'已停止等待，可以继续说。')
 let released=false,duck
 const release=r.stopVoice=()=>{
  if(released)return
  released=true;stopWaiting();cancel();shot?.clear();outbox.stop()
  streaming=false;r.receiveDuplex=null
  stream.getTracks().forEach(t=>t.stop())
  player?.flush();duck?.reset()
  if(node){node.port.onmessage=null;node.port.close();node.disconnect()}
  source?.disconnect()
  for(const ctx of [input,output])ctx?.close().catch(()=>{})
 }
 if(!current())return release()
 if(!track)throw Error('未找到麦克风。')
 track.onended=()=>fail('麦克风已断开，实时对话已停止。')
 const state=value=>{
  if(!current())return
  if(!player?.playing||muted)duck?.reset()
  const hideCut=!player?.playing&&!answering
  if(cut.hidden!==hideCut)cut.hidden=hideCut
  const label=muted?'麦克风已静音':value
  const active=!muted&&!!(speaking||player?.playing)
  if(label===r.voiceState&&active===r.waveActive)return
  r.voiceState=label;r.waveActive=active
  $('duplexWave')?.classList.toggle('active',active)
  update()
 }
 r.driveHint=event=>{
  if(!current())return
  if(event.state==='review')write('请核对下方操作。可以确认、改口或停止。',true)
  if(event.state==='planning')write('正在用最新画面定位目标…',true)
  if(event.state==='done')write('画面已更新，可以继续下达指令。',true)
  if(event.state==='stopped')write('操作已暂停，通话仍在继续。',true)
 }
 r.cutDriveVoice=(manual=false)=>{
  if(!manual&&!player?.playing&&!answering)return
  stopReply(manual?'已停止操作和当前回复，可以继续说。':'')
 }
 r.pauseDuplex=()=>{stopWaiting();r.driveControl?.('pause');speaking=answering=false;discard=true;outbox.clear();shot?.clear();player?.flush();duck?.reset();cut.hidden=true;state('正在听')}
 r.retrying=()=>{stopWaiting();state('正在重新连接…');write('连接暂时中断，正在重试一次。',true)}
 state('正在连接 AI-HIVE…')
 input=new AudioContext({sampleRate:16000,latencyHint:'interactive'})
 output=new AudioContext({latencyHint:'interactive'})
 const volume=output.createGain()
 volume.connect(output.destination)
 duck=localDucking(low=>{
  volume.gain.setTargetAtTime(low ? .08:1,output.currentTime,low ? .008:.05)
 },()=>{
  if(!muted&&!r.paused&&!speaking&&player.playing)stopReply('已停声，继续说…')
 })
 player=duplexPlayer(output,()=>state(answering?'正在回答':'正在听'),volume)
 await Promise.all([input.audioWorklet.addModule('./duplex-mic.js'),input.resume(),output.resume(),call('startDuplex',{id:r.id,task:r.text})])
 if(!current())return
 if(input.sampleRate!==16000||input.state!=='running'||output.state!=='running')throw Error('音频设备未就绪，请检查麦克风和扬声器。')
 source=input.createMediaStreamSource(stream)
 node=new AudioWorkletNode(input,'qing-duplex-mic',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]})
 r.receiveDuplex=e=>{
  if(!current()||!streaming||r.paused)return
  try{
   if(discard&&e.kind!=='listening')return
   switch(e.kind){
    case 'listening':
     stopWaiting();discard=false;speaking=true;answering=false;player.flush();caption=''
     state('正在听');write('听到了，请继续…',true);break
    case 'thinking':speaking=false;answering=true;shot?.clear();waiting();state('正在想 · 可打断');break
    case 'interrupted':stopWaiting();player.flush();answering=false;state('正在听');break
    case 'reply':discard=false;caption='';answering=true;waiting();state('正在回答 · 可打断');break
    case 'audio':stopWaiting();player.play(e.pcm);state('正在回答 · 可打断');break
    case 'text':caption=(caption+e.text).slice(-12000);write(caption);break
    case 'transcript':caption=e.text;write(caption,true);break
    case 'done':stopWaiting();answering=false;if(!player.playing)state('正在听');break
   }
  }catch{fail('音频播放异常，实时对话已停止。')}
 }
 if(mute){
  mute.hidden=false;mute.setAttribute('aria-pressed','false')
  mute.onclick=()=>{
   muted=!muted;r.driveControl?.(muted?'mute':'resume');track.enabled=!muted;shot?.clear();outbox.clear()
   mute.setAttribute('aria-pressed',String(muted))
   mute.textContent=muted?'打开麦克风':'静音'
   state(player.playing?'正在回答 · 可打断':answering?'等待语音 · 可打断':'正在听')
  }
 }
 node.port.onmessage=({data})=>{
  if(!streaming||!current()||!r.ready||r.paused)return
  if(!r.audioOnly&&(r.track.muted||r.track.readyState!=='live'||performance.now()-r.started-r.lastGood>1500)){shot.clear();outbox.clear();return}

  try{
   const now=performance.now()
   if(!muted&&player.playing)duck.feed(data)
   let jpeg=muted?undefined:shot?.sample(now,data,speaking)
   if(r.drive&&!muted){
    if(!jpeg&&!speaking&&now-localImageAt>=1060)jpeg=duplexPicture()
    if(jpeg)localImageAt=now
   }
   // Muting also suppresses audio blocks already queued in Chromium.
   if(muted)data.fill(0)
   outbox.push(data,jpeg)
  }catch(e){fail(e.message)}
 }
 source.connect(node);node.connect(input.destination)
 streaming=true;r.driveReady?.();state('正在听')
 write(r.audioOnly?'已连接，可以直接说话。':r.drive?'试说「向下滚动三次」，插话可中断。':'已连接，可以指着窗口提问。')
}
window.light.on((name,e)=>{
 if(name==='probeRetry'&&probe&&e?.id===probe.id)probe.status.textContent='连接暂时中断，正在重试一次…'
 if(name==='duplex'&&activeSight?.duplex&&activeSight.id===e.id){
  if(e.kind==='retrying')activeSight.retrying?.()
  else if(e.kind==='drive'){
   if(e.state==='listening')activeSight.cutDriveVoice?.()
   activeSight.driveHint?.(e)
   activeSight.driveEvent?.(e)
  }
  else activeSight.receiveDuplex?.(e)
 }
})
