'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const Routes=require('../app/routes.js'),{workRequest}=require('../app/work.js')
const {session}=require('../app/session.cjs')
const request='打开计算机，帮我算一下一百二十八乘以三十六，把计算的结果放在 WPS 里，然后用 Chrome 做个看板，最后给我一份微信草稿。'
const cases=[
 [request,'128*36',['sheet','board','wechat']],
 ['用计算器算128乘36，结果放进WPS表格，再做一份飞书草稿','128*36',['sheet','lark']],
 ['请帮我打开计算器计算 128 × 36，把结果放到 WPS 表格里，然后生成 Chrome 看板','128*36',['sheet','board']],
 ['计算128x36写入WPS表格再做个看板','128*36',['sheet','board']],
 ['帮我算三十二点五减去六十六。用 WPS 写一份文档。再生成文本备忘。','32.5-66',['doc','text']],
 ['请用计算器算一下0.1加上0.2，把答案填到WPS的表格中，接着生成 Chrome 看板和飞书草稿','0.1+0.2',['sheet','board','lark']],
 ['算一千零八除以二十 → WPS 表格 → Chrome 看板','1008/20',['sheet','board']],
 ['计算 两百零五 加 十二，做一份WPS文档，再整理成微信草稿','205+12',['doc','wechat']],
 ['算一下１２８乘以３６，写进WPS，再用谷歌浏览器生成看板，最后起草一份飞书草稿','128*36',['sheet','board','lark']],
 ['128*36 → WPS 文档 → WPS 表格 → Chrome 看板 → 文本备忘 → 飞书草稿 → 微信草稿','128*36',['doc','sheet','board','text','lark','wechat']]
]
for(const [text,expression,dest] of cases)test(text,()=>{
 const result=Routes.parse(text)
 assert.equal(result?.kind,'calc')
 assert.equal(result.value,expression)
 assert.deepEqual(result.dest,dest)
 assert.equal(workRequest(text),null)
})
test('One WPS output keeps the existing physical calculator workflow',()=>{
 for(const text of ['打开计算器，计算 128 × 36，把结果放到 WPS 表格里','用计算器算一百二十八乘三十六，把计算的结果放在WPS里','请帮我用计算机算一百二十八乘以三十六，写到WPS里面']){
   assert.equal(Routes.parse(text),null)
   assert.equal(workRequest(text)?.expression,'128*36')
 }
})
test('Ambiguous numbers, incomplete chains and outgoing actions never match the offline grammar',()=>{
 for(const text of ['不要打开计算器算 2+2，把结果放进 WPS，再做看板','计算一百二乘三，放进WPS，再做看板','算一二三乘以四，放进WPS，再做看板','计算两万三乘十，放进WPS，再做看板','计算一百零二十三加四，放进WPS，再做看板','计算一千二十加四，放进WPS，再做看板','计算2+3+4，放进WPS，再做看板','计算1+2，写入WPS的报表.xlsx，再做看板','算2+2，覆盖之前的表格，再做看板','用计算器算12乘3，放进 WPS 并发送微信给老板','算12乘3，放进WPS，做个看板，再转给张三','算12乘3，放进WPS，再放进WPS','算12乘3，写到WPS，最后打开微信','计算12除以3，写入WPS，保存到桌面','算12乘3，写到WPS，再做看板或发邮件','算12乘3，写到WPS，再做看板？','计算1加二加3，写进表格，再做看板']){
  assert.equal(Routes.parse(text),null,text)
  assert.equal(workRequest(text),null,text)
 }
})
test('Speaking a plan only offers it. Read-only modes and preview make no requests or application calls',async()=>{
 const a=session({getConfig:()=>({offline:true}),native:()=>assert.fail(),ask:()=>assert.fail(),openPath:()=>assert.fail()})
 for(const mode of ['ask','guide'])assert.equal((await a.send({mode,task:request})).action,'switch')
 const plan=await a.send({mode:'act',task:request,offline:true})
 assert.equal(plan.action,'route')
 assert.deepEqual(plan.remaining,['WPS 表格','Chrome 看板','微信草稿'])
 assert.match(plan.detail,/4608/)
})
