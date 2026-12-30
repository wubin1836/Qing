const test=require('node:test'),assert=require('node:assert/strict')
const {session}=require('../app/session.cjs')
const {browserRequest}=require('../app/search.js')
const {candidate,resultLink}=require('../app/browser.cjs')
const prompt='打开chrome，帮我用B站找到一个好看的篮球视频'
const base={platform:'darwin',getConfig:()=>({provider:'api'}),ask:()=>assert.fail('unexpected GPT')}
test('Public searches accept the full request and the task tail only',()=>{
 assert.deepEqual(browserRequest(prompt),{browser:'chrome',key:'篮球',query:'篮球精彩集锦',pick:true})
 assert.equal(browserRequest('帮我用B站找到一个好看的篮球视频').query,'篮球精彩集锦')
 assert.equal(browserRequest('请用 Chrome 在哔哩哔哩搜索一下 Blender 入门').query,'Blender 入门')
 assert.equal(browserRequest('打开 Edge，然后去 bilibili 搜足球').browser,'edge')
 for(const v of ['不要在B站搜篮球','B站搜https://bad.invalid','B站搜篮球然后发给我','在 B站搜我的密码','B站搜','B站搜xxx?b=3','打开Chrome，B站找账号密码','去B站搜123456789','B站搜标题\n粘贴'])assert.equal(browserRequest(v),null,v)
})
test('One dispatch without preflight, screen access, key or automatic playback',async()=>{
 const calls=[]
 const a=session({...base,native:async(cmd,q)=>{
   calls.push([cmd,q])
   if(cmd==='launch')return {pid:79}
   if(cmd==='public-results')return {available:true,rows:[{title:'篮球精彩集锦公开样例',bv:'BV1234567890'}]}
   throw Error('unexpected')
 }})
 await assert.rejects(a.send({task:prompt,offline:true}),/仅本机/);assert.equal(calls.length,0)
 const r=await a.send({task:prompt,mode:'act'})
 assert.equal(r.action,'search');assert.equal(r.title,'篮球精彩集锦公开样例')
 assert.deepEqual(calls.map(x=>x[0]),['launch','public-results'])
 assert.equal(calls[0][1].bundle,'com.google.Chrome')
 const url=new URL(calls[0][1].url)
 assert.equal(url.origin+url.pathname,'https://search.bilibili.com/all')
 assert.equal(url.searchParams.get('keyword'),'篮球精彩集锦')
 await assert.rejects(a.openVideo({token:'wrong'}))
 await assert.rejects(a.openVideo({token:r.token,offline:true}))
 await a.openVideo({token:r.token});assert.equal(calls[2][1].url,'https://www.bilibili.com/video/BV1234567890/')
 await assert.rejects(a.openVideo({token:r.token}));assert.equal(calls.length,3)
})
test('Fallback explicitly states that the user still needs to choose a video',async()=>{
 const a=session({...base,platform:'win32',native:()=>assert.fail('no screen'),external:async url=>assert.equal(new URL(url).hostname,'search.bilibili.com')})
 const r=await a.send({task:'帮我用B站找到一个好看的篮球视频',mode:'act'})
 assert.match(r.reason,/没能/);assert.ok(!r.token)
})
test('Reject fabricated or unrelated video targets and ads',()=>{
 assert.throws(()=>resultLink('BV1234567890?url=elsewhere'))
 assert.equal(candidate([{title:'篮球新手教学',bv:'x'},{title:'有趣足球集锦',bv:'BV1234567890'},{title:'篮球推广内容',bv:'BV1234567890'}],'篮球'),null)
})
test('Actual capture controls access, not preflight. Retrying preserves task, PID and original launch.',async()=>{
 const row={name:'Calculator',app:'Calculator',pid:402,id:'32',w:500,h:400,width:500,height:400}
 let count=0,scans=0
 const a=session({...base,native:async(cmd,q)=>{
   if(cmd==='catalog')return [{bundle:'com.apple.calculator'}]
   if(cmd==='launch'){count++;return {pid:402}}
   if(cmd==='check')return {screen:false}
   if(cmd==='list'){
      if(scans++===0)throw Object.assign(Error('拒绝这次读取'),{code:'SCREEN_DENIED'})
      return [{...row,pid:12,id:'4'},row]
   }
   if(cmd==='capture'){assert.equal(q.pid,402);return {...row,base64:'AA'}}
   if(cmd==='ocr')return [{text:'8',x:.5,y:.5}]
   throw Error('unexpected')
 }})
 const r=await a.send({task:'打开计算器，点击 8'})
 assert.ok(r.permission);assert.match(r.reason,/拒绝这次读取/)
 const next=await a.resume()
 assert.equal(count,1);assert.equal(next.task,'点击 8');assert.equal(next.suggested.action,'click')
 await assert.rejects(a.resume())
})
test('Transient native errors are not permission denials. Clear forgets pending launches.',async()=>{
 const a=session({...base,native:async cmd=>{
   if(cmd==='catalog')return [{bundle:'com.apple.calculator'}]
   if(cmd==='launch')return {pid:43}
   throw Error('读取超时')
 }})
 const r=await a.send({task:'打开计算器，点击 8'})
 assert.equal(r.permission,false);assert.match(r.reason,/超时/)
 a.abort(true);await assert.rejects(a.resume())
})
