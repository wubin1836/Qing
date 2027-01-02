'use strict'
// Local checks never open a stream or authenticate to a model. Only an explicit
// test dials AI-HIVE, and a window always requires its own consent screen.
function readinessState(profile,permissions){
 const row=(name,state,note)=>({name,state,note})
 const rows=[row('AI-HIVE API',profile.realtime?'ok':'missing',profile.realtime?'已配置 · 可测试实时连接':'绑定自己的 API 密钥')]
 const mic=permissions?.mic
 rows.push(row('麦克风',mic==='granted'?'ok':['restricted','denied'].includes(mic)?'missing':'pending',
  mic==='granted'?'已允许':mic==='restricted'?'受系统限制':mic==='denied'?'请在系统设置中允许':'开始语音时按系统提示确认'))
 if(profile.mac){
  for(const [key,label] of [['screen','屏幕录制'],['access','辅助功能']]){
   const value=permissions?.[key]
   const state=value==='granted'?'ok':value==='unknown'||!value?'pending':'missing'
   rows.push(row(label,state,state==='ok'?'已允许':state==='pending'?'请在权限向导重新检测':value==='restricted'?'受系统限制':'请为当前轻点开启权限'))
  }
 }else rows.push(row('窗口操作','pending','支持普通窗口 · 请避开管理员窗口'))
 rows.push(row('语音识别资源',profile.speech?'ok':'missing',profile.speech?'资源已安装':'请重新解压完整安装包'))
 return {rows,canVoice:profile.realtime&&rows[1].state!=='missing',
  canDrive:!rows.some(r=>r.state==='missing')&&(!profile.mac||['screen','access'].every(k=>permissions?.[k]==='granted'))}
}
if(typeof module!=='undefined')module.exports={readinessState}

async function showReadiness(){
 if(phase||plan||liveRoute||activeSight||recording||Intake.has()||window.artActive?.())return notify('请先结束当前任务或清空附件。')
 if(isCompact)await call('compact',false)
 dialog('开始前检查',`<section id="launchCheck">
  <p>先看权限和账号状态。检查不会打开麦克风、录制画面或控制电脑。</p>
  <div id="launchList" aria-live="polite">正在检查…</div>
  <div id="launchNote" role="status"></div>
  <div class="checkLinks"><button id="checkAccount" class="link"></button><button data-do="welcome" class="link">权限向导</button><button id="checkAgain" class="link">重新检查</button></div>
  <div class="checkGo"><button class="secondary" id="checkTalk">实时对话</button><button class="primary" id="checkDrive">选窗口，边聊边做</button></div>
 </section>`)
 const list=$('launchList'),msg=$('launchNote'),voice=$('checkTalk'),drive=$('checkDrive'),account=$('checkAccount'),again=$('checkAgain')
 const current=()=>modal.open&&$('launchList')===list
 account.textContent=profile.realtime?'测试实时连接':'绑定 AI-HIVE'
 let local,testing=false
 function render(status){
  local=readinessState(profile,status)
  list.innerHTML=local.rows.map(r=>`<div data-state="${r.state}"><strong>${r.name}</strong><span>${r.note}</span></div>`).join('')
  voice.disabled=!local.canVoice||testing
  drive.disabled=!local.canDrive||testing
  again.disabled=account.disabled=testing
 }
 async function refresh(){
  if(testing)return
  again.disabled=voice.disabled=drive.disabled=account.disabled=true
  try{
   const data=await call('permissions')
   if(!current())return
   render(data)
   msg.textContent=!profile.realtime?'语音和窗口理解使用你自己的 AI-HIVE 账号。':local.canDrive?'选好窗口后，还需确认「允许操作并开始」。':local.canVoice?'可以先聊语音。要操作窗口，请先完成上面的检查。':'请先处理未就绪的项目。'
  }catch{if(current()){render({});msg.textContent='暂时无法读取系统状态，请重新检查。'}}
 }
 again.onclick=refresh
 account.onclick=async()=>{
  if(!profile.realtime)return duplexSettings()
  if(testing)return
  const start=performance.now()
  testing=true
  again.disabled=account.disabled=voice.disabled=drive.disabled=true
  msg.textContent='正在连接 AI-HIVE 实时模型…'
  try{
   await call('checkRealtime')
   if(current())msg.textContent='实时连接成功 · 建连 '+((performance.now()-start)/1000).toFixed(1)+' 秒。未发送声音或画面。'
  }catch(e){if(current())msg.textContent=e.message}
  finally{
   testing=false
   if(current()){
    again.disabled=account.disabled=false
    voice.disabled=!local.canVoice
    drive.disabled=!local.canDrive
   }
  }
 }
 voice.onclick=()=>showDuplex()
 drive.onclick=()=>windows('duplex',true)
 await refresh()
}
