'use strict'
// 16 kHz mono. Keep a short lead-in so the first syllable survives onset detection.
// Do not start ASR or issue any actions here. Only the owner may act on these signals.
function localEar(){
 const rate=16000,block=512
 let floor=.001,heard=0,quiet=0,total=0,started=false,finished=false
 const frames=[]
 function push(frame){
  if(finished||!frame.length)return {}
  const count=frame.length
  let sum=0
  for(let i=0;i<count;i++)sum+=frame[i]*frame[i]
  const level=Math.sqrt(sum/count)
  const gate=Math.max(.0075,Math.min(.032,floor*3))
  const active=level>(started?gate*.68:gate)
  if(!started&&!active)floor+=.08*(level-floor)
  heard=active?heard+count:0
  quiet=active?0:quiet+count
  frames.push(frame.slice())
  total+=count
  if(!started){
   while(total-frames[0].length>=rate*.48)total-=frames.shift().length
   if(heard<rate*.096)return {}
   started=true
   return {onset:true}
  }
  if(quiet<rate*.60&&total<rate*10)return {}
  const pcm=new Float32Array(total)
  let offset=0
  for(const piece of frames){pcm.set(piece,offset);offset+=piece.length}
  frames.length=0;finished=true
  return {pcm}
 }
 return {block,rate,push,clear(){finished=true;frames.length=0}}
}
if(typeof module!=='undefined')module.exports={localEar}
