const test=require('node:test'),assert=require('node:assert/strict')
const {pointerWatch}=require('../app/pointer-watch.cjs')
const a={x:10,y:100},b={x:330,y:50},other={x:200,y:360}
test('slow native apply consumes only its expected move and keeps manual override active',()=>{
 let clock=0
 const w=pointerWatch(a,()=>clock)
 const finish=w.begin(b)
 clock=3801
 assert.equal(w.takeover(a),false)
 assert.equal(w.takeover(b),false)
 finish(true)
 assert.equal(w.takeover(b),false)
 assert.equal(w.takeover(other),true)
 const x=pointerWatch(a,()=>clock);x.begin(b)
 assert.equal(x.takeover(other),true)
})
test('after apply the destination grace is short, failed moves do not receive grace',()=>{
 let clock=0
 const w=pointerWatch(a,()=>clock)
 const finish=w.begin(b)
 clock=3423;finish(true);clock+=80
 assert.equal(w.takeover(b),false)
 const x=pointerWatch(a,()=>clock);x.begin(b)(true);clock+=500
 assert.equal(x.takeover(b),true)
 const y=pointerWatch(a,()=>clock);y.begin(b)(false)
 assert.equal(y.takeover(b),true)
 const z=pointerWatch(a,()=>clock);z.begin(b);clock+=17000
 assert.equal(z.takeover(b),true)
})
