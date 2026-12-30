'use strict'
function renderDuplexPrefs(status=''){
 const box=$('duplexPrefs')
 box.innerHTML=`<div class="between"><h3>实时对话</h3><small>${profile.realtime?'已绑定 · 北京':'未绑定'}</small></div>
 <small>千问 3.8 Omni Flash Realtime · 阿里云百炼。仅用于实时对话，日常任务仍使用 AI-HIVE。</small>
 <label class="field">业务空间 API Host<input id="duplexHost" spellcheck="false" autocomplete="off" placeholder="llm-….cn-beijing.maas.aliyuncs.com"></label>
 <label class="field">百炼 API Key<input id="duplexKey" type="password" autocomplete="off" spellcheck="false" placeholder="${profile.realtime?'已加密保存，留空可测试当前连接':'填写北京区业务空间的密钥'}"></label>
 <div class="row"><button id="duplexSave" class="primary">${profile.realtime?'测试连接':'验证并绑定'}</button><div class="spacer"></div>${profile.realtime?'<button class="danger" id="duplexRemove">解除绑定</button>':''}</div>
 <p class="muted" role="status" id="duplexStatus"></p>`
 const host=$('duplexHost'),key=$('duplexKey'),save=$('duplexSave'),remove=$('duplexRemove'),note=$('duplexStatus')
 host.value=profile.realtime||''
 note.textContent=status||'验证只建立实时连接，不打开麦克风或共享窗口。'
 key.oninput=host.oninput=()=>{save.textContent=key.value||!profile.realtime?'验证并绑定':'测试连接'}
 async function change(removeBinding){
  const data=removeBinding?{remove:true}:{host:host.value.trim(),key:key.value.trim()}
  key.value=''
  for(const el of [host,key,save,remove])if(el)el.disabled=true
  note.textContent=removeBinding?'正在解除绑定…':'正在检查专属地址和模型权限…'
  const before=profile
  try{
   const result=await call('saveRealtime',data)
   if(profile!==before)profile=await call('profile')
   else profile.realtime=result
   if(note.isConnected)renderDuplexPrefs(result?'连接正常，点击输入框旁的「实时对话」即可开始。':'已解除百炼绑定。')
  }catch(e){note.textContent=e.message}
  finally{for(const el of [host,key,save,remove])if(el)el.disabled=false;key.oninput()}
 }
 save.onclick=()=>change(false)
 if(remove)remove.onclick=()=>change(true)
}
function duplexSettings(){
 if(modal.open)modal.close()
 document.querySelector('[data-do="settings"]')?.click()
 requestAnimationFrame(()=>$('duplexHost')?.focus())
}
function showDuplex(){
 if(phase||plan||liveRoute||activeSight||recording)return notify('请先结束当前任务。')
 freezeObserve()
 if(!profile.realtime){
  dialog('实时对话','<p>可以直接说话、随时打断，也可以一起看一个窗口。请先连接阿里云百炼。其他功能仍使用 AI-HIVE。</p><button class="primary" id="duplexLink">连接百炼</button>')
  $('duplexLink').onclick=duplexSettings;return
 }
 dialog('实时对话',`<section id="sightBox" class="duplexBox">
  <div class="liveScene"><span id="sightClock"></span>
   <div id="duplexWave" aria-hidden="true">${[10,20,30,18,40,26,14].map(h=>'<i style="height:'+h+'px"></i>').join('')}</div>
   <b id="liveLabel">想聊点什么？</b><span id="liveTip">轻点回答时，你可以直接插话</span>
  </div>
  <div id="sightLine" role="status"></div>
  <p id="sightPrivacy">语音直连阿里云百炼，按用量计费。仅语音时不读取屏幕或输入框。每次最长 3 分钟，只回答，不操作。</p>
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
  const update=()=>{if(current())$('liveLabel').textContent=r.voiceState||'正在连接百炼…'}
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
 state('正在连接百炼…')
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
