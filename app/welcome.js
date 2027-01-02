'use strict'
// Passive checks never request capture. Explicit verification checks access without reading pixels.
const wizard=$('welcome')
let setupQueued=null,setupPage=0,setupState={},setupBusy=false,setupRead=false,setupRefresh,setupEpoch=0,setupKey='',screenRequested=false
const allowed=k=>setupState[k]==='granted'
function setupStatus(message){
 const s=$('setupStatus')
 if(s)s.textContent=message
}
function permissionRow(k,title,help,ic){
 const value=setupState[k],done=allowed(k),system=value==='system'
 const label=done?'已开启':system?'系统管理':!value?'检测中':value==='restricted'?'受限':k==='mic'&&value==='not-determined'?'启用语音':k==='screen'&&!screenRequested&&value==='unknown'?'验证':k==='screen'&&!screenRequested&&value==='not-determined'?'开启':'去设置'
 return `<div class="permitRow"><i>${icon(ic)}</i><div><strong>${title}</strong><p>${help}</p></div><button type="button" class="permit ${done?'granted':''}" data-setup="${k}" ${done||system||value==='restricted'||!value||setupBusy?'disabled':''}>${done?icon('check'):''}${label}</button></div>`
}
function paintSetup(){
 const mac=profile.mac,first=setupPage===0,ready=allowed('screen')&&allowed('access')
 const showAccess=mac&&first
 const keyboard=['CommandOrControl+Shift+Space','CommandOrControl+Shift+J','CommandOrControl+Shift+K','Alt+Space']
 const body=showAccess?`
  <div class="permitBox">
   ${permissionRow('screen','屏幕录制','读取你选定的窗口，识别文字和按钮。','scan')}
   ${permissionRow('access','辅助功能','确认后，轻点才能点击、滚动和输入。','mouse-pointer-click')}
  </div>
  <div class="dragHint" ${ready?'hidden':''}>
   <button draggable="true" title="拖动轻点到系统授权列表，也可以单击在访达中显示" id="appDrag" data-setup="showApp"><img draggable="false" src="logo.png" alt="">轻点</button>
   <p>当前版本 ${H(profile.version||"")}。开关已开却仍失败？<br>移除旧的轻点，再把左侧图标拖入权限列表。</p>
  </div>
  <p class="windowsNote" ${ready?'':'hidden'}>授权不会启动共享。只有选定窗口、刷新或检查操作时才读取画面。分享前请核对窗口内容。</p>
  <div class="setupFootnote"><button data-setup="refresh">重新检测</button><span>·</span><button data-setup="showApp">定位当前应用</button>${profile.packaged?'<span>·</span><button data-setup="copyBundle">复制应用路径</button>':''}<span>·</span><button data-setup="reopen">重启轻点</button></div>
 `:`
  ${mac?'':'<p class="windowsNote">普通权限的应用可直接试用。Windows 没有单独的辅助功能开关。受保护或管理员窗口可能无法操作。</p>'}
  <div class="permitBox">
   ${permissionRow('mic','麦克风 · 可选','普通输入在本机转写。实时通话会将语音发给 AI-HIVE。','mic')}
   <div class="permitRow"><i>${icon('keyboard')}</i><div><strong>快速唤起</strong><p>在其他软件里呼出轻点。</p></div>
   <select id="setupKey" aria-label="悬浮窗快捷键">${!setupKey?'<option value="">稍后设置</option>':''}${keyboard.map(k=>`<option value="${k}" ${setupKey===k?'selected':''}>${H(short(k))}</option>`).join('')}</select></div>
  </div>
  <div class="tryHint">${icon('sparkles')}<p>在工作台点「开始前检查」，绑定 AI-HIVE。<br>打开「实时对话」可选「边聊边做」。</p></div>`
 const title=showAccess?(ready?'这两项权限已就绪':'让轻点看得见，也点得动'):mac?'用你喜欢的方式叫我':'欢迎使用轻点'
 const sub=showAccess?'只看你选的窗口，确认后才操作。按 Esc 可停止。':'可以直接打字，也可以选择语音输入。'
 wizard.innerHTML=`<div class="setupTop"><div><img src="qing.png" alt="">轻点 <em>Qing</em></div><span>${mac?(first?'1 / 2':'2 / 2'):'Windows'}</span></div>
 <div class="setupBody"><h2 id="setupTitle">${title}</h2><p class="setupSub">${sub}</p>
 <div class="setupModes"><span>问一问<b>只回答，不动电脑</b></span><span>指给我<b>圈出位置，你来点</b></span><span>帮我做<b>确认后，替你操作</b></span></div>
 ${body}
 <div class="setupStatus" id="setupStatus" role="status"></div>
 <div class="setupActions">
 <button class="quiet" data-setup="${mac&&!first?'back':'skip'}">${mac&&!first?'上一步':'稍后设置'}</button>
 <button class="main" data-setup="${showAccess?'next':'finish'}" ${setupBusy?'disabled':''}>${showAccess?(ready?'继续':'下一步'):'开始使用'}${icon('arrow-right')}</button>
 </div></div>`
 if($('setupKey'))$('setupKey').onchange=()=>{setupKey=$('setupKey').value}
 if($('appDrag'))$('appDrag').ondragstart=e=>{e.preventDefault();call('dragApp').catch(()=>setupStatus('请单击图标，在访达中定位轻点后拖入。'))}
 if(showAccess&&setupState.detail)setupStatus(setupState.detail)
 else if(showAccess&&screenRequested&&!allowed('screen'))setupStatus('如系统提示退出并重新打开，请先保存手头的任务。')
}
async function checkSetup(force=false){
 if(!wizard.open||setupBusy)return
 if(setupRead){setupQueued=!!(force||setupQueued);return}
 setupRead=true
 const n=setupEpoch
 try{
  const status=await call('permissions',force&&profile.mac&&setupPage===0)
  if(n!==setupEpoch||!wizard.open)return
  const changed=Object.keys(status).some(k=>setupState[k]!==status[k])
  setupState=status
  if(changed)paintSetup()
  if(force||(changed&&status.detail))setupStatus(status.detail||'已重新检测。权限开关由系统管理。')
 }catch{if(n===setupEpoch)setupStatus('暂时无法检查权限。可以稍后再试。')}
 finally{if(n===setupEpoch){
  setupRead=false
  if(setupQueued!=null){const flag=setupQueued;setupQueued=null;void checkSetup(flag)}
 }}
}
async function startWelcome(){
 if(phase||wizard.open)return
 if(isCompact)await call('compact',false)
 if(modal.open)modal.close()
 await call('setupOn')
 setupEpoch++;setupRead=false;setupBusy=false;setupPage=profile.mac?0:1
 setupQueued=null;screenRequested=false;setupState={};setupKey=profile.accelerator
 paintSetup();wizard.showModal()
 await checkSetup()
}
async function finishSetup(skip=false){
 if(setupBusy)return
 setupBusy=true
 try{
  profile=await call('finishSetup',skip?null:setupKey)
  setupEpoch++;clearTimeout(setupRefresh);wizard.close()
  chrome()
  if(page==='settings')settings()
  updatePermissions()
  if(page==='home')task.focus()
  const retry=thread.querySelector('[data-do="resume"]')
  if(!skip&&page==='home'&&retry&&allowed('screen'))await resumeLaunch(retry).catch(e=>notify(e.message))
  if(skip)notify('随时可从「偏好设置 → 权限向导」继续。')
 }catch(e){setupStatus(e.message)}
 finally{setupBusy=false}
}
async function setupAction(k){
 if(setupBusy)return
 if(k==='finish'||k==='skip')return finishSetup(k==='skip')
 if(k==='next'||k==='back'){setupPage=k==='next'?1:0;paintSetup();return checkSetup()}
 if(k==='refresh'||k==='screen'&&setupState.screen==='unknown'&&!screenRequested){screenRequested=true;return checkSetup(true)}
 if(k==='showApp')return call('showApp')
 if(k==='copyBundle'){
  const copied=await call('copyBundle')
  setupStatus(copied?'已复制。在系统权限列表点「+」，按 ⇧⌘G 粘贴路径，选择当前轻点。':'请点「定位当前应用」查看安装位置。')
  return
 }
 if(k==='reopen'){setupStatus('重新打开会结束本次会话，未发送的草稿会丢失。');$('setupStatus').insertAdjacentHTML('beforeend',' <button data-setup="confirmRestart">确认重启</button>');return}
 if(k==='confirmRestart')return call('reopen')
 if(!['screen','access','mic'].includes(k)||allowed(k))return
 setupBusy=true
 try{
  if(k==='screen'&&!screenRequested&&setupState[k]==='not-determined'){
    screenRequested=true
    await call('requestScreen')
  }else if(k==='mic'&&profile.mac&&setupState.mic==='not-determined'){
    await call('mic')
  }else await call('open',k)
 }finally{
  setupBusy=false
  if(wizard.open){paintSetup();await checkSetup()}
 }
}
wizard.addEventListener('click',e=>{
 const b=e.target.closest('[data-setup]')
 if(b&&!b.disabled)setupAction(b.dataset.setup).catch(()=>setupStatus('请在系统的隐私设置中检查轻点权限。'))
})
wizard.addEventListener('cancel',e=>{e.preventDefault();finishSetup(true)})
let permissionStamp=0
async function updatePermissions(state){
 if(!profile?.mac){$('readyState').hidden=true;return}
 const ticket=++permissionStamp
 const data=state?.screen?state:await call('permissions').catch(()=>({}))
 if(ticket!==permissionStamp)return
 const ready=data.screen==='granted'&&data.access==='granted'
 const text=ready?'电脑操作已就绪':data.screen==='unknown'||data.access==='unknown'?'重新检测权限':data.screen==='restricted'?'录屏受限':data.access==='granted'?'检查屏幕录制':data.screen==='granted'?'检查辅助功能':'检查权限'
 const button=$('readyState')
 button.classList.toggle('ok',ready)
 button.innerHTML='<span></span>'+text
 button.title=data.detail||'打开权限向导，重新检测和辅助功能'
}
let wakeTimer,settleTimer
window.light.on((name,value)=>{if(name==='permissions'&&profile&&!wizard.open)updatePermissions(value)})
function wakePermissions(){
 clearTimeout(setupRefresh);clearTimeout(wakeTimer);clearTimeout(settleTimer)
 const run=()=>{if(!profile||document.hidden)return
   if(wizard.open)checkSetup()
   else updatePermissions()
 }
 setupRefresh=setTimeout(run,160)
 wakeTimer=setTimeout(run,1400)
 settleTimer=setTimeout(()=>{if(wizard.open&&(!allowed('screen')||!allowed('access')))run()},3200)
}
window.addEventListener('focus',wakePermissions)
document.addEventListener('visibilitychange',wakePermissions)
