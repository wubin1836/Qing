'use strict'
const fs=require('node:fs/promises'),path=require('node:path')
const {randomUUID,createHash}=require('node:crypto')
const {expectedWindow,checkWindow}=require('./result-window.cjs')
const {execFile}=require('node:child_process')
const {pathToFileURL}=require('node:url')
const {documentBytes}=require('./office.cjs')
const {draftFor}=require('./drafts.cjs')
const {reportOf,brief}=require('./insights.cjs')
const {outputs,revise}=require('./routes.js')
const {browserRequest}=require('./search.js')
const {resultLink,candidate,openBrowser,chooseTitle}=require('./browser.cjs')
const hash=b=>createHash('sha256').update(b).digest('hex')
const wait=t=>new Promise(r=>setTimeout(r,t))
const bundle={board:'com.google.Chrome',doc:'com.kingsoft.wpsoffice.mac',sheet:'com.kingsoft.wpsoffice.mac',text:'com.apple.TextEdit'}
const ext={sheet:'xlsx',doc:'docx',board:'html',text:'txt'}
const labels={calc:'核对算式与结果',video:'Chrome · 匹配 B 站公开标题',live:'测算销量和保本线',sale:'比较六档售价',ad:'按投放回报排序',tasks:'提取行动项',shoot:'生成分镜和提词卡'}
const guard=s=>{if(s.aborted)throw Error('已停止')}
function conductor({native,apps,folder,platform,openPath,openTimeout,external,progress=()=>{},saved=()=>{},now=Date.now,openGenerated,delay=wait}){
 const dispatch=require('./application-open.cjs').fileOpener(openPath,openTimeout)
 let current
 const files=new Map()
 const mac=platform==='darwin'
 function state(j){
   const {token,steps,index,items,detail,reason,paused,problem,retries}=j
   return {action:'route',excerpt:j.index?undefined:j.q.excerpt,occupied:j.occupied,token,steps:steps.map(k=>labels[k]||outputs[k]),index,items:items.map(x=>({...x})),detail,reason,paused,problem,retries,done:index===steps.length,remaining:steps.slice(index).map(k=>outputs[k]).filter(Boolean)}
 }
 function offer(q,{offline,selected}){
   if(q.window&&!selected)throw Error('先选择需要整理的窗口。')
   const search=q.kind==='video'?browserRequest('用 Chrome 在 B 站找一个'+q.value+'视频'):null
   if(q.kind==='video'&&(offline||!search))throw Error(offline?'仅本机已开启，请先关闭再去 B 站。':'请用简短的公开关键词。')
   const report=q.kind==='video'||q.window?null:reportOf(q)
   const detail=q.window?'仅在本机读取刚选定的窗口。提取的文字会写入新文件，请先核对预览。':q.kind==='video'?'在 Chrome 搜索「'+search.query+'」。只读取匹配的 B 站搜索页，可在本机识别标题，不播放视频。':report.summary
   current={token:randomUUID(),q,report,reason:q.title,detail,steps:[q.kind,...q.dest],index:0,items:[],at:now(),retries:0}
   return state(current)
 }
 async function save(kind,report,s){
   const stem='轻点'+({sheet:'数据',doc:'简报',board:'看板',text:'备忘'})[kind]+'-'+randomUUID().slice(0,8)
   const name=stem+'.'+ext[kind],file=path.join(folder,name)
   const bytes=documentBytes({kind,report,stem,text:brief(report)})
   await fs.mkdir(folder,{recursive:true,mode:0o700})
   const parent=await fs.lstat(folder)
   if(!parent.isDirectory()||parent.isSymbolicLink())throw Error('输出目录不可用。')
   guard(s);await fs.writeFile(file,bytes,{flag:'wx',mode:0o600})
   if(!bytes.equals(await fs.readFile(file)))throw Error('文件内容核对失败，已停止。')
   const id=randomUUID()
   const item={kind,file,stem,sha:hash(bytes),ino:(await fs.stat(file)).ino}
   files.set(id,item)
   if(files.size>80)files.delete(files.keys().next().value)
   return {id,name,kind,verified:true,visible:false}
 }
 async function verifyFile(id,s){
    const item=files.get(id)
    if(!item)throw Error('请到轻点文档查看文件。')
    const st=await fs.lstat(item.file)
    if(!st.isFile()||st.ino!==item.ino||st.size>4000000||hash(await fs.readFile(item.file))!==item.sha)throw Error('文件已移动或修改，请自行打开。')
    guard(s)
    return item
 }
 const isExpected=(row,kind,stem)=>expectedWindow(row,kind,stem,platform)
 function verifiedWindow(id){
   const receipt=current?.items.find(entry=>entry.id===id)
   if(!receipt)return
   receipt.visible=true
   receipt.note='窗口已核对'
   delete receipt.needsScreen
 }
 async function checkFile(id,s){
   const item=await verifyFile(id,s)
   const match=await checkWindow({item,platform,native,verify:()=>verifyFile(id,s)},s)
   if(match)verifiedWindow(id)
   return match
 }
 async function reopen(id,s){
   const match=await open(id,s)
   guard(s)
   if(match)verifiedWindow(id)
   return match
 }
 async function openDefault(id,s){
   const item=await verifyFile(id,s)
   if(!mac||!item.allowDefault||!['doc','sheet','text'].includes(item.kind))throw Error('请在文件位置选择要使用的软件。')
   const error=await dispatch(item.file,s)
   guard(s)
   if(error)throw Error('未找到默认应用，请点「位置」选择软件。')
   item.usedDefault=true
   return false
 }
 async function open(id,s,canObserve,paused=()=>false){
   const item=await verifyFile(id,s)
   const {kind,file,stem}=item
   if(mac&&canObserve===undefined){
     try{canObserve=(await native('check',{},s)).screen!==false}catch{canObserve=true}
     guard(s)
   }
   if(paused())return null
   if(openGenerated)return openGenerated(item,s)
   if(mac){
     await new Promise((resolve,reject)=>execFile('/usr/bin/open',['-b',bundle[kind],file],{signal:s,timeout:8000},e=>e?reject(Error('目标应用不可用')):resolve()))
     if(!canObserve||paused())return false
     guard(s)
     if(kind!=='board')return !!(await native('document-status',{bundle:bundle[kind],name:path.basename(file)},s)).visible
   }else if(kind==='board'){
     await openBrowser({platform,external,native},'chrome',pathToFileURL(file).href,s)
   }else if(await dispatch(file,s))throw Error('没有可用的默认应用。')
   for(const t of mac?[100,220,450,700,950]:[280,650]){
     guard(s);if(paused())return false
     await delay(t);guard(s);if(paused())return false
     const rows=await native('list',{},s)
     if(rows.some(r=>isExpected(r,kind,stem)))return true
   }
   return false
 }
 async function source(j,s,read){
   const q=j.q
   if(q.window){
     const text=await read(s)
     guard(s)
     if(text!==q.excerpt)throw Error('内容有变化，请刷新后重新核对。')
     j.report=reportOf(q,text)
   }else if(q.kind==='video'){
     const r=browserRequest('用 Chrome 在 B 站找一个'+q.value+'视频')
     const url=new URL('https://search.bilibili.com/all')
     url.searchParams.set('keyword',r.query)
     if(!j.search)j.search=await openBrowser({native,external,platform},'chrome',url.href,s)
     guard(s)
     let result,hit,matched=false
     if(mac&&j.search.pid)for(const ms of [280,580,860,1100]){
       await delay(ms);guard(s)
       try{const page=await native('public-results',{pid:j.search.pid,query:r.query},s)
        guard(s)
        if(page.matched)matched=true
        if(page.matched&&page.available)result=candidate(page.rows||[],r.key)
        if(result)break
       }catch{guard(s)}
     }
     if(!result&&matched&&mac){
       try{
         guard(s)
         const rows=(await native('list',{},s)).filter(w=>w.pid===j.search.pid&&w.name.includes(r.query)&&/哔哩哔哩|bilibili/i.test(w.name))
         if(rows.length===1){
          const target=rows[0],ident={pid:target.pid,id:target.id}
          const shot=await native('capture',ident,s);guard(s)
          if(shot.name===target.name&&shot.id===target.id&&shot.pid===target.pid&&shot.base64){
            hit=chooseTitle(await native('ocr',{...ident,base64:shot.base64},s),r.key,r.query)
          }
         }
       }catch{guard(s)}
     }
     if(hit){
       j.report=reportOf({...q,source:'本机仅识别到标题，未核实链接。'},hit.text)
     }else if(result){
       j.report=reportOf({...q,source:resultLink(result.bv)},result.title)
     }else{
       j.report=reportOf({...q,kind:'shoot'},q.value)
       j.report.note='已请求搜索，未读到匹配标题。仅依照关键词创作，不代表搜索结果。'
       j.fallback=j.report.note
     }
   }else if(q.kind==='calc'&&j.preserve){
     j.fallback='保留了计算器原读数，按你的选择使用本机计算。'
     j.report.note=j.fallback
   }else if(q.kind==='calc'&&mac){
     const {pid}=await apps.launch('calculator',s);guard(s)
     let answer
     try{answer=await native('compute',{pid,expression:q.value,previous:j.confirmed},s)}catch(e){
       guard(s)
       if(!/基本模式|辅助功能|系统未允许轻点/.test(e.message))throw e
     }
     guard(s)
     if(answer?.occupied&&/^-?\d+(\.\d+)?$/.test(answer.current)){
       j.occupied=answer.current;j.paused=true
       return
     }
     if(!answer){
       j.fallback='计算器有读数或不可用，已保留现场，改用本机精确计算。'
       j.report.note=j.fallback
     }else if(!/^-?\d+(?:\.\d+)?$/.test(answer.display)||Number(answer.display)!==j.report.rows[0][1])throw Error('计算器读数不符，已停止。')
   }
   j.detail=j.report.summary
 }
 function check(j,token){
   if(!j||j.token!==token||j.running||now()-j.at>300000||j.index>=j.steps.length)throw Error('计划已结束或过期，请重新发起。')
 }
 // Resolve immediately when the user takes over, even during a long listening window.
 function transition(j,s,ms){
   if(j.pauseRequested||s.aborted)return
   return new Promise((resolve,reject)=>{
     let timer
     const finish=err=>{
       clearTimeout(timer)
       s.removeEventListener('abort',wake)
       if(j.wake===wake)delete j.wake
       if(err)reject(err);else resolve()
     }
     const wake=()=>finish()
     j.wake=wake
     s.addEventListener('abort',wake,{once:true})
     if(delay===wait)timer=setTimeout(wake,ms)
     else Promise.resolve().then(()=>delay(ms)).then(wake,finish)
   })
 }
 async function run(token,s,read,clear=false,listening=false,preserve=false){
   const j=current
   check(j,token)
   if(preserve===true){
     if(!j.occupied||clear===true||j.q.kind!=='calc')throw Error('请在保留读数与清零之间选择一项。')
     j.preserve=true;delete j.occupied;delete j.confirmed
   }else if(j.occupied){
     if(clear!==true)throw Error('需要确认清零')
     j.confirmed=j.occupied;delete j.occupied
   }
   const listenFrom=listening===true&&!j.index?now():null
   if(j.paused)delete j.canObserve // The user may grant or revoke recording during a pause.
   j.running=true;j.paused=false;j.problem=''
   try{
    while(j.index<j.steps.length){
     guard(s)
     const k=j.steps[j.index]
     const emit=extra=>progress({route:{...state(j),...extra}})
     emit({})
     guard(s)
     if(j.index&&j.pauseRequested){j.paused=true;j.pauseRequested=false;break}
     if(j.index===0){
       await source(j,s,read);guard(s)
       if(j.occupied){j.token=randomUUID();j.at=now();return state(j)}
       j.items.push({kind:k,summary:j.report.summary,note:j.fallback||j.report.note,verified:true})
     }else if(['wechat','lark'].includes(k)){
       const item={kind:k,draft:draftFor(j.q.kind,j.report,k),verified:true}
       j.items.push(item)
       saved({type:'route',token,index:j.index,item:{...item}})
       guard(s)
     }else{
       // Once created, a file is never regenerated in a retry.
       const result=await save(k,j.report,s)
       j.items.push(result)
       saved({type:'route',token,index:j.index,item:{...result}})
       guard(s)
       if(!j.pauseRequested&&mac&&j.canObserve===undefined){
         try{j.canObserve=(await native('check',{},s)).screen!==false}
         catch{j.canObserve=true}
         guard(s)
       }
       if(!j.pauseRequested){
         try{result.visible=await open(result.id,s,j.canObserve,()=>!!j.pauseRequested);if(result.visible!==null)result.dispatched=true;else result.visible=false}
         catch(e){guard(s);result.dispatched=false;result.timedOut=e.code==='OPEN_PENDING'}
       }
       guard(s)
       if(result.timedOut){
         result.note='默认应用未回应，已保存文件'
       }else if(!result.visible&&j.pauseRequested){
         result.note=result.dispatched?'已暂停，未确认窗口':'已保存，暂未打开'
       }else if(!result.visible&&j.canObserve===false&&result.dispatched){
         result.note='文件已核对，缺少录屏权限，未确认窗口'
         result.needsScreen=true
       }else if(!result.visible){
         const office=mac&&['doc','sheet'].includes(k)
         if(j.canObserve!==false){
           j.retries++
           emit({repair:'文件已写好，正在复查应用窗口'})
           try{
             const {stem}=await verifyFile(result.id,s)
             const rows=await native('list',{},s)
             guard(s)
             result.visible=rows.some(r=>isExpected(r,k,stem))
           }catch{guard(s)}
           if(!result.visible&&!j.pauseRequested&&office&&result.dispatched&&!openGenerated){
             // A late window may appear after the first observation. Do not open a second copy.
             await delay(320);guard(s)
             if(!j.pauseRequested){
               try{result.visible=await checkFile(result.id,s)}
               catch{guard(s)}
             }
           }
         }
         if(result.visible)result.note='已重新找到窗口'
         else if(!result.dispatched){
           if(mac&&k!=='board'){
             result.allowDefault=true
             files.get(result.id).allowDefault=true
           }
           result.note=(k==='board'?'Chrome':office?'WPS':mac?'文本编辑':'默认应用')+' 未打开，文件已保留'
         }else result.note='文件已核对，未确认窗口'
       }
     }
     j.index++;j.at=now()
     if(j.index<j.steps.length){
       emit({})
       // Only a fast first step can outrun the microphone. Slow steps already
       // give time to speak. Keep subsequent and non-voice transitions unchanged.
       const elapsed=listenFrom===null?0:Math.max(0,now()-listenFrom)
       const ms=listenFrom!==null&&j.index===1?Math.max(230,1050-elapsed):230
       await transition(j,s,ms)
       guard(s)
       if(j.pauseRequested){j.paused=true;j.pauseRequested=false;break}
     }
    }
    if(j.index===j.steps.length)current=null
    return state(j)
   }catch(e){
     guard(s)
     j.problem=e.message;j.paused=true;j.pauseRequested=false
     // Once a result is verified, recovery advances past it even if dispatch failed.
     const committed=j.items[j.index]
     if(committed?.verified){
       if(committed.name&&!committed.visible)committed.note='文件已保存，未确认窗口'
       j.index++;j.at=now()
       if(j.index===j.steps.length){current=null;j.paused=false;return state(j)}
     }
     if(j.index===0&&j.q.kind==='calc')current=null
     return {...state(j),blocked:!current}
   }finally{
     if(s.aborted&&current===j)current=null
     j.running=false
   }
 }
 function change(token,text){
   const j=current;check(j,token)
   if(!j.paused||!j.index||typeof text!=='string'||text.length>120)throw Error('请先暂停，再调整剩下的操作。')
   const steps=[...j.steps.slice(0,j.index),...revise(text,j.steps.slice(j.index),j.steps.slice(1,j.index))]
   if(steps.length>7||new Set(steps).size!==steps.length)throw Error('已有同类结果，未重复执行。')
   j.steps=steps;j.token=randomUUID();j.at=now();j.problem=''
   if(j.index===steps.length)current=null
   return state(j)
 }
 return {offer,run,change,open,reopen,openDefault,checkFile,pathFor:id=>files.get(id)?.file,cancel(){current=null},pause(token){if(!current?.running||(token!==undefined&&current.token!==token))return false;current.pauseRequested=true;current.wake?.();return true}}
}
module.exports={conductor,revise}
