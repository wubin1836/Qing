'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {sightCadence,rasterScale}=require('../app/vision.js')
const paper=Uint8Array.from({length:112*80},(_,i)=>Math.floor(i/112)%9<3?32:242)
const other=paper.map(v=>255-v)
const black=new Uint8Array(paper.length)
function view(loop=true){
 const c=sightCadence(loop)
 return {...c,show:(at,p=paper,stamp=at*1000)=>c.feed(p,at,stamp)}
}
test('sparse confirmation requires separate live image samples in read-only follow mode',()=>{
 for(const gap of [251,385,510,990,1240,1500]){
  for(const loop of [true,false]){
   const c=view(loop)
   assert.equal(c.show(0).confirmed,false)
   const second=c.show(gap)
   assert.equal(second.confirmed,loop)
   assert.equal(second.sample,false)
   assert.equal(second.state,loop?'matched':'initial')
  }
 }
})
test('delayed delivery and duplicate media timestamps are not progress',()=>{
 const c=view()
 c.show(0)
 assert.equal(c.show(350,paper,0),null)
 assert.equal(c.show(600,paper,17000).confirmed,false)
 assert.equal(c.show(900,paper,16000).state,'invalid')
 assert.equal(c.show(920,paper,NaN).state,'invalid')
 assert.equal(c.show(1050,other,17000).state,'invalid')
 assert.equal(c.expired(2101),true)
})
test('a paused feed drops its history, never reauthorizes static content or joins discontinuous frames',()=>{
 const c=view()
 c.show(0)
 c.show(400);c.markSent()
 for(const t of [800,1200,1600,2000]){
  const e=c.show(t)
  assert.ok(e.confirmed&&!e.changed&&!e.sample)
 }
 assert.equal(c.expired(3500),false)
 assert.equal(c.expired(3501),true)
 const back=c.show(4200)
 assert.ok(back.flush&&!back.changed&&!back.confirmed&&back.sample)
 assert.equal(c.show(4600).changed,false)
 const jump=c.show(5000,other,7200000)
 assert.ok(jump.flush&&!jump.confirmed&&jump.changed)
})
test('crossing an unavailable frame requires new observations even in a sub-72ms burst',()=>{
 const c=view()
 for(const t of [0,100,200,300])c.show(t)
 c.markSent()
 const lost=c.show(340,black)
 assert.ok(lost.flush&&lost.state==='unavailable')
 const one=c.show(380,other)
 assert.ok(one.sample&&!one.confirmed&&one.changed)
 assert.equal(c.show(790,other).confirmed,true)
 assert.equal(c.show(1190,paper).confirmed,false)
})
test('slow frames with changing content never suffice; fast repeated frames still settle',()=>{
 const c=view()
 for(let i=0;i<10;i++)assert.equal(c.show(i*400,i%2?paper:other).confirmed,false)
 for(const t of [3680,3760,3840])c.show(t)
 const e=c.show(3920)
 assert.ok(e.confirmed&&e.state==='settled')
})
test('a pooled luminance buffer cannot mutate the previous frame or the billing baseline',()=>{
 const c=view()
 const pixels=paper.slice()
 c.show(0,pixels);c.show(500,pixels);c.markSent()
 pixels.set(other)
 assert.equal(c.show(1000,pixels).confirmed,false)
 assert.equal(c.show(1500,pixels).changed,true)
 pixels.set(paper)
 assert.equal(c.show(2000,pixels).changed,false)
})
test('only exact half and double backing pixels may request an independent identity check',()=>{
 assert.ok(rasterScale(1440,1036,2880,2072))
 assert.ok(rasterScale(2880,2072,1440,1036))
 for(const [x,y] of [[1440,1036],[1441,1036],[2880,2073],[2880,518],[720,1036],[144,103]])
  assert.equal(rasterScale(1440,1036,x,y),false)
})
