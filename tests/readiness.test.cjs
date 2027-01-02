'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {readinessState}=require('../app/readiness.js')
const mac={mac:true,realtime:true,speech:true}
const all={mic:'granted',screen:'granted',access:'granted'}
test('the three desktop checks never report a cloud connection based on saved settings',()=>{
 const result=readinessState(mac,all)
 assert(result.canDrive&&result.canVoice)
 assert.match(result.rows[0].note,/已配置/)
 assert.doesNotMatch(result.rows[0].note,/连接正常|已连接/)
 for(const realtime of [false,undefined]){
  const r=readinessState({...mac,realtime},all)
  assert(!r.canDrive&&!r.canVoice)
 }
})
test('screen or access issues still permit voice, missing speech assets prevent automatic driving',()=>{
 for(const key of ['screen','access'])for(const state of ['unknown','denied','restricted',null]){
  const r=readinessState(mac,{...all,[key]:state})
  assert(r.canVoice&&!r.canDrive)
 }
 const r=readinessState({...mac,speech:false},all)
 assert(r.canVoice&&!r.canDrive)
})
test('microphone setup, Windows system-managed windows and explicit denial',()=>{
 for(const platform of [mac,{...mac,mac:false}]){
  for(const mic of ['denied','restricted']){
   const r=readinessState(platform,{...all,mic})
   assert(!r.canVoice&&!r.canDrive)
  }
  assert(readinessState(platform,{...all,mic:'not-determined'}).canVoice)
 }
 assert(readinessState({...mac,mac:false},{mic:'granted'}).canDrive)
})
