'use strict'
const fs=require('node:fs/promises'),path=require('node:path')
const {checkWindow}=require('./result-window.cjs')
const {execFile}=require('node:child_process')
const {randomUUID,createHash}=require('node:crypto')
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const {documentBytes}=require('./office.cjs')
function arithmetic(expression){
 const [,a,op,b]=expression.match(/^(\d{1,9}(?:\.\d{1,4})?)([+*/-])(\d{1,9}(?:\.\d{1,4})?)$/)||[]
 if(!op)throw Error('暂时只支持两个数字的四则运算')
 const num=s=>BigInt(s.replace('.','')),den=s=>10n**BigInt((s.split('.')[1]||'').length)
 const l=num(a)*den(b),r=num(b)*den(a),d=den(a)*den(b)
 if(op==='/'&&!r)throw Error('除数不能为 0')
 const [n,q]=op==='*'?[l*r,d*d]:op==='/'?[l,r]:[op==='+'?l+r:l-r,d]
 const scale=100000000n
 if((n*scale)%q!==0n)throw Error('结果超过 8 位小数，暂时无法精确核对。')
 const value=Number(n*scale/q)/Number(scale)
 if(Math.abs(value)>999999999||Number(value.toPrecision(12))!==value)throw Error('结果过长，无法可靠核对。')
 return String(value)
}
function planWork(job,platform){
 const spec={text:['文本编辑','txt'],sheet:['WPS 表格','xlsx'],doc:['WPS 文字','docx']}[job.kind]
 const app=platform==='darwin'?spec[0]:'默认应用'
 const calc=Boolean(job.expression),physical=calc&&platform==='darwin'
 const value=calc?arithmetic(job.expression):null
 const steps=[...(calc?[physical?'打开系统计算器并按键':'在本机计算','核对计算结果']:[]),'写入新文件','用'+app+'打开']
 return {...job,value,physical,steps,app,ext:spec[1]}
}
const wait=t=>new Promise(r=>setTimeout(r,t))
function guard(s){if(s.aborted)throw Error('已停止')}
function workflow({platform,native,apps,folder,openPath,openTimeout,openGenerated,now=Date.now,saved=()=>{}}){
 const dispatch=require('./application-open.cjs').fileOpener(openPath,openTimeout)
 let pending
 const created=new Map()
 function offer(job){
   const data=planWork(job,platform)
   const token=randomUUID()
   pending={data,token,time:now()}
   return {action:'work',token,steps:data.steps,reason:job.expression?job.label+' → '+data.app:'新建'+(data.kind==='doc'?' WPS 文档':'文本文件'),detail:job.text||'把算式和结果写入新的 .'+data.ext+' 文件。',physical:data.physical}
 }
 async function verify(item,s){
   if(!item)throw Error('请在轻点文档目录查找文件。')
   guard(s)
   const {file,data}=item
   const stat=await fs.lstat(file)
   if(!stat.isFile()||stat.isSymbolicLink()||stat.ino!==item.ino)throw Error('文件已被移走或替换。')
   if(stat.size!==item.size||hash(await fs.readFile(file))!==item.sha)throw Error('文件已修改，请到文件位置核对。')
   guard(s)
 }
 async function checkFile(token,s){
   const item=created.get(token)
   await verify(item,s)
   return checkWindow({item,platform,native,verify:()=>verify(item,s)},s)
 }
 async function openDefault(token,s){
   const item=created.get(token)
   if(platform!=='darwin'||!item?.allowDefault)throw Error('请在文件位置选择要使用的软件。')
   await verify(item,s)
   const error=await dispatch(item.file,s)
   guard(s)
   if(error)throw Error('未找到默认应用，请点「显示位置」选择软件。')
   item.usedDefault=true
   return false
 }
 async function openFile(item,s){
   await verify(item,s)
   guard(s)
   const {file,data}=item
   if(openGenerated)return openGenerated(item,s)
   if(platform!=='darwin'){
     const error=await dispatch(file,s)
     guard(s)
     if(error)throw Error('未能打开默认应用。')
     return false
   }
   const bundle=data.kind==='text'?'com.apple.TextEdit':'com.kingsoft.wpsoffice.mac'
   await new Promise((resolve,reject)=>execFile('/usr/bin/open',['-b',bundle,file],{signal:s,timeout:9000},e=>e?reject(Error('系统未能打开'+data.app)):resolve()))
   guard(s)
   try{
     const check=await native('check',{},s)
     guard(s)
     if(check?.screen===false)return false
     const result=await native('document-status',{bundle,name:path.basename(file)},s)
     guard(s)
     return !!result.visible
   }catch{guard(s);return false}
 }
 async function run(token,s,progress){
   const offer=pending
   if(!offer||typeof token!=='string'||!token||(offer.token!==token&&offer.localToken!==token)||now()-offer.time>180000)throw Error('任务已过期，请重新输入。')
   pending=null
   const data={...offer.data}
   const local=token===offer.localToken
   if(local){
     data.physical=false
     data.steps=['保留计算器，改用本机计算',...data.steps.slice(1)]
   }
   let index=0
   function advance(){guard(s);progress({token,index,total:data.steps.length,text:data.steps[index++]})}
   if(data.expression){
     advance()
     let actual=data.value
     if(data.physical){
       const {pid}=await apps.launch('calculator',s)
       guard(s)
       let reading
       try{
         reading=await native('compute',{pid,expression:data.expression,previous:offer.confirmed},s)
       }catch(e){
         guard(s)
         if(e.code!=='AX_DENIED'&&!/未识别到标准计算器|系统未允许轻点按计算器/.test(e.message))throw e
         const localToken=randomUUID()
         pending={data,time:now(),localToken}
         return {localToken,issue:e.code==='AX_DENIED'||/系统未允许/.test(e.message)?'access':'mode'}
       }
       guard(s)
       if(reading.occupied&&/^-?\d+(\.\d+)?$/.test(reading.current)){
         const step=randomUUID(),localToken=randomUUID()
         pending={data,token:step,time:now(),confirmed:reading.current,localToken}
         return {occupied:true,current:reading.current,token:step,localToken}
       }
       actual=reading.display
     }
     advance()
     if(!/^-?\d+(\.\d+)?$/.test(actual)||Number(actual)!==Number(data.value))throw Error('显示的数字与算式不一致，已停止，没有写入文件。')
     data.value=actual
     data.text=data.label+' = '+actual
   }
   advance()
   const bytes=documentBytes(data)
   await fs.mkdir(folder,{mode:0o700,recursive:true})
   if((await fs.lstat(folder)).isSymbolicLink())throw Error('输出目录是链接，已停止写入。')
   const name=(data.expression?'轻点计算-':'轻点文档-')+randomUUID().slice(0,8)+'.'+data.ext
   const file=path.join(folder,name)
   guard(s)
   await fs.writeFile(file,bytes,{flag:'wx',mode:0o600})
   if(!(await fs.readFile(file)).equals(bytes))throw Error('文件写入后未通过校验，请检查输出目录。')
   const item={file,data,ino:(await fs.stat(file)).ino,sha:hash(bytes),size:bytes.length}
   created.set(token,item)
   if(created.size>40)created.delete(created.keys().next().value)
   const summary=data.expression?data.text:'已写入 '+[...data.text].length+' 个字符'
   saved({type:'work',token,index:index-1,item:{id:token,kind:data.kind,name,summary,verified:true,visible:false}})
   advance()
   let visible=false,dispatched=false,timedOut=false
   try{visible=await openFile(item,s);dispatched=true}catch(e){guard(s);timedOut=e.code==='OPEN_PENDING'}
   guard(s)
   item.allowDefault=platform==='darwin'&&!dispatched&&!timedOut
   return {name,visible,dispatched,timedOut,allowDefault:item.allowDefault,token,local,app:data.app,value:data.value,summary,steps:data.steps}
 }
 return {offer,run,openDefault,checkFile,cancel(){pending=null},pathFor(token){return created.get(token)?.file},
   async reopen(token,s){const item=created.get(token);if(!item)throw Error('请在轻点文档目录查找文件。');return openFile(item,s)}}
}
module.exports={workflow,planWork,arithmetic}
