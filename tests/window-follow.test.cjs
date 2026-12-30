const test=require('node:test')
const assert=require('node:assert/strict')
const {session}=require('../app/session.cjs')
function fixture(provider='api'){
 const rows=['简报','合同'].map((name,i)=>({id:String(i+1),pid:81,name,app:'Demo',w:600,h:360,width:600,height:360}))
 const state={image:'AAAA',provider,reads:0,requests:[],rows,offset:0}
 const a=session({now:()=>1000+state.offset,getConfig:()=>({provider:state.provider,key:'fixture'}),
   native:async(cmd,r,signal)=>{
     if(cmd==='list')return rows
     if(cmd==='capture'){
       const value={...rows[+r.id-1],base64:state.image,...state.change}
       if(state.fail)throw Error('无法读图')
       if(state.capture)await state.capture(signal)
       return value
     }
     if(cmd==='ocr'){
       state.reads++
       if(state.ocr)await state.ocr(signal)
       return state.blank?[]:[{text:'正文 '+r.base64,x:.5,y:.5}]
     }
     throw Error('unexpected '+cmd)
   },
   ask:async q=>{state.requests.push(q);return {action:'answer',reason:'ok'}}
 })
 const select=async()=>{await a.list();return a.choose('1')}
 const ask=frameId=>a.send({mode:'ask',task:'概括本页',frameId})
 return {state,a,select,ask}
}
function hold(){
 let open,started
 const gate=new Promise(r=>open=r),ready=new Promise(r=>started=r)
 return {open,ready,invoke:s=>{started(s);return gate}}
}
test('MCP preview loses old text on blank and resumes only after a new confirmed observation',async()=>{
 const {state,a,select,ask}=fixture('mcp')
 const shown=await select()
 state.blank=true;state.image='BBBB'
 const empty=await a.observe(shown.frameId)
 assert.equal(empty.ocr,'')
 assert.equal(a.acceptObservation(empty.frameId),true)
 await assert.rejects(ask(shown.frameId),/预览已改变/)
 await assert.rejects(ask(empty.frameId),/识别到文字/)
 state.blank=false;state.image='CCCC'
 const next=await a.observe(empty.frameId)
 assert.equal(a.acceptObservation(next.frameId),true)
 await ask(next.frameId)
 assert.equal(state.requests.length,1)
 assert.equal(state.requests[0].ocr[0].text,'正文 CCCC')
})
test('Unacknowledged observation is not used by a later prompt',async()=>{
 const {state,a,select,ask}=fixture()
 const shown=await select();state.image='BBBB'
 await a.observe(shown.frameId)
 await ask(shown.frameId)
 assert.equal(state.requests[0].screen.url,shown.screen.url)
})
test('A stale preview cannot drive a request or manual marker, including identical content in another window',async()=>{
 const {a,select,ask,state}=fixture()
 const first=await select(),second=await a.choose('2')
 await assert.rejects(ask(first.frameId),/预览/)
 assert.throws(()=>a.mark({frameId:first.frameId,x:.5,y:.5,action:'click'}),/预览/)
 await assert.rejects(ask(null),/预览/)
 assert.equal(state.requests.length,0)
 await ask(second.frameId)
 assert.equal(state.requests.length,1)
})
test('A failed change or failed refresh releases the old picture and old conversation',async()=>{
 for(const kind of ['choose','refresh']){
   const {a,select,ask,state}=fixture()
   const original=await select();await ask(original.frameId)
   state.fail=true
   await assert.rejects(kind==='choose'?a.choose('2'):a.refresh(),/无法读图/)
   await ask(null)
   assert.equal(state.requests[1].screen,undefined)
   assert.deepEqual(state.requests[1].history,[])
 }
})
test('Manual observation cancellation aborts delayed capture and OCR, preserving the last displayed frame',async()=>{
 for(const cmd of ['capture','ocr']){
   const {a,state,select,ask}=fixture('mcp')
   const shown=await select()
   const gate=hold();state[cmd]=gate.invoke;state.image='BBBB'
   const poll=a.observe(shown.frameId)
   const signal=await gate.ready
   a.stopObserve?.();gate.open()
   await assert.rejects(poll,/停止|暂停/)
   assert.equal(signal.aborted,true)
   await ask(shown.frameId)
   assert.equal(state.requests[0].ocr[0].text,shown.ocr)
 }
})
test('Observation commits only once and only with the newest receipt',async()=>{
 const {a,select,ask,state}=fixture('mcp')
 const first=await select()
 assert.equal(await a.observe(first.frameId),null)
 assert.equal(state.reads,1)
 state.image='BBBB'
 const stale=await a.observe(first.frameId)
 state.image='CCCC'
 const fresh=await a.observe(first.frameId)
 assert.notEqual(stale.frameId,fresh.frameId)
 assert.equal(a.acceptObservation(stale.frameId),false)
 assert.equal(a.acceptObservation(fresh.frameId),true)
 assert.equal(a.acceptObservation(fresh.frameId),false)
 await ask(fresh.frameId)
 assert.equal(state.requests[0].ocr[0].text,'正文 CCCC')
})
test('Discard observations if the initiating frame expires or the connection changes during OCR',async()=>{
 for(const what of ['expire','provider']){
   const {a,state,select}=fixture('mcp')
   const first=await select(),gate=hold()
   state.image='BBBB';state.ocr=gate.invoke
   const poll=a.observe(first.frameId)
   await gate.ready
   if(what==='expire')state.offset=181000
   else state.provider='api'
   gate.open()
   await assert.rejects(poll,/暂停|过期|改变/)
 }
})
test('Changed title, identity and bounds stop observation without performing OCR on the new content',async()=>{
 for(const change of [{name:'另一个页面'},{app:'Terminal'},{pid:11},{w:620}]){
   const {a,select,state}=fixture('mcp')
   const first=await select();state.change=change;state.image='BBBB'
   await assert.rejects(a.observe(first.frameId),/窗口/)
   assert.equal(state.reads,1)
 }
})
test('Old follow result cannot replace a new window when its OCR returns later',async()=>{
 const {a,state,select,ask}=fixture('mcp')
 const first=await select(),gate=hold()
 state.image='BBBB';state.ocr=gate.invoke
 const poll=a.observe(first.frameId)
 await gate.ready
 state.ocr=null;state.image='CCCC'
 const other=await a.choose('2')
 gate.open();await assert.rejects(poll,/停止/)
 await ask(other.frameId)
 assert.equal(state.requests[0].ocr[0].text,other.ocr)
})
test('Two real frames with matching base64 suffixes must not be treated as identical',async()=>{
 const {a,state,select}=fixture()
 state.image='QUJDREVG';const first=await select()
 state.image='REVG'
 assert.ok(await a.observe(first.frameId))
})

test('Cancelling the window list retains the current action and its screenshot',async()=>{
 const {a,select,state}=fixture()
 const shown=await select()
 const p=a.mark({x:.3,y:.4,action:'point',frameId:shown.frameId})
 await a.list()
 await assert.rejects(a.observe(shown.frameId),/跟随已结束/)
 assert.equal(state.reads,0)
 a.abort()
 assert.equal(await a.observe(shown.frameId),null)
 assert.ok(p.id)
})
test('Superseded picker results cannot resurrect an old window list',async()=>{
 const gate=hold()
 let first=true
 const a=session({native:async(cmd,r,s)=>{
   assert.equal(cmd,'list')
   const delayed=first
   first=false
   if(delayed)await gate.invoke(s)
   return [{id:delayed?'1':'2',pid:12,name:'测试',app:'样例'}]
 }})
 const old=a.list()
 const signal=await gate.ready
 const current=await a.list()
 gate.open()
 await assert.rejects(old,/已停止/)
 assert.equal(signal.aborted,true)
 assert.equal(current[0].id,'2')
 await assert.rejects(a.choose('1'),/列表/)
})
