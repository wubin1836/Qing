let mainSpeech=null,meter,analyserFrame
function showLevels(stream){
 try{
  const audio=meter=new AudioContext(),a=audio.createAnalyser(),source=audio.createMediaStreamSource(stream)
  a.fftSize=256;source.connect(a)
  const wave=new Uint8Array(a.fftSize)
  const tick=()=>{
   if(meter!==audio)return
   a.getByteTimeDomainData(wave)
   let power=0
   for(const n of wave)power+=(n-128)**2
   $('record').style.setProperty('--level',String(Math.min(1,.10+Math.sqrt(power/wave.length)/14)))
   analyserFrame=requestAnimationFrame(tick)
  }
  tick()
 }catch{}
}
function stopTracks(){cancelAnimationFrame(analyserFrame);meter?.close().catch(()=>{});meter=null;recorderStream?.getTracks().forEach(t=>t.stop());recorderStream=null;clearTimeout(recTimer)}
function cancelVoice(){
 if(mainSpeech){
   phase=''
   if(mainSpeech.id)call('cancelTranscription',mainSpeech.id).catch(()=>{})
 }
 mainSpeech=null
 const rec=recording
 recording=null
 if(rec){
  rec.onstop=rec.ondataavailable=null
  if(rec.state!=='inactive')rec.stop()
 }
 stopTracks()
}
async function voice(){
 if(recording){if(recording.state!=='inactive')recording.stop();stopTracks();return}
 if(phase||mainSpeech)return
 if(!profile.speech){notify('本地语音资源未就绪');return}
 voiceEnd?.()
 speechSynthesis.cancel()
 const seq=++sequence
 const owner=mainSpeech={}
 const current=()=>mainSpeech===owner&&seq===sequence
 phase='正在打开麦克风';sync()
 try{
  if(!await call('mic'))throw Error('请先在系统设置中允许麦克风')
  if(!current())return
  const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false})
  // A delayed response must only release its own tracks.
  if(!current()){stream.getTracks().forEach(t=>t.stop());return}
  recorderStream=stream
  const chunks=[],rec=recording=new MediaRecorder(stream)
  rec.ondataavailable=e=>{if(current()&&e.data.size)chunks.push(e.data)}
  rec.onstop=async()=>{
    if(!current()||recording!==rec)return
    stopTracks();recording=null;phase='正在本地转写';sync()
    try{
      const data=await new Blob(chunks,{type:rec.mimeType}).arrayBuffer()
      chunks.length=0
      if(!current())return
      const decoder=new OfflineAudioContext(1,1,16000)
      const audio=await decoder.decodeAudioData(data)
      if(!current())return
      owner.id=crypto.randomUUID()
      const txt=await call('transcribe',{id:owner.id,samples:audio.getChannelData(0)})
      if(!current())return
      task.value=(task.value+txt).slice(0,5000);task.focus()
      const heard=spokenCalculation(txt)
      if(heard)notify('听到算式 '+heard.expression.replace('*',' × ').replace('/',' ÷ ')+'，请核对数字后发送。')
    }catch(e){if(current())notify('转写未完成。'+e.message)}
    finally{if(current()){mainSpeech=null;phase='';sync()}}
  }
  rec.start();showLevels(stream);phase='录音中，点击停止后转写';sync()
  call('warmVoice').catch(()=>{})
  recTimer=setTimeout(()=>{if(current()&&recording===rec)voice()},60000)
 }catch(e){if(current()){cancelVoice();sync();notify('无法使用麦克风，请检查系统授权。')}}
}
async function handle(name,id,el){
 if(name==='dismiss'&&modal.querySelector('[data-do="hub_stop"]'))await call('toolCancel')
 if(name==='showModes'||name==='showPlus'||name==='showReading')return openPop(name)
 if(name==='typeSize'||name==='typeWidth'){
   Reading.apply(name,id);fitTask();if(pinned)bottom(true)
   return
 }
 closePop()
 if(name.startsWith('input'))return Intake.handle(name,id,el)
 if(Intake.has()&&(['windows','apps','duplex','sight'].includes(name)||name==='mode'&&id!=='ask'))return notify('已添加附件，请先发送或清空附件。')
 if(name==='findChat'){const f=$('filterChat');f.hidden=!f.hidden;el.setAttribute('aria-expanded',String(!f.hidden));f.value='';paintHistory();if(!f.hidden)f.focus();return}
 if(name==='refreshHoney')return window.refreshHoney?.(true)
 if(name==='topup')return call('open','recharge')
 if(name.startsWith('hub_'))return hubClick(name.slice(4),id,el)
 if(name==='saveChats')return enableChats()
 if(['windows','apps','compact','duplex','sight','choose','extract','mark'].includes(name)&&window.artActive?.())return notify('请先退出创作，已保留输入内容。')
 if(name==='drop'&&!historyPending&&(id==='all'||history[Number(id)]?.id===activeThread)){clearTimeout(chatSave);activeThread=null;await call('reset');resetLocal()}
 if(['memory','saveMemory','folderMemory','useStyle','clearMemory','compressMemory','doMemory','models','createKind','exitArt','reviseMedia','commitMedia','checkMedia','openMedia'].includes(name))return window.studioAction(name,id,el)
 if(name==='shareWindow'&&attached&&String(attached.frameId)===id){const p=modal._payload;modal.close()
  if(!p||p.seq!==sequence||p.mode!==mode||p.txt!==(modal._continue?latest:task.value.trim()))return notify('任务已更改，请再次核对。')
  return send(modal._continue,true)}
 if(['settings','home','directory','history','skills','new','dismiss','detach','reuse'].includes(name)&&modal.open)modal.close()
 if(['new','home','settings','skills','directory','history','preset','view','compact'].includes(name)&&phase){
   if(mainSpeech){cancelVoice();sync()}else return notify('当前任务正在进行，按 Esc 可停止')
 }
 if(['new','windows','apps','detach','refresh','settings','welcome','history','skills','directory','compact','voice','home','mode'].includes(name))freezeObserve()
 if(pages[name])return nav(name)
 if(['suggestRevision','locateResult','copyDraft','localRoute','startRoute','editRoute','changeRoute','pauseRoute','handoff','voiceEdit','voiceRun'].includes(name))return routeAction(name,el,id)
 switch(name){
 case 'compose':{
    if(phase||mode!=='act')return
    modal.close()
    if(!profile.connected[profile.provider])return connect()
    const seq=++sequence,input=task.value
    phase='正在整理跨软件计划';sync()
    try{
      const p=await call('compose',input)
      if(seq!==sequence)return
      dialog('请核对 GPT 整理的计划','<p>'+H(input)+'</p><div class="notice">'+H(p.line)+'</div><p>'+H(p.summary)+'</p><p>核对数字、人名和先后顺序。应用计划后仍可编辑。</p>'+btn('usePlan','填入输入框','arrow-right','primary')+' '+btn('dismiss','取消'))
      modal.querySelector('[data-do="usePlan"]')._line=p.line
    }finally{if(seq===sequence){phase='';sync()}}
    return
 }
 case 'usePlan':task.value=el._line;modal.close();sync();task.focus();return
 case 'toAct':modal.close();mode='act';sync();task.focus();return
 case 'observe':return toggleObserve()
 case 'pickMatch':return chooseMatch(id)
 case 'follow':
  return dialog('连续协助', '<p>先执行已核对的第一步。随后自动复查所选窗口，最多执行六步。移动鼠标或按 Esc 即可接管。</p><p>'+ (plan.cloud?'后续画面将按当前绑定方式送到 AI-HIVE，可能多次计费。仅自动滚动，其他建议会停下让你确认。':'本机匹配你点名的导航控件和滚动指令。遇到输入、风险操作或画面不确定会暂停。')+'</p>'+btn('confirmFollow','开始连续协助','arrow-right','primary')+' '+btn('dismiss','返回'))
 case 'confirmFollow':modal.close();return perform(false,true)
 case 'new':return newTask()
 case 'sidebar':el.setAttribute('aria-expanded',String(!document.body.classList.toggle('collapsed')));fitTask();if(pinned)bottom(true);return
 case 'compact':return call('compact',!isCompact)
 case 'close':case 'minimize':case 'maximize':return call(name)
 case 'upgradeQing':return call('open','upgrade')
 case 'helpOnline':return call('open','handbook')
 case 'help':
  return dialog('使用轻点',`<p><b>实时对话</b>　开口插话，轻点会先降低播报音量。需要立即停声时点「打断」。要停止电脑操作，请点「停止操作」或按 Esc 结束共享。</p><button class="link" data-do="helpOnline">查看完整帮助 ↗</button><p><b>打开软件</b>　说「打开计算器，点击 8」或按 ⌘ / Ctrl + O。需要查看画面时先接入一个窗口，下步点「手动标点」也能在本机操作。</p><p><b>站内搜索</b>　说「打开 Chrome，在 B 站搜篮球集锦」。只把关键词交给浏览器，不用录屏或绑定模型。说「找一个」时，Mac 会尝试通过辅助功能读取对应搜索页的视频标题。你确认后才会打开视频。</p><p><b>问一问</b>　直接问问题，或者选择一个窗口后询问画面内容。</p><p><b>指给我</b>　说“先点文本，再点识别字幕”。轻点按按钮原文在本机逐步标出位置，每步等你点击并确认，最多 6 步。若没找到，展开对应面板后点「重新查找」。单个问题也可以在确认后交给 AI-HIVE 分析。</p><p><b>帮我做</b>　可以确认一个动作，或一次运行跨软件计划。连续协助时会重新观察窗口，移动鼠标可接管。敏感操作请自行完成。</p><p>麦克风只在你点击后录音。再次点击结束，确认转写文字后再发送。</p><p class="notice">${H(short(profile.accelerator))} 呼出悬浮窗　·　Esc 停止<br>关闭主窗口会清除当前对话并保留托盘。请从托盘菜单退出。</p><div class="row">${btn('directory','软件与工具','boxes','primary')}${btn('settings','连接设置','settings')}</div>`)
 case 'shuffle':offset=(offset+3)%Starters.entries.length;chrome();return
 case 'explainMarket':{
   if(phase||task.value.trim())return notify('请先处理输入框里的内容。')
   const quote=el.closest('.msg')?.querySelector('.text')?.textContent
   if(!quote)return
   mode='ask';task.value='请根据这条带时间的历史快照，用白话讲清昨收、今开和涨跌幅的关系。只解读这些数字，不猜测原因，不预测走势或建议交易。\n'+quote
   sync();fitTask();task.focus();return
 }
 case 'mode':if(!phase){if(id!=='ask')window.exitArt?.(false);if(mode!==id&&liveRoute){closeRoute();await call('cancel')}if(plan&&mode!==id){call('cancel').catch(()=>{});clearActions();plan=null}mode=id;sync();task.focus()}return
 case 'category':category=id;skills();return
 case 'preset':{
  let a=presets[Number(id)];await newTask();mode=a[3];task.value=a[4];sync();task.focus();return
 }
 case 'view':return openConversation(Number(id))
 case 'reuse':{
  const h=history[Number(id)];await newTask();task.value=h.task;mode=h.mode;sync();return
 }
 case 'clear':dialog('清空文字记录',`<p>将清空当前设备上轻点的所有任务记录。</p>${btn('dismiss','取消')} ${btn('drop','确认清空','','danger','all')}`);return
 case 'loadHistory':return restoreHistory()
 case 'drop':if(historyPending)return notify('请先载入已保存的记录。');modal.close();if(id==='all')history=[];else history.splice(Number(id),1);await persistChats();chrome();if(page==='history')records();return
 case 'welcome':if(modal.open)modal.close();return startWelcome()
 case 'apps':case 'reloadApps':return appPicker(name==='reloadApps')
 case 'launch':return launchFromPicker(id)
 case 'editWork':if(!phase){task.value=el.closest('.workBox')._prompt;clearActions();sync();task.focus()}return
 case 'localWork':case 'runWork':return runWork(id,el)
 case 'showFile':return call('showFile',id)
 case 'checkFile':case 'openDefault':case 'reopenFile':return inspectResult(name,id,el)
 case 'resume':return resumeLaunch(el)
 case 'reviewSearch':{
  if(phase)return
  const seq=++sequence
  phase='正在本机识别搜索页';sync()
  try{
    const result=await call('reviewSearch',id)
    if(seq!==sequence)return
    clearActions();attached=result.attached;mode='guide';latest=null;answer(result.plan)
  }finally{if(seq===sequence){phase='';sync();bottom()}}
  return
 }
 case 'video':
  if(phase)return
  el.disabled=true
  try{await call('openVideo',{token:id});el.textContent='已交给浏览器打开'}catch(e){el.disabled=false;throw e}
  return
 case 'mark':return pointDialog()
 case 'target':return target(id)
 case 'followClick':if(!phase&&plan&&!plan.marks){mode='act';task.value='点击'+plan.label;sync();task.focus()}return
 case 'extract':if(attached&&!phase){const draft=task.value;mode='ask';task.value='提取窗口文字';await send();if(!task.value)task.value=draft}return
 case 'windows':return windows()
 case 'readiness':return showReadiness()
 case 'duplex':return showDuplex()
 case 'duplexWindows':return windows('duplex',el.dataset.drive==='1')
 case 'chooseDuplex':return choose(id,'duplex',el.dataset.returnMini==='1',el.dataset.drive==='1')
 case 'sight':return showSight()
 case 'chooseSight':return choose(id,true)
 case 'choose':return choose(id)
 case 'refresh':return choose()
 case 'detach':if(phase)return;await call('reset');attached=plan=null;clearActions();sync();return
 case 'preview':return preview()
 case 'cancel':return cancelTask()
 case 'send':return send()
 case 'continue':return send(true)
 case 'guideNext':case 'guideRetry':return advanceGuide(id,name==='guideRetry')
 case 'apply':case 'guide':return perform(name==='guide')
 case 'provider':settingsProvider=id;settings();return
 case 'cancelProbe':discardCheck();$('bindTip').textContent='已取消测试，工作台连接未切换。';return
 case 'bind':case 'probe':return binding(name==='bind')
 case 'open':return call('open',id)
 case 'unbind':dialog('解除连接',`<p>从轻点中移除该密钥，蜂巢账户上的密钥仍然有效。</p>${btn('dismiss','取消')} ${btn('confirmUnbind','移除密钥','','danger')}`);return
 case 'confirmUnbind':{
   const selected=settingsProvider
   modal.close();discardCheck()
   profile=await call('unbind',selected)
   if(selected===profile.provider){const draft=task.value;resetLocal();task.value=draft}
   if(page==='settings')settings()
   chrome();return
 }
 case 'copyText':case 'copy':await navigator.clipboard.writeText(name==='copyText'?plan.text:Reading.get(el.closest('.msg').querySelector('.text')));notify('已复制');return
 case 'listen':speak(Reading.get(el.closest('.msg').querySelector('.text')));return
 case 'voice':return voice()
 }
}
document.addEventListener('click',ev=>{
 let el=ev.target.closest('button[data-do]')
 if(el&&!el.disabled)handle(el.dataset.do,el.dataset.id,el).catch(e=>notify(e.message))
})
document.addEventListener('keydown',ev=>{
 if(ev.isComposing||ev.keyCode===229||modal.open||$('welcome').open)return
 if(ev.key==='Escape'){
   if(closePop())return
   if(window.artActive?.()&&!recording){window.exitArt();return}
   speechSynthesis.cancel()
   if(phase||plan||liveRoute||observing)handle('cancel').catch(()=>stopped())
   else if(isCompact)call('compact',false)
   return
 }
 if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='n'){ev.preventDefault();handle('new').catch(e=>notify(e.message))}
 if(ev.target.matches?.('.revise input')&&ev.key==='Enter'){
   ev.preventDefault()
   if(!phase&&!ev.repeat)ev.target.closest('.revise').querySelector('[data-do="changeRoute"]').click()
   return
 }
 if(ev.target===task&&ev.key==='Enter'&&!ev.shiftKey){ev.preventDefault();if(!phase)send().catch(e=>notify(e.message))}
})
window.light.on((name,data)=>{
 if(name==='connectionReady'&&profile?.saved&&profile.provider===data){profile.saved[data]=false;chrome()}
 if(name==='stop')stopped()
 if(name==='reset'){flushConversation();if(modal.open)modal.close();resetLocal();nav('home')}
 if(name==='silence'){freezeObserve();voiceEnd?.();if(mainSpeech){cancelVoice();sync()}speechSynthesis.cancel()}
 if(name==='focus'&&!modal.open)task.focus()
 if(name==='compact'){
  closePop();isCompact=data;document.body.classList.toggle('compact',data);fitTask()
  const keep=modal.open&&($('liveVoice')||$('duplexLink')||activeSight?.duplex&&$('sightBox'))
  if(keep)syncLiveDock()
  if(data){if(page==='settings')discardCheck();if(!keep){if(modal.open)modal.close();task.focus()}}
  else if(page!=='home'){page='home';$('sub').hidden=true;$('desk').hidden=false;chrome()}
 }
})
;(async()=>{
 profile=await call('profile')
 historyPending=profile.hasHistory
 chrome()
 window.appReady=true
 window.refreshHoney?.(false)
 if(historyPending)restoreHistory()
 updatePermissions()
 if(!profile.setupDone)startWelcome().catch(e=>notify(e.message))
})().catch(e=>notify(e.message))
