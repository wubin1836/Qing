'use strict'
// A tiny optical flow estimator for UI motion. Only luminance histories are retained.
// Uniform, ambiguous or transitioning views may never establish an action target.
function videoObserver(width=112,height=80){
 // Ignore the title, side rails and border. A cursor or a single divider alone
 // must not make a blank/protected window look like a stable document.
 const mx=Math.ceil(width*.12),my=Math.ceil(height*.15),cw=width-2*mx,ch=height-2*my
 const patches=new Uint8Array(9)
 function hasDetail(y){
  patches.fill(0)
  let rows=0,cols=0,rich=0,left=cw,right=-1,top=ch
  for(let r=0;r<ch;r++){
   const row=Math.floor(3*r/ch)
   for(let x=0,i=(r+my)*width+mx;x<cw;x++,i++){
    if(Math.abs(y[i]-y[i-1])<20&&Math.abs(y[i]-y[i-width])<20)continue
    const col=Math.floor(3*x/cw),patch=3*row+col
    if(patches[patch]<8&&++patches[patch]===8){
     rows|=1<<row;cols|=1<<col;rich++
    }
    // A single small icon can straddle four tiles at a grid intersection.
    top=Math.min(top,r);left=Math.min(left,x);right=Math.max(right,x)
    if(rich>=3&&(rows&(rows-1))&&(cols&(cols-1))&&right-left>=cw*.22&&r-top>=ch*.22)return true
   }
  }
  return false
 }
 let before,stamp=-1,stableSince=null,confidence=0,previous='',events=0,epoch=0
 function clear(){before=null;stamp=-1;stableSince=null;confidence=0;previous='';epoch++}
 function feed(y,at){
  const result=(state,delta=0)=>({state,epoch,delta,at,seq:++events,stableMs:stableSince===null?0:at-stableSince})
  if(!Number.isFinite(at)||at<0||at<stamp){
   const lastStamp=stamp;clear();stamp=lastStamp
   return result('invalid')
  }
  if(!(y instanceof Uint8Array)||y.length!==width*height||!hasDetail(y)){
   clear();stamp=at;return result('unavailable')
  }
  if(at===stamp){
   if(before&&before.every((value,i)=>value===y[i]))return null
   clear();stamp=at;return result('invalid')
  }
  if(stamp>=0&&at-stamp>250)clear()
  const last=before;before=new Uint8Array(y);stamp=at
  if(!last)return result('initial')
  let changed=0
  for(let i=0;i<y.length;i++)if(Math.abs(y[i]-last[i])>16)changed++
  if(changed/y.length<.006){
   stableSince??=at;previous='';confidence=0
   return result(at-stableSince>=115?'settled':'settling')
  }
  stableSince=null;epoch++
  let best=Infinity,second=Infinity,offset=0,origin
  // Signed displacement across two successive video frames, ignoring fixed chrome.
  for(let dy=-10;dy<=10;dy++){
   let score=0
   for(let row=14;row<height-11;row+=2){
    for(let x=7;x<width-7;x+=2){
     const i=row*width+x
     score+=Math.min(90,Math.abs(y[i]-last[i+dy*width]))
    }
   }
   if(!dy)origin=score
   if(score<best){second=best;best=score;offset=dy}else second=Math.min(score,second)
  }
  const dir=offset&&best<origin*.66&&best<second*.90?(offset>0?'scroll-down':'scroll-up'):'transition'
  confidence=dir===previous?confidence+1:1;previous=dir
  return result(confidence>=2?dir:'transition',offset)
 }
 return {feed,clear}
}
// The read-only, change-triggered mode can compare two distinct frames on
// slow tracks. It never claims the motion observer has settled for an action.
function sightCadence(loop=false){
 const observer=videoObserver()
 let prior,seenAt,stamp,encoded,encodedAt,sent
 function reset(){
  observer.clear();prior=encoded=seenAt=encodedAt=undefined
 }
 function expired(now){return seenAt!==undefined&&now-seenAt>1500}
 function different(a,b,threshold,fraction){
  if(!a||!b)return true
  let n=0
  for(let i=0;i<a.length;i++)if(Math.abs(a[i]-b[i])>threshold&&++n>=a.length*fraction)return true
  return false
 }
 function feed(pixels,at,ts){
  if(!Number.isSafeInteger(ts)||ts<stamp||at<seenAt)return {state:'invalid'}
  if(ts===stamp){
   if(!prior||prior.every((p,i)=>p===pixels[i]))return null
   return {state:'invalid'}
  }
  const gap=at-seenAt,mediaGap=(ts-stamp)/1000
  const flush=expired(at)||mediaGap>1500
  if(flush)reset()
  else if(mediaGap>250&&gap<=250)observer.clear()
  stamp=ts
  const event=observer.feed(pixels,at)
  if(!event||event.state==='invalid')return event
  if(event.state==='unavailable'){
   reset()
   return {state:'unavailable',flush:true}
  }
  const pair=loop&&prior&&gap>250&&mediaGap>250&&!different(prior,pixels,16,.006)
  const confirmed=event.state==='settled'||!!pair
  const changed=different(sent,pixels,18,.018)
  const sample=(!encoded||at-encodedAt>=360||confirmed)&&different(encoded,pixels,16,.006)
  prior=pixels.slice();seenAt=at
  if(sample){encoded=prior;encodedAt=at}
  return {state:pair?'matched':event.state,confirmed,changed,sample,flush}
 }
 return {feed,reset,expired,markSent(){sent=prior}}
}
function rasterScale(w,h,nextW,nextH){
 return (w*2===nextW&&h*2===nextH)||(w===nextW*2&&h===nextH*2)
}
if(typeof module!=='undefined')module.exports={videoObserver,sightCadence,rasterScale}
