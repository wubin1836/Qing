'use strict'
function installDrive(r){
 const box=$('sightBox')
 box.classList.add('driving')
 box.querySelector('.sightActions').insertAdjacentHTML('beforebegin',`
  <section id="drivePanel" aria-label="窗口操作">
   <div class="driveStatus"><i></i><b id="driveLabel" role="status">正在连接所选窗口…</b>
    <button class="primary" id="driveApprove" hidden>确认这一步</button>
    <button id="driveStop" disabled>停止操作</button></div>
   <div class="driveCommand"><input id="driveText" disabled maxlength="220" autocomplete="off" placeholder="说出指令，或在这里输入" aria-label="窗口操作指令">
    <button id="driveSend" disabled>执行</button></div>
  </section>`)
 const input=$('driveText'),ok=$('driveApprove'),stop=$('driveStop'),send=$('driveSend'),panel=$('drivePanel'),label=$('driveLabel')
 const marker=document.createElement('div')
 marker.id='drivePin';marker.hidden=true
 box.querySelector('.sightView').append(marker)
 let token
 const command=r.driveControl=async(action,args={})=>{
  if(!r.id||r!==activeSight)return
  try{
   const result=await call('driveCommand',{id:r.id,action,...args})
   if(!result&&activeSight===r&&action==='approve')label.textContent='确认已过期，请重新下达指令。'
   return result
  }catch{if(r===activeSight)stopSight('操作连接已关闭。')}
 }
 function enable(value){input.disabled=send.disabled=stop.disabled=!value}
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
  raster.width=Math.round(f.displayWidth*scale);raster.height=Math.round(f.displayHeight*scale)
  raster.getContext('2d',{alpha:false}).drawImage(f,0,0,raster.width,raster.height)
  const base64=raster.toDataURL('image/jpeg',.84).split(',')[1]
  command('frame',{frame:{nonce,base64,width:raster.width,height:raster.height}})
 }
 r.driveEvent=e=>{
  if(e.state==='frame'){requested=e.nonce;return}
  requested=null
  panel.dataset.state=e.state
  label.textContent=e.label
  label.title=e.label
  if(e.task)input.placeholder='上一条 · '+e.task
  token=e.token
  ok.hidden=marker.hidden=!token
  enable($('liveMute').getAttribute('aria-pressed')!=='true')
  if(!token)return
  const c=$('sightCanvas'),scale=Math.min(c.clientWidth/c.width,c.clientHeight/c.height)
  marker.style.left=(c.offsetLeft+c.clientWidth/2+(e.x-.5)*scale*c.width)+'px'
  marker.style.top=(c.offsetTop+c.clientHeight/2+(e.y-.5)*scale*c.height)+'px'
 }
 ok.onclick=()=>{if(token){ok.hidden=marker.hidden=true;command('approve',{token});token=null}}
 stop.onclick=()=>command('pause')
 send.onclick=async()=>{
  const text=input.value.trim()
  if(text&&await command('submit',{text})&&input.value.trim()===text)input.value=''
 }
 input.onkeydown=e=>{
  if(e.key==='Escape')return
  e.stopPropagation()
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();send.click()}
 }
}
