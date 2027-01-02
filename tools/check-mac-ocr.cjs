'use strict'
// Exercise both native readers on public synthetic tables only. No screen
// recording, Accessibility permission, sign-in, or configured user profile.
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const os=require('node:os')
const {makeNative}=require('../app/session.cjs')
async function verify(){
 assert.equal(process.platform,'darwin')
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'qing-read-'))
 const controller=new AbortController()
 try{
  fs.symlinkSync(path.resolve(__dirname,'../build/native/Agent-'+process.arch),path.join(folder,'Window'))
  const native=makeNative(folder)
  const frames=['shop','shop-en'].map(k=>fs.readFileSync(path.join(__dirname,'../website/assets/'+k+'.jpg'),'base64'))
  const read=async live=>{
   const results=[]
   for(const base64 of frames){
    const start=performance.now()
    const rows=await native('ocr',{live,base64},controller.signal)
    assert(rows.length>2&&rows.every(r=>typeof r.text==='string'&&Number.isFinite(r.x)&&Number.isFinite(r.y)))
    results.push(rows)
    console.log(process.arch,live?'live':'single',rows.length,'labels',Math.round(performance.now()-start),'ms')
   }
   assert.notDeepEqual(results[0].map(r=>r.text),results[1].map(r=>r.text))
   return results
  }
  const single=await read(false),live=await read(true)
  controller.abort()
  for(const [idx,expected] of single.entries()){
   assert.equal(live[idx].length,expected.length)
   for(const row of expected){
    assert(live[idx].some(r=>r.text===row.text&&Math.abs(r.x-row.x)<.002&&Math.abs(r.y-row.y)<.002),'label or position changed')
   }
  }
  await assert.rejects(native('ocr',{live:true,base64:frames[0]},controller.signal),/已取消/)
  console.log('Native OCR labels and coordinates verified')
 }finally{
  controller.abort()
  fs.rmSync(folder,{recursive:true,force:true})
 }
}
verify().catch(e=>{console.error(e);process.exitCode=1})
