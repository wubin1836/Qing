'use strict'
// Keep one recent frame locally at speech onset. Only the server's speech
// event opens the upload gate. Muting or losing the source clears the slot.
function onsetFrame(picture){
 let first=null,last=-Infinity
 function clear(){first=null}
 function sample(now,pcm,speaking){
  if(first&&now-first.time>=1400)clear()
  if(!speaking){
   if(!first&&now-last>=1000){
    let peaks=0
    for(let i=0;i<pcm.length;i+=4){
     if(Math.abs(pcm[i])>650&&++peaks>=12){first={time:now,image:picture()};break}
    }
   }
   return
  }
  if(now-last<1060)return
  last=now
  const image=first?.image||picture()
  clear()
  return image
 }
 return {sample,clear}
}

// Lower playback on two loud packets. A longer, varying, speech-like onset
// can stop local output without waiting for a network round-trip. Nothing
// here commits a turn, authorizes input or changes the server's VAD.
function localDucking(change,interrupt=()=>{}){
 let voiced=0,quiet=0,lowered=false,fired=false
 let span=0,voicedSamples=0,lo=Infinity,hi=0
 function clearSpan(){span=voicedSamples=hi=0;lo=Infinity}
 function set(value){
  if(value!==lowered){lowered=value;change(value)}
 }
 function reset(){voiced=quiet=0;fired=false;clearSpan();set(false)}
 function feed(pcm){
  let power=0,cross=0,positive=false,negative=false
  for(let i=0;i<pcm.length;i++){
   const x=pcm[i]
   power+=x*x
   if(x>120){if(negative)cross++;positive=true;negative=false}
   if(x< -120){if(positive)cross++;negative=true;positive=false}
  }
  if(power>pcm.length*560*560){
   quiet=0
   if(++voiced>=2)set(true)
   const energy=power/pcm.length,rate=cross*16000/pcm.length
   if(rate<80||rate>5000){clearSpan();return}
   if(rate<3300)voicedSamples+=pcm.length
   span+=pcm.length;lo=Math.min(lo,energy);hi=Math.max(hi,energy)
   if(!fired&&span>=2560&&voicedSamples>=2048&&hi>=lo*1.8){
    fired=true
    interrupt()
   }
   if(span>=6400)clearSpan()
  }else{
   voiced=0;clearSpan()
   quiet+=pcm.length;if(quiet>=10240)reset()
  }
 }
 return {feed,reset}
}
if(typeof module!=='undefined')module.exports={onsetFrame,localDucking}

// Keep the hot path to two pending IPC calls. During a resize Chromium can
// deliver multiple 32 ms frames together. Merge adjacent audio without
// reordering image boundaries. Never drain old speech after a pause or mute.
function audioOutbox(send,fail,clock=()=>performance.now()){
 let pending=0,stopped=false
 const queue=[]
 function clear(){queue.length=0}
 function stop(reason){
  if(stopped)return
  stopped=true;clear()
  if(reason)fail(reason)
 }
 function drain(){
  while(!stopped&&pending<2&&queue.length){
   const first=queue.shift()
   if(clock()-first.at>1400)return stop('连接积压，已停止共享。')
   let {pcm,jpeg}=first
   let count=1,size=pcm.length
   while(count<=queue.length&&queue[count-1].jpeg===undefined&&size+queue[count-1].pcm.length<=3200){
    size+=queue[count-1].pcm.length;count++
   }
   if(count>1){
    const block=new Int16Array(size)
    block.set(pcm)
    let offset=pcm.length
    while(--count){const next=queue.shift().pcm;block.set(next,offset);offset+=next.length}
    pcm=block
   }
   pending++
   try{
    send({pcm,jpeg}).then(()=>{pending--;drain()},e=>stop(e.message||'语音发送失败。'))
   }catch(e){stop(e.message||'语音发送失败。')}
  }
 }
 return {clear,stop,push(pcm,jpeg){
  if(stopped)return
  if(queue.length>=20)return stop('连接积压，已停止共享。')
  queue.push({pcm,jpeg,at:clock()});drain()
 }}
}
if(typeof module!=='undefined')module.exports.audioOutbox=audioOutbox
