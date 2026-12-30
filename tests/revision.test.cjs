'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const {revise,conductor}=require('../app/conductor.cjs')
const Routes=require('../app/routes.js')
const list=Object.freeze(['sheet','board','wechat'])
const cases=[
 ['把微信改成飞书',['sheet','board','lark']],
 ['请帮我把最后一步换成飞书草稿。',['sheet','board','lark']],
 ['微信草稿换飞书草稿',['sheet','board','lark']],
 ['把看板改为 WPS 简报',['sheet','doc','wechat']],
 ['下一步换个文档',['doc','board','wechat']],
 ['别做看板了',['sheet','wechat']],
 ['把表格跳过',['board','wechat']],
 ['微信草稿放到最前面',['wechat','sheet','board']],
 ['把表格移到最后',['board','wechat','sheet']],
 ['先做看板',['board','sheet','wechat']],
 ['加一份 WPS 文档',['sheet','board','wechat','doc']],
 ['再加个文本备忘',['sheet','board','wechat','text']],
 ['改成飞书草稿。',['lark']],
 ['剩下的只要表格和文档',['sheet','doc']],
 ['跳过看板',['sheet','wechat']],
 ['继续',['sheet','board','wechat']]
]
for(const [correction,expected] of cases)test('Paused edit · '+correction,()=>{
 assert.deepEqual(revise(correction,list),expected)
})
test('Guardrails for corrections, no ambiguous target, no send or repeated output',()=>{
 for(const line of ['跳过飞书草稿','先做飞书草稿','把微信换成看板','把表格换成微信并发送','不要做看板再发朋友圈','加一份表格','微信草稿和微信草稿','微信和看板改成表格','把未知步骤换成文档','把第一步换成文档','微信换成飞书，发送','跳过看板并删除文件','重新运行全部','把最后一步换成','',null]){
   assert.throws(()=>revise(line,list),undefined,line)
 }
 assert.throws(()=>revise('加一份 WPS 文档',list,['doc']),/已有|已完成/)
})
test('Removing the last remaining step is an explicit finish',()=>{
 assert.deepEqual(revise('跳过微信草稿',['wechat']),[])
})
test('Preview shares the execution rules and shows the full effect of the revision',()=>{
 const snapshot={steps:['测算销量和保本线','WPS 文档','WPS 表格','Chrome 看板','微信草稿'],index:2}
 assert.deepEqual(Routes.previewRevision('把微信换成飞书',snapshot),{next:['WPS 表格','Chrome 看板','飞书草稿'],removed:['微信草稿']})
 assert.deepEqual(Routes.previewRevision('改成飞书草稿',snapshot),{next:['飞书草稿'],removed:['WPS 表格','Chrome 看板','微信草稿']})
 assert.throws(()=>Routes.previewRevision('把微信换成文档',snapshot))
 assert.throws(()=>Routes.previewRevision('跳过文档',snapshot))
})
test('A rejected correction keeps the original paused plan and token usable',async()=>{
 let once=false
 const flow=conductor({delay:async()=>{},progress:({route})=>{if(route.index===1&&!once){once=true;flow.pause()}}})
 const action=flow.offer(Routes.parse('直播保本：售价 129，成本 58，投流 6800，销量 260 → 微信草稿 → 飞书草稿'),{})
 const s=new AbortController().signal,paused=await flow.run(action.token,s)
 assert.throws(()=>flow.change(paused.token,'把微信换成飞书'))
 const changed=flow.change(paused.token,'先做飞书草稿')
 assert.deepEqual(changed.remaining,['飞书草稿','微信草稿'])
 const finished=await flow.run(changed.token,s)
 assert.deepEqual(finished.items.map(i=>i.kind),['live','lark','wechat'])
 assert.equal(finished.done,true)
})
