'use strict'
// Bounded window stream. No persistent capture, filesystem, network or desktop fallback here.
let activeSight=null
modal.addEventListener('close',()=>{if(!modal.open||!probe?.status.isConnected)cancelProbe()})
window.addEventListener('pagehide',cancelProbe)


function stopSight(reason=''){
 const r=activeSight
 if(!r)return
 activeSight=null
 clearInterval(r.timer)
 r.disposeDrive?.()
 r.frames.length=0
 r.pcm=null
 r.stopVoice?.()
 r.track?.stop()
 r.reader?.cancel().catch(()=>{})
 call('endSight',r.id||{ticket:r.ticket}).catch(()=>{})
 if(modal.open&&$('sightBox'))modal.close()
 $('sightBox')?.remove()
 const receipt=r.receipt?.summary()
 if(reason||receipt)notify([reason,receipt].filter(Boolean).join('　'))
}
function showSight(direct=false,returnMini=false,driveFirst=false){
 if(phase||plan||liveRoute||activeSight||recording)return notify('请先结束当前任务。')
 const hive=profile.provider==='api'&&profile.connected.api
 if(!hive)return dialog('连接实况服务','<p>请绑定自己的 AI-HIVE API 密钥，再开始实时语音或窗口共享。</p>'+btn('settings','偏好设置','key-round','primary'))
 if(!attached)return windows(true)
 if(task.value.length>2000)return notify('实况任务请控制在 2000 字以内。')
 freezeObserve()
 const view=direct?'ask':mode,frameId=attached.frameId
 dialog('实况 · '+modes[view][0],`<section id="sightBox">
   <div class="sightView"><img id="sightStill" alt="所选窗口" src="${attached.screen.url}"><canvas id="sightCanvas" hidden></canvas>
   <div class="sightBadge"><i></i><span id="sightState">预览 · 尚未采集</span></div><div id="sightClock"></div></div>
   <div class="sightInfo"><b>${H(attached.app)} · ${H(attached.name)}</b><span id="sightReceiver">AI-HIVE　/　GPT-6.3</span></div>
   <textarea id="sightPrompt" maxlength="2000" rows="2" aria-label="实况任务" placeholder="${view==='ask'?'例如，哪一步开始出现报错？':view==='guide'?'例如，帮我找到刚出现的导出按钮':'例如，切换到预览页'}">${H(task.value)}</textarea>
   <div class="sightOptions" id="sightOptions">
   ${view==='ask'?'<button id="sightDuplex" aria-pressed="false">'+icon('mic')+' 实时对话</button><button id="sightDrive" hidden aria-pressed="false">边聊边做</button>':''}
   <button id="sightMic" aria-pressed="false">${icon('mic')} 加入语音</button>
   ${view==='ask'?'<button id="sightTalk" aria-pressed="false">'+icon('mic')+' 连续追问</button><button id="sightLoop" aria-pressed="false">'+icon('scan')+' 变化时自动分析</button>':''}</div>
   <p id="sightPrivacy"></p><div id="sightLine" role="status"></div>
   <div class="sightActions"><span>Esc 随时停止</span><button id="sightReconnect" class="link" hidden>重新连接</button><button id="sightEdit" class="link" hidden>改口</button><button class="secondary" id="liveMute" hidden>静音</button><button id="sightCancel" class="secondary">取消</button><button id="sightGo" class="primary">开始预览</button></div>
  </section>`,true)
 const go=$('sightGo'),input=$('sightPrompt'),mic=$('sightMic'),loop=$('sightLoop'),line=$('sightLine')
 const talk=$('sightTalk'),talkOn=()=>talk?.getAttribute('aria-pressed')==='true'
 const duo=$('sightDuplex'),duplexOn=()=>duo?.getAttribute('aria-pressed')==='true'
 if(!hive||direct){
  duo.setAttribute('aria-pressed','true');duo.disabled=true
  for(const x of [mic,talk,loop])x.hidden=true
 }
 const drive=$('sightDrive'),driveOn=()=>duplexOn()&&drive?.getAttribute('aria-pressed')==='true'
 if(direct&&driveFirst&&drive)drive.setAttribute('aria-pressed','true')
 if(drive)drive.onclick=()=>{
  drive.setAttribute('aria-pressed',String(!driveOn()))
  if(driveOn())call('warmVoice').catch(()=>{})
  describe()
 }
 const micOn=()=>duplexOn()||talkOn()||mic.getAttribute('aria-pressed')==='true'
 const loopOn=()=>loop?.getAttribute('aria-pressed')==='true'
 function describe(){
  if(drive){
   drive.hidden=!duplexOn()
   if(drive.hidden)drive.setAttribute('aria-pressed','false')
  }
  input.hidden=!!driveOn()
  if(driveOn()){
   $('sightReceiver').textContent='AI-HIVE　/　千问 Omni + GPT-6.3'
   $('sightPrivacy').textContent='仅限所选窗口。本机持续看窗口。麦克风音频和说话时约每秒一帧的画面发往 AI-HIVE，复杂指令另发近期画面，按账号计费，最长 3 分钟。轻点会在本机识别声音，自动滚动、点击点名的导航按钮。其他点击和输入先确认。请避开旁人说话。'
   go.textContent='允许操作并开始'
   line.textContent='说「向下滚动三次」，中途说「停一下」。按 Esc 结束。'
   return
  }
  line.textContent=''
  $('sightReceiver').textContent=duplexOn()?'AI-HIVE　/　千问 Omni':'AI-HIVE　/　GPT-6.3'
  input.placeholder=duplexOn()?'可选，告诉轻点你希望关注什么。开始后直接说话。':input.dataset.original
  if(duplexOn()){
   $('sightPrivacy').textContent='麦克风原声和问题将发往 AI-HIVE，说话时每秒约发送一张所选窗口画面。按你的账号计费，最长 3 分钟。可随时插话，只回答，不操作。'
   go.textContent='同意并开始对话'
   return
  }
  $('sightPrivacy').textContent=talkOn()?'60 秒内持续听取。每次停顿后自动发送该句原声、选定窗口画面和上轮答复摘要给 AI-HIVE，最多 3 次。再开口会打断回答，已发送的请求仍可能计费。只回答，不操作。':loopOn()?'开启后按变化发送选定窗口的关键画面、问题和上轮答复摘要，最多 3 次，按次计费。只回答，不动电脑。':
   '只看选定窗口，最长 60 秒。'+(micOn()?'麦克风录一句话，最长 10 秒。':'不开麦克风。')+'点分析后发送至多 4 张画面'+(micOn()?'、原始语音':'')+'和问题，按次计费。'+(view==='act'?'动作由你核准。':'')
  go.textContent=talkOn()?'同意并开始追问':loopOn()?'同意并连续分析':micOn()?'开启窗口和麦克风':'开始窗口预览'
 }
 input.dataset.original=input.placeholder
 for(const b of [duo,mic,talk,loop].filter(Boolean))b.onclick=()=>{
   if(!hive||direct)return
   const v=b.getAttribute('aria-pressed')!=='true'
   for(const x of [duo,mic,talk,loop].filter(Boolean))x.setAttribute('aria-pressed',String(x===b&&v))
   describe()
 }
 describe()
 input.oninput=()=>{task.value=input.value;syncSend()}
 $('sightCancel').onclick=()=>{if(activeSight)stopSight('实况已停止。');else modal.close()}
 $('sightEdit').onclick=()=>{
  stopSight()
  if(!attached||attached.frameId!==frameId||!direct&&mode!==view)return
  showSight()
  if($('sightPrompt')){
   $('sightLine').textContent='旧指令已停止。修改文字，或重新加入语音。'
   $('sightPrompt').select()
  }
 }
 go.onclick=async()=>{
  if(activeSight)return
  if(duplexOn()&&!profile.realtime){return duplexSettings()}
  const text=driveOn()?'':input.value.trim()
  if(!text&&!micOn()){line.textContent='先写下任务，也可以选择加入语音。';input.focus();return}
  if(!attached||attached.frameId!==frameId||!direct&&mode!==view){modal.close();return notify('窗口已变化，请重新开始。')}
  const r=activeSight={ticket:crypto.randomUUID(),frameId,view,text,mic:micOn(),loop:loopOn(),dialogue:talkOn(),duplex:duplexOn(),drive:!!driveOn(),frames:[],ready:false,busy:false,started:performance.now(),sent:0}
  if(r.duplex){
   $('sightBox').classList.add('liveWindow')
   modal.querySelector('.bar h3').textContent=r.drive?'边聊边做':'实时对话 · 窗口共享'
   if(r.drive)installDrive(r)
   installLiveDock()
   if(returnMini||r.drive)call('compact',true).catch(()=>{})
  }
  const current=()=>activeSight===r&&modal.open&&!!$('sightBox')&&attached?.frameId===r.frameId
  const fail=msg=>{if(activeSight===r)stopSight(msg)}
  go.disabled=true;input.readOnly=true;$('sightOptions').hidden=true
  $('sightCancel').textContent=r.drive?'结束通话':'停止'
  $('sightState').textContent='正在核对窗口'
  const reconnect=$('sightReconnect')
  reconnect.onclick=()=>{
   if(!current()||r.busy||r.ready)return
   const text=input.value
   stopSight()
   if(!attached||attached.frameId!==frameId||!direct&&mode!==view)return
   if(isCompact)call('compact',false).catch(()=>{})
   task.value=text;showSight(direct,returnMini)
   if(!$('sightPrompt'))return
   // Reacquire only this window and only a manual, silent preview. Never replay
   // an upload, voice authorization, continuous mode or a previous action.
   if(!r.mic&&!r.loop&&!r.dialogue&&text.trim())$('sightGo').click()
   else $('sightLine').textContent='已停止旧连接。请重新选择语音或连续分析。'
  }
  const rhythm=sightCadence(r.loop)
  const pause=label=>{
   rhythm.reset();r.frames.length=0;r.ready=r.stable=false;r.paused=true
   if(r.dialogue){r.pcm=null;r.resetEar?.()}
   r.pauseDuplex?.()
   $('sightBox').classList.add('sightPaused')
   $('sightState').textContent=label
   const c=$('sightCanvas')
   c.getContext('2d').clearRect(0,0,c.width,c.height)
   update()
  }
  r.timer=setInterval(()=>{
   if(!current())return fail('')
   const elapsed=performance.now()-r.started
   const remain=(r.duplex?180:60)-Math.floor(elapsed/1000)
   if($('sightClock').textContent!==remain+' s')$('sightClock').textContent=remain+' s'
   if(remain<=0)return fail('本次实况已结束。')
   if(rhythm.expired(elapsed))pause('视频暂停 · 等待新画面')
   if(r.reader&&!r.busy&&!r.ready&&elapsed-(r.lastGood||r.waitSince||0)>=2600){
    reconnect.hidden=false
    $('sightState').textContent='未收到可用画面 · 请让窗口可见或重新连接'
   }else reconnect.hidden=true
  },250)
  const update=()=>{
   if(!current()||r.busy)return
   if(r.duplex){
    const label=r.paused?'等待画面':r.voiceState||'连接 AI-HIVE…'
    if(go.textContent!==label)go.textContent=label
    return
   }
   go.disabled=!r.ready||r.mic&&!r.pcm||r.loop||r.dialogue
   go.textContent=r.paused?'等待新画面':r.dialogue?'正在听 · '+r.sent+' / 3':r.loop?'等待画面变化':r.mic&&!r.pcm?'请说一句话':'发送并分析'
  }
  async function analyze(){
   if(!current()||r.busy||!r.ready||r.mic&&!r.pcm||r.sent>=3)return
   if(rhythm.expired(performance.now()-r.started)||r.track.muted||r.track.readyState!=='live')return pause('视频暂停 · 等待新画面')
   r.busy=true;r.sent++;r.partial='';r.interrupting=false
   rhythm.markSent();r.changed=false
   go.disabled=true;go.textContent='正在分析…'
   const frames=r.frames.splice(0)
   const userText=r.text||'语音指令'
   line.textContent='正在分析本段内容。'+(r.loop||r.dialogue?'第 '+r.sent+' / 3 次':'')
   const pcm=r.pcm
   if(r.dialogue){r.pcm=null;if(r.sent===3)r.stopVoice?.()}
   try{
    const value=await call('reviewSight',{id:r.id,task:r.text,pcm,frames})
    if(!current())return
    if(r.dialogue&&(value.interrupted||r.interrupting)){
     r.busy=false;update()
     if(r.pcm)void analyze()
     return
    }
    const final=!(r.loop||r.dialogue)||value.left===0
    if(final)stopSight()
    if(!r.loop||r.sent===1){message(r.dialogue?'语音追问 · '+r.sent:userText,true);latest=null}
    if(value.attached)attached=value.attached
    if(r.loop||r.dialogue){
     const entry=message(value.result.reason)
     entry.querySelector('.name').textContent='实况　'+r.sent+' / 3'
    }else answer(value.result)
    if(final){
     if(task.value.trim()===r.text)task.value=''
     if(value.stale)notify('旧位置已失效，没有点击。')
     sync();bottom(true);return
    }
    line.textContent=value.result.reason
    line.scrollTop=0
    r.busy=false;update()
    if(r.dialogue?r.pcm:r.ready&&r.stable&&r.changed)void analyze()
   }catch(e){fail(e.message)}
  }
  go.onclick=r.duplex?null:analyze
  try{
   const id=await call('armSight',{frameId,mode:view,mic:r.mic,continuous:r.loop,dialogue:r.dialogue,duplex:r.duplex,drive:r.drive,ticket:r.ticket})
   if(!current()){call('endSight',id).catch(()=>{});return}
   r.id=id
   $('sightEdit').hidden=r.duplex
   const stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:10,max:15}},audio:false})
   if(!current()){stream.getTracks().forEach(t=>t.stop());return}
   r.track=stream.getVideoTracks()[0]
   if(!r.track||stream.getAudioTracks().length){stream.getTracks().forEach(t=>t.stop());throw Error('未取得指定窗口。')}
   for(const e of ['ended','mute'])r.track.addEventListener(e,()=>fail('窗口连接已中断，实况已停止。'),{once:true})
   $('sightBox').classList.add('sightOn')
   $('sightStill').hidden=true
   $('sightCanvas').hidden=false
   if(!window.MediaStreamTrackProcessor)throw Error('运行环境不支持连续窗口流。')
   const reader=r.reader=new MediaStreamTrackProcessor({track:r.track,maxBufferSize:1}).readable.getReader()
   r.waitSince=performance.now()-r.started
   const small=new OffscreenCanvas(112,80),s=small.getContext('2d',{willReadFrequently:true})
   const canvas=$('sightCanvas'),g=canvas.getContext('2d',{alpha:false})
   const pixels=new Uint8Array(112*80)
   let oldW=0,oldH=0
   async function pump(){
    while(current()){
     const {value:f,done}=await reader.read()
     if(!f||done){f?.close();return fail('视频已结束。')}
     try{
      if(!current())return
      const at=performance.now()-r.started
      const w=f.displayWidth,h=f.displayHeight
      if(!w||!h||w*h>24000000)return fail('窗口尺寸改变，请重新选择。')
      if(oldW&&(w!==oldW||h!==oldH)){
       if(!rasterScale(oldW,oldH,w,h))return fail('窗口尺寸改变，请重新选择。')
       pause('正在核对显示比例')
       if(!await call('checkSightRaster',id))return fail('窗口尺寸改变，请重新选择。')
       if(!current())return
       // Discard the arriving frame while rechecking. A further resize must
       // be verified again, even if it happens before the next frame.
       oldW=w;oldH=h
       const scale=Math.min(1,840/Math.max(w,h))
       canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
       continue
      }
      if(!oldW){oldW=w;oldH=h;const scale=Math.min(1,840/Math.max(w,h));canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)}
      s.drawImage(f,0,0,112,80)
      const a=s.getImageData(0,0,112,80).data
      for(let i=0;i<pixels.length;i++)pixels[i]=(a[i*4]+2*a[i*4+1]+a[i*4+2])>>2
      const o=rhythm.feed(pixels,at,f.timestamp)
      if(!o)continue
      if(o.state==='invalid')return fail('视频时间异常，已停止。')
      if(o.state==='unavailable'){pause('未看清 · 等待文字或图像');continue}
      if(o.flush)r.frames.length=0
      if(r.paused){r.paused=false;$('sightBox').classList.remove('sightPaused')}
      g.drawImage(f,0,0,canvas.width,canvas.height)
      r.driveFrame?.(f)
      r.stable=o.confirmed;r.changed=o.changed
      if(o.sample&&!r.duplex){
       r.frames.push({at:Math.floor(at),jpeg:canvas.toDataURL('image/jpeg',.76)})
       if(r.frames.length>3)r.frames.splice(1,1)
      }
      r.ready=r.duplex||r.dialogue||!!r.frames.length
      if(r.ready){r.lastGood=at;reconnect.hidden=true}
      const state=({'scroll-up':'向上滚动','scroll-down':'向下滚动',settled:'画面已停稳',matched:'低帧率 · 已核对两帧'})[o.state]||'正在跟随'
      if($('sightState').textContent!==state)$('sightState').textContent=state
      update()
      if(r.loop&&r.ready&&r.stable&&!r.busy&&r.changed)void analyze()
      if(r.dialogue&&r.pcm&&!r.busy)void analyze()
     }finally{f.close()}
    }
   }
   pump().catch(()=>fail('视频处理已停止，请重试。'))
   if(r.duplex)await startDuplexVoice(r,current,update,fail)
   else if(r.mic)await sightVoice(r,current,update,fail,analyze)
  }catch(e){fail(e.name==='NotAllowedError'?'无法读取所选窗口或麦克风，请在权限向导中检查。':e.message)}
 }
}
async function sightVoice(r,current,update,fail,analyze){
 if(!await call('mic'))throw Error('请允许麦克风后再试。')
 if(!current())return
 const stream=await navigator.mediaDevices.getUserMedia({video:false,audio:{channelCount:1,echoCancellation:true}})
 let ctx,node,ear,timer
 const release=r.stopVoice=()=>{
  clearTimeout(timer)
  stream.getTracks().forEach(t=>t.stop())
  ear?.clear()
  if(node){node.onaudioprocess=null;node.disconnect();node=null}
  ctx?.close().catch(()=>{});ctx=null
 }
 if(!current())return release()
 ear=localEar()
 r.resetEar=()=>{ear.clear();ear=localEar()}
 ctx=new AudioContext({sampleRate:ear.rate})
 const source=ctx.createMediaStreamSource(stream)
 node=ctx.createScriptProcessor(ear.block,1,1)
 node.onaudioprocess=e=>{
  if(!current())return release()
  const {pcm,onset}=ear.push(e.inputBuffer.getChannelData(0))
  if(onset){
   $('sightLine').textContent='听到了，停顿一下结束录音。'
   if(r.dialogue){
    r.pcm=null
    if(r.busy&&!r.interrupting&&r.sent<3){
     r.interrupting=true
     call('interruptSight',{id:r.id,turn:r.sent}).catch(()=>fail('改口未能确认，已停止。'))
    }
   }
  }
  if(!pcm)return
  if(r.dialogue){
   ear=localEar()
   if(!r.ready||r.paused){$('sightLine').textContent='画面未就绪，本句未发送。请等画面恢复再说。';return}
   r.pcm=pcm
   if(!r.busy)void analyze()
   return
  }
  r.pcm=pcm
  release()
  $('sightLine').textContent='已录 '+(pcm.length/16000).toFixed(1)+' 秒，麦克风已关。点击分析才会发送。'
  update()
 }
 $('sightLine').textContent='麦克风已打开，请说出任务。'
 if(!r.dialogue)timer=setTimeout(()=>fail('没有听清，已关闭麦克风和实况。'),18000)
 source.connect(node);node.connect(ctx.destination)
 await ctx.resume()
}
modal.addEventListener('close',()=>{if(!modal.open)stopSight()})
window.addEventListener('pagehide',()=>stopSight())
window.light.on((name,value)=>{
 if(name==='sightDelta'&&activeSight?.id===value.id&&activeSight.busy&&!activeSight.interrupting&&activeSight.sent===value.turn&&$('sightLine')){
  activeSight.partial=(activeSight.partial+value.piece).slice(-20000)
  $('sightLine').textContent=activeSight.partial
  $('sightLine').scrollTop=$('sightLine').scrollHeight
 }
 if(name==='sightEnded'&&activeSight?.id===value.id)stopSight(value.reason)
 if(['stop','silence','account','reset'].includes(name))stopSight()
})
