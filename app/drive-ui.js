'use strict'
// Only count actions and observed window changes. Never retain labels or typed text.
function driveReceipt(){
 let attempts=0,changes=0,step=0,total=0,waiting=false
 return {
  update(e){
   if(e.state==='understood'){step=0;total=e.total||0;waiting=false}
   if(e.state==='applying'){attempts++;waiting=true}
   if(e.state==='observed'&&waiting){changes++;step=e.step;waiting=false}
   if(['stopped','idle','listening'].includes(e.state))waiting=false
   if(e.state==='review'||!total)return ''
   return '已核对 '+step+' / '+total
  },
  summary(){
   if(!attempts)return ''
   return '本次已核对 '+changes+' 步画面变化'+(changes<attempts?'，另有 '+(attempts-changes)+' 步未核实，请检查原窗口。':'。')
  }
 }
}
if(typeof module!=='undefined')module.exports={driveReceipt}
function installDrive(r){
 r.receipt=driveReceipt()
 const box=$('sightBox')
 box.classList.add('driving')
 box.querySelector('.sightActions').insertAdjacentHTML('beforebegin',`
  <section id="drivePanel" aria-label="窗口操作">
   <div class="driveStatus"><i></i><b id="driveLabel" role="status">正在连接所选窗口…</b>
    <span id="driveCount" hidden></span><button class="primary" id="driveApprove" hidden>确认这一步</button>
    <button id="driveStop" title="取消本次操作和回复，保持通话" disabled>停止操作</button></div>
   <div class="driveCommand"><input id="driveText" disabled maxlength="220" autocomplete="off" placeholder="说出指令，或在这里输入" aria-label="窗口操作指令">
    <button id="driveSend" disabled>执行</button></div>
  </section>`)
 const input=$('driveText'),ok=$('driveApprove'),stop=$('driveStop'),send=$('driveSend'),panel=$('drivePanel'),label=$('driveLabel')
 const marker=document.createElement('div')
 marker.id='drivePin';marker.hidden=true
 box.querySelector('.sightView').append(marker)
 let token,expiry,submitting=false,enabled=false
 const forgetApproval=()=>{
  clearInterval(expiry);token=null
  ok.hidden=marker.hidden=true
 }
 r.disposeDrive=()=>{requested=null;forgetApproval()}
 const command=r.driveControl=async(action,args={})=>{
  if(!r.id||r!==activeSight)return
  try{
   const result=await call('driveCommand',{id:r.id,action,...args})
   if(!result&&activeSight===r&&action==='approve')label.textContent='确认已过期，请重新下达指令。'
   return result
  }catch{if(r===activeSight)stopSight('操作连接已关闭。')}
 }
 function enable(value){
  enabled=value
  input.disabled=stop.disabled=!value
  send.disabled=!value||submitting
 }
 r.driveReady=()=>{enable(true);label.textContent='等你下达指令'}
 // At most one requested raster. Encode from the next live VideoFrame at
 // native aspect ratio. Avoid JPEG work on all other local video frames.
 const raster=document.createElement('canvas')
 let requested
 r.driveFrame=f=>{
  if(!requested||r.paused||r.track.muted||r.track.readyState!=='live')return
  const nonce=requested
  requested=null
  const scale=Math.min(1,1440/Math.max(f.displayWidth,f.displayHeight))
  const w=Math.round(f.displayWidth*scale),h=Math.round(f.displayHeight*scale)
  if(raster.width!==w)raster.width=w
  if(raster.height!==h)raster.height=h
  raster.getContext('2d',{alpha:false}).drawImage(f,0,0,raster.width,raster.height)
  const base64=raster.toDataURL('image/jpeg',.84).split(',')[1]
  command('frame',{frame:{nonce,base64,width:raster.width,height:raster.height}})
 }
 r.driveEvent=e=>{
  if(e.state==='frame'){requested=e.nonce;return}
  requested=null
  const count=$('driveCount')
  count.textContent=r.receipt.update(e)
  count.hidden=!count.textContent
  panel.dataset.state=e.state
  label.textContent=e.label
  label.title=e.label
  if(e.task)input.placeholder='上一条 · '+e.task
  forgetApproval()
  token=e.token
  ok.hidden=marker.hidden=!token
  enable($('liveMute').getAttribute('aria-pressed')!=='true')
  if(!token)return
  const until=performance.now()+15000
  function countdown(){
   if(!panel.isConnected||activeSight!==r)return forgetApproval()
   const seconds=Math.ceil((until-performance.now())/1000)
   if(seconds<=0){forgetApproval();return}
   ok.textContent='确认 · '+seconds+'s'
  }
  expiry=setInterval(countdown,250)
  countdown()
  const c=$('sightCanvas'),scale=Math.min(c.clientWidth/c.width,c.clientHeight/c.height)
  marker.style.left=(c.offsetLeft+c.clientWidth/2+(e.x-.5)*scale*c.width)+'px'
  marker.style.top=(c.offsetTop+c.clientHeight/2+(e.y-.5)*scale*c.height)+'px'
 }
 ok.onclick=()=>{if(token){const id=token;forgetApproval();command('approve',{token:id})}}
 stop.onclick=()=>{forgetApproval();r.cutDriveVoice?.(true);command('pause')}
 send.onclick=async()=>{
  const text=input.value.trim()
  if(!text||!enabled||submitting)return
  submitting=send.disabled=true
  forgetApproval()
  try{
   if(await command('submit',{text})){
    if(input.value.trim()===text)input.value=''
   }else if(activeSight===r)label.textContent='未执行，先确认语音未静音且画面已恢复。'
  }finally{submitting=false;send.disabled=!enabled}
 }
 input.onkeydown=e=>{
  if(e.key==='Escape')return
  e.stopPropagation()
  if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();if(!e.repeat)send.click()}
 }
}
