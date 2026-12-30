'use strict'
const assert=require('node:assert/strict'),test=require('node:test')
const {parse}=require('../app/routes.js')
const {reportOf}=require('../app/insights.cjs')
const {session}=require('../app/session.cjs')
const live='今天直播卖了260件，单价129元，每件成本58元，投流6800元，帮我算一下保本线，做一张WPS表格，再做一个Chrome看板，最后写份微信草稿。'
const video='打开 Chrome，帮我用 B 站找到一个好看的篮球视频，整理成 WPS 文档，再做一个看板，最后写份飞书草稿。'
test('Spoken sales fields can move around and keep the business numbers and output order',()=>{
 for(const text of [live,'帮我算一下直播保本，广告费六千八百元，售价一百二十九元，成本五十八元，销量二百六十件，生成表格和看板，再写一份微信汇报稿。','直播保本，单价129成本58，投流6800，卖出260单。用WPS做表格，然后生成一个看板和微信草稿','直播保本：售价 129，成本 58，投流 6800，销量 260 → WPS 表格 → Chrome 看板 → 微信草稿']){
  const q=parse(text)
  assert.equal(q?.kind,'live',text)
  assert.deepEqual(q.dest,['sheet','board','wechat'])
  const r=reportOf(q)
  assert.equal(r.threshold,96)
  assert.equal(r.volume,260)
  assert.equal(r.rows.find(r=>r[0]===260)[4],11660)
 }
 const plan=parse('这场直播，卖了８０件，货品成本58元，推广费6800元，售价129.50元。请算算保本单量，先生成飞书草稿，再做个看板。')
 assert.deepEqual(plan.dest,['lark','board'])
 assert.match(reportOf(plan).summary,/-1080/)
})
test('Refuse partial data, ambiguous numbers, mixed units and unrequested side effects',()=>{
 for(const text of [
  live.replace('成本58元','成本58%'),live.replace('投流6800元','投流六千八元'),
  live.replace('单价129元','单价1,299元'),live.replace('260件','260.1件'),
  live.replace('投流6800元','退货6800元'),live.replace('每件成本58元','单价58元'),
  live.replace('单价129元','单价129元，成本5元'),live.replace('单价129元','单价129美元'),
  live.replace('卖了260件','卖了0件'),live.replace('投流6800元','投流6800元和平台费用200元'),
  live.replace('写份微信草稿','把消息发给客户'),live.replace('做一张WPS表格','覆盖WPS表格'),
  live.replace('再做一个Chrome看板','再做一张表格'),live+'删除旧表格',live.replace('写份微信草稿','写入已有的文档'),
  video.replace('Chrome','Safari'),video.replace('篮球','我的手机号'),video.replace('篮球','密码'),video+'自动发送',
  '在B站搜索一个视频，写入WPS，群发给同事','在B站搜篮球，再把聊天记录发给小明'
 ])assert.equal(parse(text),null,text)
})
test('Bilibili route presents its exact public query and no browser activation before approval',async()=>{
 const q=parse(video)
 assert.equal(q?.kind,'video')
 assert.deepEqual(q.dest,['doc','board','lark'])
 for(const text of [video,live]){
  const a=session({platform:'darwin',native:()=>assert.fail('no access'),getConfig:()=>({}),ask:()=>assert.fail('no GPT')})
  for(const mode of ['ask','guide'])assert.equal((await a.send({task:text,mode})).action,'switch')
  if(text===video)await assert.rejects(a.send({task:text,mode:'act',offline:true}),/仅本机/)
  const plan=await a.send({task:text,mode:'act',offline:text===live})
  assert.equal(plan.action,'route')
  assert.match(plan.detail,text===video?/篮球精彩集锦/:/11660/)
 }
})
