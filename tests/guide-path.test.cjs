'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {session}=require('../app/session.cjs')
const {guidePath}=require('../app/guide-path.js')
const task='先点击「文本」，再点击「识别字幕」'
function fixture(provider='api'){
 const row={id:'19',name:'合成样例',app:'剪辑器',pid:12345,w:800,h:500,width:800,height:500}
 const calls=[],state={provider,row:{...row},labels:['文本'],now:1,images:0}
 const a=session({
  native:async(cmd,q)=>{
   calls.push(cmd)
   if(cmd==='list')return [row]
   if(cmd==='capture')return {...state.row,base64:'synthetic'+(++state.images)}
   if(cmd==='ocr'){
    if(state.delay)await state.delay
    return state.labels.map((text,i)=>({text,x:.2+i*.2,y:.6}))
   }
   if(cmd==='activate')return row
   throw Error('Unexpected action '+cmd)
  },now:()=>state.now,foreground(){},restore(){},highlight:async()=>calls.push('highlight'),
  bitmap:()=>Buffer.alloc(96*96*4),getConfig:full=>{assert.ok(!full);return {provider:state.provider}},
  ask:async()=>{calls.push('cloud');throw Error('No cloud')}
 })
 const start=async(t=task)=>{
  await a.list()
  const {frameId}=await a.choose(row.id)
  const p=await a.send({mode:'guide',task:t,frameId,guideOnly:true})
  return {p,frameId}
 }
 return {a,start,state,calls}
}
test('explicit control names preserve order, quoted labels and spaces',()=>{
 for(const t of [task,'先点文本再点识别字幕','请帮我点击文本按钮，然后点击识别字幕。','找到文本，接着标出识别字幕']){
  assert.deepEqual(guidePath(t),{labels:['文本','识别字幕']})
 }
 assert.deepEqual(guidePath('先点“Edit”，再点「Find in Project」'),{labels:['Edit','Find in Project']})
 assert.ok(guidePath('先点'+'abcdefg'.split('').join('，再点')).error)
 for(const t of ['圈出筛选和排序','点击筛选','请解释这个菜单','打开浏览器，然后点击更多','先点文本，再填写一份文档'])assert.equal(guidePath(t),null)
})
for(const provider of ['api','mcp'])test(provider+' guide never applies clicks or shares data, even across preview and replay',async()=>{
 const {a,start,state,calls}=fixture(provider)
 const {p,frameId}=await start()
 assert.equal(p.action,'point');assert.equal(p.guidePath.index,0)
 assert.equal(state.images,1)
 const step={id:p.id,frameId}
 await assert.rejects(a.advanceGuide({...step,frameId:'other'}),/失效/)
 await assert.rejects(a.apply(p.id,false,true),/只能/)
 assert.deepEqual(await a.apply(p.id),{guided:true})
 state.labels=['预览','识别字幕']
 const next=await a.advanceGuide(step)
 assert.equal(next.result.label,'识别字幕')
 assert.equal(next.result.guidePath.index,1);assert.equal(next.result.x,.4)
 assert.notEqual(next.attached.frameId,frameId)
 assert.equal(state.images,3)
 await assert.rejects(a.advanceGuide(step),/失效/)
 const end=await a.advanceGuide({id:next.result.id,frameId:next.attached.frameId})
 assert.deepEqual(end,{finished:true,total:2});assert.equal(state.images,3)
 assert.equal(calls.some(x=>['apply','cloud','check'].includes(x)),false)
 await assert.rejects(a.refresh(),/选择窗口/)
})
test('ambiguous or absent text cannot advance until a new capture locates it',async()=>{
 const {a,start,state}=fixture()
 state.labels=['文本','文本']
 const {p,frameId}=await start()
 assert.equal(p.guidePath.found,false);assert.ok(!('x' in p))
 await assert.rejects(a.apply(p.id),/只能/)
 await assert.rejects(a.advanceGuide({id:p.id,frameId}),/尚未/)
 state.labels=[]
 const retry=await a.advanceGuide({id:p.id,frameId,retry:true})
 assert.equal(retry.result.guidePath.found,false)
 state.labels=['文本']
 const success=await a.advanceGuide({id:retry.result.id,frameId:retry.attached.frameId,retry:true})
 assert.equal(success.result.guidePath.index,0)
 assert.ok(success.result.guidePath.found)
})
test('window identity change, timeout and provider switch invalidate previous steps',async()=>{
 for(const fn of [s=>s.row.name='另一个标签',s=>s.row.pid++,s=>s.row.w++,s=>s.now+=60001,s=>s.provider='mcp']){
  const {start,a,state,calls}=fixture()
  const {p,frameId}=await start()
  fn(state)
  await assert.rejects(a.advanceGuide({id:p.id,frameId}),/改变|切换|失效/)
  assert.equal(calls.filter(x=>x==='ocr').length,1)
 }
})
test('Esc during OCR cannot reinstate a previous guide or create a fresh target',async()=>{
 const {start,a,state}=fixture()
 const {p,frameId}=await start()
 let release
 state.delay=new Promise(resolve=>release=resolve)
 state.labels=['识别字幕']
 const res=a.advanceGuide({id:p.id,frameId})
 await new Promise(r=>setImmediate(r))
 a.abort();release()
 await assert.rejects(res,/停止/)
 await assert.rejects(a.advanceGuide({id:p.id,frameId}),/失效/)
})
test('MCP keeps the current step across blank frames, with no stale targets or skipped steps',async()=>{
 const {a,start,state,calls}=fixture('mcp')
 const {p,frameId}=await start()
 state.labels=[]
 const first={id:p.id,frameId}
 const blank=await a.advanceGuide(first)
 assert.equal(blank.attached.ocr,'')
 assert.notEqual(blank.attached.frameId,frameId)
 assert.equal(blank.result.guidePath.index,1)
 assert.equal(blank.result.guidePath.found,false)
 assert.match(blank.result.reason,/文字/)
 assert.equal('x' in blank.result,false)
 const next={id:blank.result.id,frameId:blank.attached.frameId}
 await assert.rejects(a.advanceGuide(first),/失效/)
 await assert.rejects(a.advanceGuide(next),/尚未/)
 await assert.rejects(a.apply(next.id),/只能/)
 state.labels=['  ','\n']
 const retry=await a.advanceGuide({...next,retry:true})
 assert.equal(retry.attached.ocr,'')
 assert.equal(retry.result.guidePath.found,false)
 state.labels=['识别字幕']
 const ready=await a.advanceGuide({id:retry.result.id,frameId:retry.attached.frameId,retry:true})
 assert.equal(ready.result.label,'识别字幕')
 assert.deepEqual(await a.advanceGuide({id:ready.result.id,frameId:ready.attached.frameId}),{finished:true,total:2})
 assert.deepEqual(calls,['list','capture','ocr','capture','ocr','capture','ocr','capture','ocr'])
})
test('MCP blank initial preview can retry the first label but cannot send or unlock credentials',async()=>{
 const {a,start,state,calls}=fixture('mcp')
 state.labels=[]
 const {p,frameId}=await start()
 assert.equal(p.guidePath.found,false)
 assert.equal(p.guidePath.index,0)
 state.labels=['文本']
 const found=await a.advanceGuide({id:p.id,frameId,retry:true})
 assert.equal(found.result.label,'文本')
 state.labels=[' ','\t']
 const blank=await a.refresh(found.attached.frameId)
 assert.equal(blank.ocr,'')
 for(const mode of ['ask','guide','act'])
  await assert.rejects(a.send({task:'这个界面怎么用',mode,frameId:blank.frameId}),/识别到文字/)
 assert.equal(calls.includes('cloud'),false)
 assert.equal((await a.send({mode:'ask',task:'提取窗口文字',frameId:blank.frameId})).reason,'没有识别到可读文字。')
})
test('MCP retry on a different window or a cancelled OCR never restores the blank step',async()=>{
 for(const action of ['switch','cancel','provider']){
  const {a,start,state}=fixture('mcp')
  state.labels=[]
  const {p,frameId}=await start()
  const retry={id:p.id,frameId,retry:true}
  state.labels=['文本']
  if(action==='switch')state.row.name='新文档'
  let release
  state.delay=new Promise(r=>release=r)
  const done=assert.rejects(a.advanceGuide(retry),/停止|切换|改变/)
  await new Promise(r=>setImmediate(r))
  if(action==='cancel')a.abort()
  if(action==='provider')state.provider='api'
  release()
  await done
  await assert.rejects(a.advanceGuide(retry),/失效/)
 }
})
test('sensitive targets and invalid local requests are never routed to the model',async()=>{
 const {start,a,calls}=fixture()
 for(const t of ['先点文本，再点击支付','先点文本，再点击发 送','先点文本，再点击Delete']){
  const {p}=await start(t)
  assert.equal(p.action,'manual')
 }
 await assert.rejects(a.send({guideOnly:true,mode:'guide',task:'换个问题'}),/改变/)
 assert.equal(calls.includes('cloud'),false)
})
