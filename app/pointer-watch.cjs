'use strict'
// Native dispatch may include starting PowerShell, loading UI Automation and checking
// the foreground window. Limit the allowance to a single expected destination.
function pointerWatch(origin,now=Date.now){
 let target
 return {
  begin(point){
   const entry=target={x:point.x,y:point.y,until:now()+16000}
   return success=>{
    if(target!==entry)return
    if(success)entry.until=now()+250
    else target=null
   }
  },
  takeover(pos){
   if(target&&now()<=target.until&&Math.hypot(pos.x-target.x,pos.y-target.y)<7){
    origin=pos;target=null;return false
   }
   if(Math.hypot(pos.x-origin.x,pos.y-origin.y)<34)return false
   target=null;return true
  }
 }
}
module.exports={pointerWatch}
