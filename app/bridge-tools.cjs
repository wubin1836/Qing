'use strict'
const {spawn}=require('node:child_process')
const {randomUUID}=require('node:crypto')
const path=require('node:path'),fs=require('node:fs'),os=require('node:os')
function executable(name){
 if(!/^[a-zA-Z0-9][a-zA-Z0-9_+.-]{0,70}$/.test(name))return null
 const dirs=process.platform==='win32'?(process.env.Path||process.env.PATH||'').split(';'):['/opt/homebrew/bin','/usr/local/bin','/usr/bin','/bin',path.join(os.homedir(),'.local/bin'),path.join(os.homedir(),'.cargo/bin')]
 for(const dir of dirs){
  if(!path.isAbsolute(dir))continue
  const file=path.join(dir,name+(process.platform==='win32'?'.exe':''))
  try{fs.accessSync(file,fs.constants.X_OK);if(fs.statSync(file).isFile())return file}catch{}
 }
 return null
}
function environment(home,node=false){
 const env={HOME:home,USERPROFILE:home,LANG:'zh_CN.UTF-8',PATH:process.platform==='win32'?process.env.Path||process.env.PATH:'/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin',NO_COLOR:'1',DO_NOT_TRACK:'1'}
 for(const k of ['SystemRoot','WINDIR','TMP','TEMP','TMPDIR','ProgramFiles','ProgramFiles(x86)','LOCALAPPDATA','APPDATA','USER','LOGNAME'])if(process.env[k])env[k]=process.env[k]
 if(node){env.ELECTRON_RUN_AS_NODE='1';env.NODE_USE_SYSTEM_CA='1';if(process.platform==='darwin'&&fs.existsSync('/etc/ssl/cert.pem'))env.NODE_EXTRA_CA_CERTS='/etc/ssl/cert.pem'}
 return env
}
function start(spec,args,signal){
 if(!spec.file||!path.isAbsolute(spec.file))throw Error('工具路径无效')
 const js=/\.[cm]?js$/i.test(spec.file)
 const env={...environment(spec.home,js),...spec.env}
 if(spec.install){env.npm_config_cache=path.join(spec.home,'cache');env.npm_config_userconfig=path.join(spec.home,'empty.npmrc')}
 if(signal?.aborted)throw Error('已停止')
 const child=spawn(js?process.execPath:spec.file,[...(js?[spec.file]:[]),...(spec.args||[]),...args],{cwd:spec.home,env,shell:false,windowsHide:true,stdio:'pipe'})
 child.stdin.on('error',()=>{})
 return child
}
function command(spec,args,{signal,ms=12000,text='',size=180000}={}){
 return new Promise((resolve,reject)=>{
  const cp=start(spec,args,signal)
  let data='',err='',done=false
  const end=(e,value)=>{
   if(done)return
   done=true;clearTimeout(timer);signal?.removeEventListener('abort',stop)
   if(cp.exitCode===null)cp.kill()
   if(e)reject(e);else resolve(value)
  }
  const stop=()=>end(Error('已停止，本次没有自动重试。'))
  const timer=setTimeout(()=>end(Error('工具响应超时，请先检查结果。')),ms)
  signal?.addEventListener('abort',stop,{once:true})
  cp.on('error',()=>end(Error('无法启动工具，请检查版本和安装位置。')))
  cp.stdout.setEncoding('utf8').on('data',s=>{data+=s;if(data.length>size)end(Error('输出过长，停止读取。'))})
  cp.stderr.setEncoding('utf8').on('data',s=>{err=(err+s).slice(-8000)})
  cp.on('close',code=>end(code?Error(spec.install?'安装失败，请检查网络、磁盘与软件包版本。':'工具返回错误（'+code+'），请检查输入或授权。') :null,(data||err).trim()))
  cp.stdin.end(text)
 })
}
// One local stdio session per operation. Only tool listing, ping and the
// explicitly selected tool are allowed. Never honor server-side requests to
// open URLs, read files, sample a model or collect credentials.
function mcp(spec,{signal,call,ms=20000}={}){
 const cp=start(spec,[],signal)
 let seq=0,buf='',pending,ended,volume=0
 function fail(e){
  if(ended)return
  ended=e;pending?.reject(e);pending=null;cp.stdin.end()
  if(cp.exitCode===null)cp.kill()
 }
 const timeout=setTimeout(()=>fail(Error('MCP 响应超时。请检查目标软件是否已启动、登录并授权。')),ms)
 const abort=()=>fail(Error('已中止，操作结果需核对。'))
 signal?.addEventListener('abort',abort,{once:true})
 cp.on('error',()=>fail(Error('无法启动 MCP 服务。')))
 cp.on('close',()=>fail(Error('MCP 已断开，请检查软件、参数和登录状态。')))
 cp.stderr.resume()
 const send=v=>cp.stdin.write(JSON.stringify({jsonrpc:'2.0',...v})+'\n')
 cp.stdout.setEncoding('utf8').on('data',str=>{
  if(ended)return
  buf+=str;volume+=str.length
  if(volume>5000000)return fail(Error('MCP 输出超过限制。'))
  let i
  while((i=buf.indexOf('\n'))>=0){
   const s=buf.slice(0,i);buf=buf.slice(i+1)
   if(!s.trim())continue
   let m
   try{m=JSON.parse(s)}catch{continue}
   if(m?.jsonrpc!=='2.0')continue
   if(m.method){if(m.id!=null)send(m.method==='ping'?{id:m.id,result:{}}:{id:m.id,error:{code:-32601,message:'Unsupported'}});continue}
   if(!pending||m.id!==pending.id)continue
   const op=pending;pending=null
   if(m.error||!m.result)op.reject(Error('MCP 拒绝了请求，请检查参数及授权。'))
   else op.resolve(m.result)
  }
 })
 function ask(method,params){
  if(ended)return Promise.reject(ended)
  return new Promise((resolve,reject)=>{const id=++seq;pending={resolve,reject,id};send({id,method,params})})
 }
 return (async()=>{
  const init=await ask('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'Qing',version:'0.99.0'}})
  if(!init.capabilities?.tools||!['2024-11-05','2025-03-26','2025-06-18','2025-11-25','2026-07-28'].includes(init.protocolVersion))throw Error('该服务未声明兼容的工具能力。')
  send({method:'notifications/initialized'})
  const tools=[],names=new Set(),cursors=new Set()
  let cursor
  do{
   const got=await ask('tools/list',cursor?{cursor}:{})
   if(!Array.isArray(got.tools)||tools.length+got.tools.length>600)throw Error('MCP 目录无效或过大。')
   for(const t of got.tools){
    if(!t?.name||typeof t.name!=='string'||names.has(t.name)||t.inputSchema?.type!=='object')throw Error('MCP 工具名重复或参数结构无效。')
    names.add(t.name);tools.push({name:t.name,description:String(t.description||'').slice(0,320),schema:t.inputSchema})
   }
   cursor=got.nextCursor
   if(cursor&&(typeof cursor!=='string'||cursors.has(cursor)||cursors.size>=15))throw Error('MCP 分页异常。')
   cursors.add(cursor)
  }while(cursor)
  if(!call)return tools
  const tool=tools.find(t=>t.name===call.name)
  if(!tool||JSON.stringify(tool)!==call.snapshot)throw Error('工具定义变化，请重新读取和核对。')
  const args=call.args
  if(!args||typeof args!=='object'||Array.isArray(args)||JSON.stringify(args).length>48000)throw Error('请输入 JSON 对象。')
  for(const key of tool.schema.required||[])if(!Object.hasOwn(args,key))throw Error('缺少参数 '+key)
  const r=await ask('tools/call',{name:tool.name,arguments:args})
  const text=(r.content||[]).filter(v=>v.type==='text').map(v=>v.text).join('\n').slice(0,18000)
  if(r.isError)throw Error('工具未完成。请先核对实际结果。')
  return text||JSON.stringify(r.structuredContent||'工具已返回，请在应用内核对。').slice(0,18000)
 })().finally(()=>{clearTimeout(timeout);signal?.removeEventListener('abort',abort);fail(Error('已结束'))})
}
module.exports={command,mcp,environment,executable,randomUUID}
