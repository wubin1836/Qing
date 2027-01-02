'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {permissionMonitor}=require('../app/permissions.cjs')
function rig(){
 const r={clock:0,screen:true,access:true,host:'granted',allow:true,verify:0,events:[]}
 const denied=()=>Object.assign(Error('macOS 拒绝'),{code:'SCREEN_DENIED'})
 r.p=permissionMonitor({mac:true,now:()=>r.clock,system:{
  getMediaAccessStatus:k=>k==='microphone'?'not-determined':r.host,
  isTrustedAccessibilityClient:force=>{assert.equal(force,false);return true}
 },probe:async cmd=>{
  if(cmd==='check')return {screen:r.screen,access:r.access}
  if(cmd==='verify-screen'){r.verify++;if(r.allow)return {granted:true};throw denied()}
  if(cmd==='list'&&r.allow)return []
  throw denied()
 },changed:v=>r.events.push(v)})
 return r
}
test('real refusal clears on a confirmed grant without relaunch',async()=>{
 const r=rig()
 await r.p.refresh()
 await assert.rejects(r.p.native('capture'))
 assert.equal(r.events.at(-1).screen,'denied')
 assert.equal((await r.p.refresh()).screen,'granted')
 assert.equal(r.verify,1)
})
test('no prompting on first start, and no stale denial when macOS changes its mind',async()=>{
 const r=rig();r.screen=false;r.host='not-determined'
 assert.equal((await r.p.refresh()).screen,'not-determined')
 r.host='denied'
 await assert.rejects(r.p.native('capture'))
 assert.equal((await r.p.refresh()).screen,'denied')
 assert.equal(r.verify,0)
 r.host='granted';r.screen=true
 assert.equal((await r.p.refresh()).screen,'granted')
 assert.equal(r.verify,1)
})
test('restricted cannot be overwritten by refresh, background reads or a stale preflight',async()=>{
 const r=rig();r.host='restricted'
 assert.equal((await r.p.refresh(true)).screen,'restricted')
 await r.p.native('list');await assert.rejects(r.p.native('capture'))
 assert.equal((await r.p.refresh()).screen,'restricted')
 assert.equal(r.verify,0);assert.equal(r.events.length,0)
})
test('multiple focus events do not repeat a failed verification',async()=>{
 const r=rig();r.allow=false;r.screen=false
 assert.equal((await r.p.refresh()).screen,'denied')
 r.clock=1400;r.allow=true;r.screen=true
 assert.equal((await r.p.refresh()).screen,'denied')
 assert.equal(r.verify,1);r.clock=3200
 assert.equal((await r.p.refresh()).screen,'granted')
 assert.equal(r.verify,2)
})
test('microphone and accessibility stay independent from screen and host accessibility',async()=>{
 const r=rig();r.access=false
 const state=await r.p.refresh()
 assert.equal(state.access,'denied');assert.equal(state.mic,'not-determined')
 assert.equal(state.screen,'granted');assert.match(state.detail,/重启/)
})
test('revocation invalidates recent verification immediately',async()=>{
 const r=rig();r.screen=false
 assert.equal((await r.p.refresh(true)).screen,'granted')
 r.host='denied'
 assert.equal((await r.p.refresh()).screen,'denied')
 assert.equal(r.verify,1)
})
test('fresh successful reads do not cause the workbench to redraw at every frame',async()=>{
 const r=rig();await r.p.refresh()
 await r.p.native('list');await r.p.native('list')
 assert.equal(r.events.length,0)
})
test('verified source wins over unchanged stale host and helper for a bounded time',async()=>{
 const r=rig();r.host='denied';r.screen=false
 assert.equal((await r.p.refresh(true)).screen,'granted')
 r.clock=20000
 assert.equal((await r.p.refresh()).screen,'granted')
 r.clock=30001
 assert.equal((await r.p.refresh()).screen,'denied')
 assert.equal(r.verify,1)
})
test('real refusal immediately invalidates verified access despite a stale preflight',async()=>{
 const r=rig();r.host='denied';r.screen=false
 await r.p.refresh(true)
 r.clock=100
 await assert.rejects(r.p.native('capture'))
 assert.equal((await r.p.refresh()).screen,'denied')
})
test('focus cannot repeatedly enumerate sources during an active valid session',async()=>{
 const r=rig();r.screen=false
 for(r.clock=0;r.clock<30000;r.clock+=2750)assert.equal((await r.p.refresh()).screen,'granted')
 assert.equal(r.verify,1)
 r.host='restricted'
 assert.equal((await r.p.refresh()).screen,'restricted')
})
