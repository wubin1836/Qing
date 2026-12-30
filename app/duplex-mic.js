'use strict'
// A render quantum is typically 128 samples. Ship 64 ms packets off the UI thread.
class DuplexMic extends AudioWorkletProcessor{
 constructor(){
  super()
  this.frame=new Int16Array(1024);this.n=0
 }
 process(inputs){
  const data=inputs[0]?.[0]
  if(data)for(const s of data){
   this.frame[this.n++]=Math.round(Math.max(-1,Math.min(1,s))*32767)
   if(this.n===this.frame.length){
    this.port.postMessage(this.frame,[this.frame.buffer])
    this.frame=new Int16Array(1024);this.n=0
   }
  }
  return true
 }
}
registerProcessor('qing-duplex-mic',DuplexMic)
