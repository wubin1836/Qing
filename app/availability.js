'use strict'
;(()=>{
 let service={kind:'idle'},timer,revision=0,checking=false,cache='',lastTry=0
 const bar=$('notice')
 function block(){return service.kind==='balance'||service.until>Date.now()}
 window.hiveBlocked=block
 function render(){
    clearTimeout(timer);paintHoney()
    const wait=Math.max(0,Math.ceil(((service.until||0)-Date.now())/1000))
    bar.hidden=!block()
    if(!bar.hidden){
      const msg=service.kind==='balance'?'蜂巢余额不足，云端已暂停。仍能本地提取文字、定位和滚动。':
        service.kind==='limit'?'AI-HIVE 限流中，本机功能可继续使用。':service.message
      const html=icon('circle-alert')+'<span>'+H(msg)+(wait?' <b data-countdown></b> 秒后可手动重试。':'')+'</span>'+(wait?'':btn('wallet',checking?'检查中…':'重新检查','','link'))+(service.kind==='balance'?btn('topup','立即充值','','link'):btn('settings','连接设置','','link'))
      // Keep focused controls in place while the countdown updates.
      if(cache!==html){cache=html;bar.innerHTML=html}
      if(wait)bar.querySelector('[data-countdown]').textContent=wait
      else bar.querySelector('[data-do=wallet]').disabled=checking
    }
    if(wait)timer=setTimeout(render,Math.min(1000,Math.max(50,service.until-Date.now()-(wait-1)*1000+10)))
    if(profile){
      $('send').disabled=false
      if(!phase)$('send').title=block()?'云端暂不可用，本机操作仍可使用':'发送指令'
    }
 }
 function paintHoney(){
  if(!profile)return
  const connected=profile.connected[profile.provider],can=connected&&profile.provider==='api'
  const el=$('amount'),raw=service.balanceMicros,depleted=service.kind==='balance'
  let text=connected?'余额需绑定 API':'蜂蜜 · 未连接'
  if(can){
   if(raw!=null){
    const n=BigInt(raw),abs=n<0n?-n:n,frac=String(abs%1000000n).padStart(6,'0').replace(/0+$/,'')
    text=(n<0n?'-':'')+(abs/1000000n).toLocaleString('zh-CN')+(frac?'.'+frac:'')+' 蜂蜜'
   }else text=checking?'正在查余额…':depleted?'蜂蜜不足':'余额待刷新'
  }
  el.textContent=text
  el.title=can&&service.checkedAt?'更新于 '+new Date(service.checkedAt).toLocaleString('zh-CN'):''
  $('refill').hidden=!connected||!depleted
  $('refreshWallet').hidden=!can
  $('refreshWallet').disabled=checking
 }
 window.refreshHoney=async manual=>{
  paintHoney()
  if(!profile||profile.provider!=='api'||!profile.connected.api||checking||profile.qa&&!manual)return
  if(!manual&&Date.now()-Math.max(lastTry,service.checkedAt||0)<90000)return
  lastTry=Date.now()
  const start=revision
  checking=true;render()
  try{const v=await call('recheck');if(start===revision)service=v}
  catch(e){if(manual)notify(e.message)}
  finally{checking=false;render()}
 }
 window.addEventListener('focus',()=>window.refreshHoney(false))
 window.light.on((name)=>{if(name==='account'){revision++;lastTry=0;service={kind:'idle'};render();setTimeout(()=>window.refreshHoney(false),650)}})
 setInterval(()=>{if(!document.hidden)window.refreshHoney(false)},180000)
 window.updateStatus=render
 window.light.on((name,data)=>{
   if(name==='availability'){revision++;service=data;render()}
   if(name==='bindWarning')notify('系统加密不可用，本次密钥仅在当前进程有效。')
 })
 window.light.invoke('availability').then(v=>{if(!revision){service=v;render()}}).catch(()=>{})
 bar.addEventListener('click',async e=>{
   const b=e.target.closest('[data-do="wallet"]');if(!b||checking)return
   const start=revision
   checking=true;render()
   try{
     const result=await call('recheck')
     if(start===revision){revision++;service=result}
     if(!block())notify('连接检查通过')
   }catch(e){notify(e.message)}
   finally{checking=false;render()}
 })
 new MutationObserver(render).observe($('modeToggle'),{childList:true})
})()
