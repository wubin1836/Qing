'use strict'
const path=require('node:path')
const {spokenCalculation}=require('./work.js')
let recognizer,literal
function prepare(dir){
  if(recognizer)return
  recognizer=createRecognizer(dir,false)
}
function createRecognizer(dir,raw){
  const sherpa=require(path.resolve(dir,'sherpa-onnx-node'))
  return new sherpa.OfflineRecognizer({
    featConfig:{sampleRate:16000,featureDim:80},
    modelConfig:{senseVoice:{model:path.join(dir,'speech/model.int8.onnx'),language:raw?'zh':'auto',useInverseTextNormalization:raw?0:1},tokens:path.join(dir,'speech/tokens.txt'),numThreads:3,provider:'cpu',debug:0}
  })
}
function read(engine,samples){
  const stream=engine.createStream()
  stream.acceptWaveform({sampleRate:16000,samples})
  engine.decode(stream)
  const result=engine.getResult(stream)
  return result.text.replace(/<\|[^|]+\|>/g,'').trim()
}
// SenseVoice's automatic digit formatting can drop zeroes or split 十 into
// the digit 1. For Mandarin arithmetic preserve the literal spoken numbers.
// Only the initial dictation is handled here. Never execute or edit a job.
function decode(dir,samples){
  prepare(dir)
  const text=read(recognizer,samples)
  const first=spokenCalculation(text)
  if(!first||!/[乘除加减]/.test(text))return text
  literal??=createRecognizer(dir,true)
  const words=read(literal,samples)
  const second=spokenCalculation(words)
  if(!second)throw Error('未能复核算式，请手动核对数字。')
  if(first.expression===second.expression)return text
  const a=require('./routes.js').parse(text),b=require('./routes.js').parse(words)
  if(a?.kind!=='calc'||b?.kind!=='calc'||a.dest.join()!==b.dest.join()||
      !/[零一二三四五六七八九十百千两]/.test(words)||first.expression.match(/[+*/-]/)?.[0]!==second.expression.match(/[+*/-]/)?.[0])
    throw Error('两次数值不同，请手动核对算式。')
  return words
}
if(process.parentPort)process.parentPort.on('message',e=>{
  if(e.data.prepare){
    try{prepare(e.data.dir)}catch{} // Decode will retry and return a readable error.
    return
  }
  try{process.parentPort.postMessage({text:decode(e.data.dir,new Float32Array(e.data.samples))})}
  catch {process.parentPort.postMessage({error:'语音引擎不能启动，请检查本地模型文件'})}
})
module.exports={decode}
