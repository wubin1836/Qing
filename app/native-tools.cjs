'use strict'
// Only a versioned vendor archive with BOTH pinned hashes can supply a managed executable.
const path=require('node:path'),fs=require('node:fs'),https=require('node:https'),crypto=require('node:crypto')
const execFile=require('node:util').promisify(require('node:child_process').execFile)
const spec=require('./native-tools.json').douyin
const host='lf-aihub.douyinpic.com'
const sha=b=>crypto.createHash('sha256').update(b).digest('hex')
async function fetchBinary(lock,resolve){
 const proxy=(await resolve?.())?.[host]
 const agent=proxy?new https.Agent({proxyEnv:{HTTPS_PROXY:proxy},keepAlive:false}):undefined
 return new Promise((ok,fail)=>{
  const url='https://'+host+'/obj/developer/douyin-open-cli/'+lock.archive
  https.get(url,{agent,...(process.platform==='darwin'&&fs.existsSync('/etc/ssl/cert.pem')?{ca:fs.readFileSync('/etc/ssl/cert.pem')} : {}),signal:AbortSignal.timeout(120000)},res=>{
   res.on('error',fail)
   if(res.statusCode!==200){res.resume();return fail(Error('下载失败'))}
   let bytes=0
   const chunks=[]
   res.on('data',v=>{bytes+=v.length;if(bytes>lock.size)res.destroy(Error('长度错误'));else chunks.push(v)})
   res.on('end',()=>ok(Buffer.concat(chunks)))
  }).on('error',fail)
 })
}
function nativeTools(root,resolve,download=fetchBinary){
 const slot=spec.platforms[process.platform+'-'+process.arch]
 const file='douyin-open-cli'+(process.platform==='win32'?'.exe':'')
 const dir=path.join(root,'douyin-'+spec.version),bin=path.join(dir,file)
 let running,previous=''
 function ready(){
  if(!slot)return
  try{
   const st=fs.lstatSync(bin)
   if(!st.isFile()||st.size!==slot.bytes)return
   const id=[st.dev,st.ino,st.ctimeMs,st.mtimeMs].join('-')
   if(id!==previous){
    if(sha(fs.readFileSync(bin))!==slot.executable)return
    fs.accessSync(bin,fs.constants.X_OK);previous=id
   }
   return bin
  }catch{}
 }
 async function setup(){
  if(!slot)throw Error('当前平台暂不支持。')
  if(ready())return true
  const tmp=fs.mkdtempSync(path.join(root,'.download-'))
  try{
   const bytes=await download(slot,resolve)
   if(bytes.length!==slot.size||sha(bytes)!==slot.sha256)throw Error('安装包校验失败。')
   const archive=path.join(tmp,slot.archive)
   fs.writeFileSync(archive,bytes,{mode:0o600,flag:'wx'})
   const tar=process.platform==='win32'?path.join(process.env.SystemRoot,'System32','tar.exe'):'/usr/bin/tar'
   const {stdout}=await execFile(tar,['-xOf',archive,file],{encoding:'buffer',maxBuffer:slot.bytes+4096,timeout:30000,windowsHide:true,env:process.platform==='win32'?{SystemRoot:process.env.SystemRoot}:{PATH:'/usr/bin:/bin'}})
   if(stdout.length!==slot.bytes||sha(stdout)!==slot.executable)throw Error('程序校验失败。')
   fs.writeFileSync(path.join(tmp,file),stdout,{mode:0o700,flag:'wx'})
   if(fs.existsSync(dir)&&!fs.lstatSync(dir).isDirectory())throw Error('工具目录无效。')
   fs.mkdirSync(dir,{recursive:true,mode:0o700})
   fs.renameSync(path.join(tmp,file),bin)
   if(!ready())throw Error('安装未完成。')
   return true
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 }
 return {ready,install(){
   if(!running)running=setup().catch(()=>{throw Error('抖音 CLI 未完成安装，请检查网络与版本后重试。')}).finally(()=>{running=null})
   return running
 }}
}
module.exports={nativeTools}
