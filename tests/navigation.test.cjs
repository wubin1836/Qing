'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {sequenceFor}=require('../app/live.cjs'),{session}=require('../app/session.cjs')
test('literal multi-step commands handle normal Chinese punctuation but never infer missing clicks',()=>{
 for(const t of ['先点展开，再点预览','请帮我先点击「展开」，然后点击「预览」','依次点击展开、点击预览','先点击展开再点击预览']){
  assert.deepEqual(sequenceFor(t).map(p=>p.text),['展开','预览'])
 }
 for(const t of ['点击数据，然后输入按钮','先找到展开，然后点击预览','先点击筛选，然后点击删除','点击展开，再点击发送','先点击预览，再填写「名称」','先点展开，再查一下数据'])assert.equal(sequenceFor(t),null)
})
function rig(change=false){
 let n=0,reads=[],shots=[],actions=[]
 const row={id:'51',pid:200,app:'Test',name:'工作台',w:600,h:360,width:600,height:360}
 const a=session({platform:'darwin',getConfig:full=>{assert.ok(!full);return {provider:'api'}},
  native:async(cmd,q)=>{
   if(cmd==='list')return [row]
   if(cmd==='check')return {access:true}
   if(cmd==='activate')return row
   if(cmd==='capture'){
    const key=change&&n===1&&shots.at(-1)==='0'?'wait':String(n)
    shots.push(key)
    return {...row,base64:key}
   }
   if(cmd==='ocr'){
    reads.push([q.base64,shots.length])
    return [{text:q.base64==='0'?'展开':'预览',x:q.base64==='wait'?.2:.55,y:.4}]
   }
   if(cmd==='apply'){n++;actions.push(q.x);return}
   throw Error(cmd)
  },foreground(){},restore(){},bitmap:()=>Buffer.alloc(96*96*4)})
 return {a,reads,shots,actions}
}
for(const change of [false,true])test('confirmed sight sequence pre-reads only current window, discards stale OCR '+change,async()=>{
 const {a,reads,actions,shots}=rig(change)
 await a.list()
 const selected=await a.choose('51')
 const q=await a.sightTurn({frameId:selected.frameId,mode:'act',frames:[],task:'先点击展开，再点击预览'},()=>assert.fail('No request for explicit steps'))
 assert.equal(q.result.chain,2);assert.equal(actions.length,0)
 const done=await a.apply(q.result.id,false,true)
 assert.equal(done.count,2)
 assert.deepEqual(actions,[.55,.55])
 assert.deepEqual(reads.map(x=>x[0]),change?['0','wait','1']:['0','1'])
 assert.equal(shots[reads[1][1]-1],change?'wait':'1')
 assert.equal(shots[reads[1][1]],'1')
 await assert.rejects(a.apply(q.result.id,false,true))
})
