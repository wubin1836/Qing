'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {createDirectory,checkLock,packageFile}=require('../app/directory.cjs')
const {mcp,environment}=require('../app/bridge-tools.cjs')
const {refresh}=require('../app/directory-sync.cjs')
const {gateway}=require('../app/hive.cjs')
const rows=require('../app/software.json')
function tmp(t){
 const f=fs.mkdtempSync(path.join(os.tmpdir(),'tavi-07-'))
 // Windows can hold a child process's working directory briefly after termination.
 t.after(async()=>{await fs.promises.rm(f,{recursive:true,force:true,maxRetries:8,retryDelay:120})});return f
}
test('public data has distinct products and evidence for each integration',()=>{
 assert.ok(rows.length>=500&&rows.filter(r=>r.bundle).length>=500)
 assert.equal(new Set(rows.map(x=>x.id)).size,rows.length)
 assert.equal(new Set(rows.map(x=>x.name.normalize('NFKC').toLowerCase())).size,rows.length)
 for(const r of rows){
  assert.ok(r.source.startsWith('https://'))
  if(r.cli)assert.ok(r.cliSource.startsWith('https://'))
  if(r.mcp)assert.ok(r.mcp.startsWith('https://'))
  if(r.candidate)assert.ok(!r.adapter)
 }
 assert.ok(!rows.find(v=>v.id==='make')?.mcp)
 checkLock()
})
test('installer requires fixed npm versions and excludes inherited credentials',()=>{
 for(const text of ['git+https://example.invalid','https://example.invalid/pkg.tgz','a@next','prettier','a@1.2.3;echo','file:../x','../../x@1.0.0'])assert.throws(()=>packageFile(text))
 assert.equal(packageFile('@demo/foo@1.0.0'),'@demo/foo')
 const env=environment(os.tmpdir(),true)
 for(const key of ['GH_TOKEN','AI_HIVE_API_KEY','AI_HIVE_MCP_KEY','GITHUB_TOKEN','NODE_OPTIONS','OPENAI_API_KEY'])assert.equal(env[key],undefined)
})
test('same version and partial outages retain cache, never installing from network metadata',async()=>{
 const prior={checks:{},complete:15,versions:{gh:'v1'}}
 const v=await refresh(prior,async url=>{
  if(url.includes('raw.githubusercontent'))throw Error('offline')
  if(url.endsWith('prettier/latest'))return {text:'{"name":"prettier","version":"999.8.3","bin":{"x":"sample.js"}}'}
  return null
 },6345678)
 assert.equal(v.versions.gh,'v1');assert.deepEqual(v.errors,['community']);assert.equal(v.complete,15)
 assert.equal(v.versions.prettier,'999.8.3')
 assert.ok(!JSON.stringify(v).includes('sample.js'))
})
test('wallet keeps exact micros, represents zero, and never carries balance to another binding',async()=>{
 let balanceMicros='51000001'
 const g=gateway({net:async()=>Response.json({wallet:{balanceMicros}})})
 assert.equal((await g.wallet('fake-a')).balanceMicros,'51000001')
 balanceMicros='0'
 await assert.rejects(g.wallet('fake-b'))
 assert.equal(g.status().balanceMicros,'0');assert.equal(g.status().kind,'balance')
 g.reset('fake-c');assert.equal(g.status().balanceMicros,undefined)
})
test('isolated CLI can register and unregister without removing the original executable',async t=>{
 const root=tmp(t),file=path.join(root,'example.cjs')
 fs.writeFileSync(file,"console.log(JSON.stringify(process.argv.slice(2)))")
 const hub=createDirectory({root,engine:root,disabled:true,chooseFile:async()=>file})
 await hub.add({kind:'cli',args:[]})
 const item=hub.index().list.find(r=>r.user)
 assert.ok(item.installedCLI);assert.equal(item.file,undefined)
 assert.equal(await hub.run(item.id,'custom',['a b','one;two']),'["a b","one;two"]')
 await assert.rejects(hub.add({kind:'mcp',args:['--token']}))
 hub.remove(item.id);assert.ok(fs.existsSync(file))
 await assert.rejects(hub.run(item.id,'version'))
})
test('MCP handshake paginates, ignores server instructions and blocks changed operations',async t=>{
 const root=tmp(t),file=path.join(root,'fake.cjs')
 fs.writeFileSync(file,`const rl=require('node:readline').createInterface({input:process.stdin})
 rl.on('line',s=>{
  const q=JSON.parse(s);if(!q.id||!q.method)return
  let result
  if(q.method==='initialize')result={protocolVersion:q.params.protocolVersion,capabilities:{tools:{}}}
  if(q.method==='tools/list')result=q.params.cursor?{tools:[{name:'measure',inputSchema:{type:'object',required:['n']}}]}:{tools:[],nextCursor:'two'}
  if(q.method==='tools/call')result={content:[{type:'text',text:'result '+q.params.arguments.n}]}
  process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:q.id,result})+'\\n')
 })`)
 const spec={file,home:root}
 const tools=await mcp(spec)
 assert.deepEqual(tools.map(v=>v.name),['measure'])
 const call={snapshot:JSON.stringify(tools[0]),name:'measure',args:{n:8}}
 assert.equal(await mcp(spec,{call}),'result 8')
 await assert.rejects(mcp(spec,{call:{...call,snapshot:'old'}}),/变化/)
 await assert.rejects(mcp(spec,{call:{...call,args:{}}}),/缺少/)
})

test('vendor native preset rejects modified bytes, stays isolated and shares in-flight downloads',async t=>{
 const root=tmp(t)
 const native=require('../app/native-tools.cjs').nativeTools(root,undefined,async slot=>Buffer.alloc(slot.size))
 const x=native.install(),y=native.install()
 assert.equal(x,y)
 await assert.rejects(x)
 assert.equal(native.ready(),undefined)
 assert.deepEqual(fs.readdirSync(root),[])
 const locks=require('../app/native-tools.json').douyin.platforms
 for(const platform of ['darwin-arm64','darwin-x64','win32-x64']){
  const v=locks[platform]
  assert.match(v.sha256,/^[0-9a-f]{64}$/);assert.notEqual(v.executable,v.sha256)
 }
})
test('version checks for Douyin are advisory, never an installation URL',async()=>{
 const v=await refresh({},async url=>url.startsWith('https://open.douyin.com/')?{text:JSON.stringify({err_no:0,data:{latest_version:'1.0.13',url:'example.invalid'}})}:null)
 assert.equal(v.versions.douyin,'1.0.13')
 assert.doesNotMatch(JSON.stringify(v),/example.invalid/)
})
