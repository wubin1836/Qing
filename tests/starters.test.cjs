
'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {entries,tags,match}=require('../app/starters.js')
const {experience,summarize,playlist}=require('../app/experiences.cjs')
const {browserRequest}=require('../app/search.js')
const {fresh,line,choose,n}=require('../app/gomoku.js')
const now=Date.parse('2026-01-13T06:55:00Z')
const example={rc:0,data:{f57:'000001',f58:'上证指数',f43:101,f44:104,f45:97,f46:102,f60:100,f86:now/1000,f170:1}}
const radio='<a href="/n/ryqq_v2/playlist/123456">开车兜风</a><a href="/n/ryqq_v2/playlist/234567">跑步音乐</a><a href="/n/ryqq_v2/playlist/345678">夜跑节奏</a>'
test('all 12 suggestions rotate in triples, only explicitly supported act prompts match',()=>{
 assert.equal(entries.length,12);assert.equal(tags.length,12)
 assert.equal(new Set(entries.map(e=>e[1])).size,12)
 const expected={0:'game',1:'market',2:'run',7:'drive'}
 for(const [idx,row] of entries.entries()){
   assert.equal(match(row[4]),expected[idx]||null)
   assert.equal(match(row[1]),expected[idx]||null)
   if(match(row[4]))assert.equal(row[3],'act')
   if([3,9].includes(idx))assert.ok(browserRequest(row[4]).pick)
 }
})
test('edits honor a narrow set of expressions, never a link, negative or chained action',()=>{
 assert.equal(match('打开 QQ 音乐, 帮我挑一张适合开车的歌单，先别播放。'),'drive')
 assert.equal(match('打开东方财富看看上证指数'),'market')
 assert.equal(match('打开五子棋网页，让AI对战'),'game')
 for(const v of [null,{},'先不要'+entries[0][4],entries[1][4]+'然后买入',entries[2][4]+'https://host','打开QQ','打开QQ音乐，帮我下载歌单'])assert.equal(match(v),null)
})
test('index directions compare to the correct baselines, timestamps use Shanghai time',()=>{
 const actual=summarize(example,now)
 assert.match(actual,/2026-01-13 14:55/);assert.match(actual,/上涨 1.00%/);assert.match(actual,/回落了 1.00 点/)
 assert.match(summarize(example,now+86400000),/历史报价/)
 assert.equal(summarize(example,now+8*86400000),null)
 assert.equal(summarize(example,now-62000),null)
})
test('index rejects inconsistent range, dates, percentages and symbols',()=>{
 for(const patch of [{f57:'000002'},{f58:'其他指数'},{f43:null},{f43:'-'},{f44:98},{f45:200},{f170:5},{f86:0},{f86:null}]){
   assert.equal(summarize({rc:0,data:{...example.data,...patch}},now),null)
 }
})
test('choose a relevant playlist without trusting page links, script or redirects',()=>{
 assert.equal(playlist(radio,'run').url,'https://y.qq.com/n/ryqq_v2/playlist/345678')
 assert.equal(playlist(radio,'drive').title,'开车兜风')
 for(const bad of ['<a href="https://other.test/n/ryqq_v2/playlist/123456">跑步</a>','<a href="/n/ryqq/playlist/123456?t=7">夜跑</a>','<a href="/n/ryqq/playlist/123456">跑步加群</a>','<a href="/n/ryqq/playlist/123456">舒眠</a>']){
   assert.equal(playlist(bad,'run'),null)
 }
})
const q={mode:'act',task:entries[2][4]}
function fixture(text=radio){
 const calls=[],controller=new AbortController()
 return {controller,calls,signal:controller.signal,fetch:async(url,options)=>{
   assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error')
   calls.push(url);return new Response(text)
 },open:async url=>calls.push(url),play:async()=>{calls.push('play')}}
}
test('no launch in read-only modes or with an attached frame, continuation or altered prompt',async()=>{
 const f=fixture()
 for(const p of [{mode:'ask'},{mode:'guide'},{frameId:'other'},{task:'去搜索'},{continuing:true},{offline:true}])await assert.rejects(experience({...q,...p},f))
 assert.deepEqual(f.calls,[])
})
test('local game has no network and other requests can only open curated destinations',async()=>{
 const f=fixture()
 await experience({...q,task:entries[0][4]},f)
 assert.deepEqual(f.calls,['play'])
 const r=await experience(q,f)
 assert.equal(r.matched,true)
 assert.deepEqual(f.calls.slice(1),['https://y.qq.com/','https://y.qq.com/n/ryqq_v2/playlist/345678'])
})
test('unavailable public results leave an honest fallback and no invented reading',async()=>{
 const f=fixture('unavailable')
 assert.equal((await experience(q,f)).matched,false)
 assert.match(f.calls.at(-1),/\/category$/)
 const r=await experience({...q,task:entries[1][4]},f)
 assert.equal(r.matched,false);assert.match(r.reason,/没有读到/);assert.equal(f.calls.at(-1),'https://quote.eastmoney.com/zs000001.html')
})
test('cancellation prevents launch after pending public lookup; report OS errors',async()=>{
 const f=fixture()
 f.fetch=async()=>{f.controller.abort();return new Response(radio)}
 await assert.rejects(experience(q,f));assert.deepEqual(f.calls,[])
 const fail=fixture()
 fail.open=async()=>{throw Error('system error')}
 assert.equal((await experience(q,fail)).opened,false)
})
test('five in all four directions, including boundaries but not wrapping or gaps',()=>{
 for(const [i,step] of [[0,1],[0,n],[0,n+1],[n-1,n-1]]){
   const b=fresh()
   for(let k=0;k<5;k++)b[i+k*step]=1
   assert.equal(line(b,i+2*step).length,5)
   b[i+step]=2;assert.deepEqual(line(b,i+2*step),[])
 }
 const b=fresh();b.fill(1,8,13);assert.deepEqual(line(b,10),[])
})
test('AI takes a win, blocks a four, chooses free cells only and ends a full board',()=>{
 const b=fresh();b.fill(2,0,4)
 assert.equal(choose(b,1).i,4)
 b.fill(1,11,15)
 assert.equal(choose(b,1).i,15)
 b.fill(1);assert.equal(choose(b,1),null)
})
test('games finish reliably without scripting the moves',()=>{
 for(const r of [.001,.09,.19,.4,.5,.84,.99]){
   const b=fresh()
   for(let k=0;k<b.length;k++){
     const p=k%2+1,{i}=choose(b,p,()=>r)
     assert.equal(b[i],0)
     b[i]=p
     if(line(b,i).length)break
   }
   assert.ok(!b.includes(0)||b.some((_,i)=>line(b,i).length>=5))
 }
})
