'use strict'
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads')
const fs=require('node:fs'),https=require('node:https'),zlib=require('node:zlib')
const rows=require('./software.json'),adapters=require('./bundled.json')
const DAY=86400000
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'')
function source(url,etag,proxy){
 return new Promise((resolve,reject)=>{
  const agent=proxy?new https.Agent({proxyEnv:{HTTPS_PROXY:proxy},keepAlive:false}):undefined
  const req=https.get(url,{agent,signal:AbortSignal.timeout(120000),headers:{'Accept-Encoding':'gzip','User-Agent':'Qing/0.8',...(etag?{'If-None-Match':etag}:{})},...(process.platform==='darwin'&&fs.existsSync('/etc/ssl/cert.pem')?{ca:fs.readFileSync('/etc/ssl/cert.pem')}:{})},res=>{
   if(res.statusCode===304){res.resume();return resolve(null)}
   if(res.statusCode!==200){res.resume();reject(Error('HTTP '+res.statusCode));return}
   const stream=res.headers['content-encoding']==='gzip'?res.pipe(zlib.createGunzip()):res
   const list=[];let len=0
   res.on('error',reject);stream.on('error',reject)
   stream.on('data',chunk=>{len+=chunk.length;if(len>68000000){req.destroy();reject(Error('oversize'))}else list.push(chunk)})
   stream.on('end',()=>resolve({etag:res.headers.etag,text:Buffer.concat(list).toString('utf8')}))
  })
  req.setTimeout(65000,()=>req.destroy(Error('timeout')));req.on('error',reject)
 })
}
async function refresh(prev={},get=source,now=Date.now()){
 const checks={...prev.checks},versions={...prev.versions},candidates={...prev.candidates},errors=[]
 async function check(name,url,apply){
  try{
   const result=await get(url,checks[name]?.etag)
   if(result)apply(result.text)
   checks[name]={at:now,etag:result?.etag||checks[name]?.etag}
  }catch{errors.push(name)}
 }
 const packageCheck=Promise.all(['cask','formula'].map(async type=>{
  await check(type,'https://formulae.brew.sh/api/'+type+'.json',text=>{
   const data=JSON.parse(text)
   if(!Array.isArray(data)||data.length<500)throw Error()
   const map=new Map(data.map(item=>[item.token||item.name,item.version||item.versions?.stable]))
   for(const r of rows)if(r[type]&&typeof map.get(r[type])==='string')versions[r.id]=map.get(r[type]).slice(0,60)
  })
 }))
 const douyinCheck=check('douyin-open-cli','https://open.douyin.com/api/douyin/v1/cli/version/',text=>{
  const v=JSON.parse(text)
  if(v.err_no!==0||!/^\d+\.\d+\.\d+$/.test(v.data?.latest_version))throw Error()
  versions.douyin=v.data.latest_version
 })
 const repoCheck=check('community','https://raw.githubusercontent.com/punkpeye/awesome-mcp-servers/main/README.md',text=>{
  const names=new Map()
  for(const m of text.matchAll(/^[-*] \[[^\]]+\]\((https:\/\/github\.com\/[\w.-]+\/(?:mcp-server-|mcp-)?[\w.-]+)[)/]/gm)){
   const repo=m[1].split('/').pop(),s=repo.replace(/^(mcp-server-|mcp-)|(-mcp-server|-mcp|_mcp_server|_mcp)$/gi,'')
   if(s!==repo&&slug(s).length>=4&&!names.has(slug(s)))names.set(slug(s),m[1])
  }
  if(names.size<50)throw Error()
  for(const r of rows){
   if(r.mcp&&!r.candidate||['make','comet','clipy','dolphin','just','codex','claude','chatgpt','wireshark-app','homebrew-app','claude-code'].includes(r.id))continue
   const link=names.get(slug(r.id))||names.get(slug(r.name))
   if(link)candidates[r.id]=link
   else delete candidates[r.id]
  }
 })
 const queue=[...new Set(Object.values(adapters).map(x=>x[0]))]
 await Promise.all(Array.from({length:3},async()=>{
  while(queue.length){
   const pkg=queue.shift()
   await check(pkg,'https://registry.npmjs.org/'+pkg.replace('/','%2f')+'/latest',text=>{
    const v=JSON.parse(text)
    if(v.name!==pkg||!/^\d+\.\d+\.\d+[-+.\w]*$/.test(v.version))throw Error()
    versions[pkg]=v.version
   })
  }
 }))
 await Promise.all([packageCheck,repoCheck,douyinCheck])
 return {checked:now,complete:errors.length===0?now:prev.complete||0,checks,versions,candidates,errors}
}
if(!isMainThread&&workerData?.qingSync)refresh(workerData.prev,(url,etag)=>source(url,etag,workerData.proxies?.[new URL(url).host])).then(data=>parentPort.postMessage(data))
function daily(filename,notify,disabled=false,resolve=async()=>({})){
 let value={},running,timer
 try{value=JSON.parse(fs.readFileSync(filename))}catch{}
 function schedule(){
  clearTimeout(timer)
  if(disabled)return
  timer=setTimeout(()=>run().catch(()=>{}),Math.max(15000,Math.min(DAY,(value.checked||0)+(value.errors?.length?3600000:DAY)-Date.now())))
  timer.unref()
 }
 function run(){
  if(running)return running
  if(value.checked&&Date.now()-value.checked<60000)return Promise.resolve(value)
  running=resolve().then(proxies=>new Promise((resolve,reject)=>{
   const worker=new Worker(__filename,{workerData:{qingSync:true,prev:value,proxies}})
   const release=setTimeout(()=>{worker.terminate();reject(Error('更新请求超时'))},480000)
   worker.once('error',reject)
   worker.once('exit',code=>{clearTimeout(release);if(code)reject(Error('更新中断'))})
   worker.once('message',data=>{
    try{fs.writeFileSync(filename+'.tmp',JSON.stringify(data),{mode:0o600});fs.renameSync(filename+'.tmp',filename);value=data;resolve(value)}
    catch{reject(Error('目录写入失败'))}
   })
  })).catch(e=>{value={...value,checked:Date.now(),errors:['网络']};throw e}).finally(()=>{running=null;schedule();notify()})
  return running
 }
 schedule()
 return {run,value:()=>value,busy:()=>!!running}
}
module.exports={daily,refresh,source}
