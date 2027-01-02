'use strict'
// Serialize forced and passive checks. A more recent real read wins over preflight.
function permissionMonitor({mac,probe,system,now=Date.now,changed=()=>{}}){
 // A successful source read can outlive a stale host preflight. Only affects
 // the badge. A real refusal, revocation or a restriction wins immediately.
 const evidenceTTL=30000
 let pending,verifiedAt=-Infinity,attemptAt=-Infinity,revision=0,denied=false,last,hostBefore
 function observed(cmd,ok){
  if(!mac||!['list','capture','verify-screen'].includes(cmd))return
  revision++;verifiedAt=ok?now():-Infinity;denied=!ok
  if(!ok)attemptAt=-Infinity
  if(last&&last.screen!=='restricted'){
   const next={...last,screen:ok?'granted':'denied',detail:ok?'已验证窗口访问。':'无法读取窗口，请检查当前安装的轻点。'}
   if(last.screen!==next.screen){last=next;changed(next)}
  }
 }
 async function native(cmd,...args){
  try{const v=await probe(cmd,...args)
   if(cmd!=='verify-screen'||v.granted)observed(cmd,true)
   return v
  }catch(e){if(e.code==='SCREEN_DENIED')observed(cmd,false);throw e}
 }
 const status=k=>{try{return system.getMediaAccessStatus(k)}catch{return 'unknown'}}
 async function read(force){
  const start=revision,mic=status('microphone')
  if(!mac)return {mic,screen:'system',access:'system',detail:''}
  let raw={}
  try{raw=await probe('check')}catch{}
  const host=status('screen'),transition=host!==hostBefore
  let ax
  try{ax=system.isTrustedAccessibilityClient(false)}catch{}
  const access=raw.access==null?'unknown':raw.access?'granted':'denied'
  if(transition&&(host==='denied'||host==='not-determined'))verifiedAt=-Infinity
  hostBefore=host
  const conflict=host==='granted'&&(raw.screen!==true||denied)
  let screen='unknown',detail=''
  if(host==='restricted'){
   verifiedAt=-Infinity
   screen='restricted';detail='屏幕录制受到系统策略限制。'
  }else if(start===revision&&(force||(conflict&&(transition||now()-attemptAt>=2500)&&now()-verifiedAt>evidenceTTL))){
   attemptAt=now()
   try{
    const result=await probe('verify-screen')
    if(start===revision){
     screen=result.granted?'granted':'unknown'
     verifiedAt=result.granted?now():-Infinity
     if(result.granted)denied=false
     detail=result.granted?'已验证窗口访问，没有截取画面。':'暂时无法验证，请解锁电脑后重试。'
    }
   }catch(e){
    if(start===revision){
     verifiedAt=-Infinity
     if(e.code==='SCREEN_DENIED'){denied=true;screen='denied';detail=e.message}
     else detail='系统暂未返回结果，请稍后重新检测。'
    }
   }
  }else if(!denied&&now()-verifiedAt<=evidenceTTL){
   screen='granted';detail='已验证窗口访问。'
  }else if(host==='denied'){
   screen=raw.screen===true&&!denied?'unknown':'denied'
   if(screen==='unknown')detail='系统与组件状态不同，请点重新检测。'
  }else if(denied)screen='denied'
  else if(raw.screen===true)screen='granted'
  else if(host==='not-determined'&&raw.screen===false)screen='not-determined'
  if(start!==revision&&host!=='restricted'){screen=denied?'denied':'granted';detail=''}
  if(access==='unknown')detail+=' 暂未读到辅助功能状态。'
  if(access==='denied'&&ax)detail+=' 操作组件尚未获得权限，请重启轻点。'
  if((screen==='denied'||access==='denied')&&!detail)detail='若开关已开启，旧版的授权可能已失效。请移除旧条目并添加当前轻点。'
  last={mic,screen,access,detail:detail.trim()}
  return last
 }
 function refresh(force=false){
  if(pending&&(!force||pending.force))return pending.result
  const prev=pending?.result||Promise.resolve()
  const item={force}
  item.result=prev.catch(()=>{}).then(()=>read(force)).finally(()=>{if(pending===item)pending=null})
  pending=item;return item.result
 }
 return {native,refresh}
}
module.exports={permissionMonitor}
