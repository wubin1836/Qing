'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const {setTimeout:wait}=require('node:timers/promises')
const {liveOCR}=require('../app/live-ocr.cjs')
const jpeg='/9j/AA==',second='/9j/BA==',rows=[{text:'筛选',x:.7,y:.3}]
function harness(t,options={}){
 const children=[],controller=new AbortController()
 function launch(exe,args){
  assert.equal(exe,'Window')
  assert.deepEqual(args,['--live-ocr'])
  const child=Object.assign(new EventEmitter(),{stdin:new EventEmitter(),stdout:new EventEmitter(),writes:[],kills:0})
  child.stdin.write=data=>child.writes.push(data)
  child.stdout.setEncoding=encoding=>assert.equal(encoding,'utf8')
  child.kill=()=>child.kills++
  child.answer=()=>child.stdout.emit('data',JSON.stringify(rows)+'\n')
  children.push(child)
  return child
 }
 const read=liveOCR('Window',{launch,...options})
 t.after(()=>controller.abort())
 return {children,read,controller,signal:controller.signal}
}
test('one instruction can reuse a worker, never a stale OCR response',async t=>{
 const {children,read,signal,controller}=harness(t)
 const one=read(jpeg,signal)
 const [w]=children
 w.stdout.emit('data','[')
 w.stdout.emit('data',JSON.stringify(rows).slice(1)+'\n')
 assert.deepEqual(await one,rows)
 const two=read(second,signal)
 assert.equal(children.length,1)
 assert.deepEqual(w.writes,[jpeg+'\n',second+'\n'])
 w.stdout.emit('data','[]\n')
 assert.deepEqual(await two,[])
 controller.abort()
 assert.equal(w.kills,1)
 await assert.rejects(read(jpeg,signal),/取消/)
})
test('overlapping fresh frame retires a speculative read, late results cannot cross frames',async t=>{
 const {children,read,signal}=harness(t)
 const one=read(jpeg,signal),two=read(second,signal)
 await assert.rejects(one,/取消/)
 assert.equal(children[0].kills,1)
 children[0].answer()
 children[0].emit('close',0)
 children[1].stdout.emit('data','[]\n')
 assert.deepEqual(await two,[])
})
test('live readers isolate cancellation by job and never accept extra commands',async t=>{
 const {children,read,signal,controller}=harness(t)
 for(const s of [jpeg+'\n{}',null,'',jpeg+'\n','/9j/'+'Q'.repeat(3000000)])await assert.rejects(read(s,signal),/无效/)
 assert.equal(children.length,0)
 const other=new AbortController()
 const one=read(jpeg,signal),two=read(second,other.signal)
 controller.abort()
 await assert.rejects(one,/取消/)
 children[1].answer()
 assert.deepEqual(await two,rows)
 other.abort()
 assert.deepEqual(children.map(c=>c.kills),[1,1])
})
test('unexpected EOF, errors or corrupt replies fail closed and the next read recovers',async t=>{
 const {children,read,signal}=harness(t)
 for(const bad of ['null','{}','[]\n[]','[{}]','[null]','{invalid','exit','error']){
  const result=read(jpeg,signal),w=children.at(-1)
  if(bad==='exit')w.emit('close',1)
  else if(bad==='error')w.stdin.emit('error',Error('pipe'))
  else w.stdout.emit('data',bad+'\n')
  await assert.rejects(result,/已停止/)
  assert.equal(w.kills,1)
 }
 const ok=read(jpeg,signal)
 children.at(-1).answer()
 assert.deepEqual(await ok,rows)
})
test('hung workers and unused workers are retired',async t=>{
 const {children,read,signal}=harness(t,{timeoutMs:25,idleMs:25})
 await assert.rejects(read(jpeg,signal),/超时/)
 const ok=read(second,signal)
 children.at(-1).answer()
 await ok
 await wait(65)
 assert.deepEqual(children.map(c=>c.kills),[1,1])
})
