'use strict'
const {randomUUID}=require('node:crypto')
const {blockedWindow,run,risk}=require('./core.cjs')
const {intent,localPlan,clean}=require('./local.cjs')
const {guidePath}=require('./guide-path.js')
const {launcher,launchIntent}=require('./apps.cjs')
const {workRequest}=require('./work.js')
const {workflow}=require('./work.cjs')
const {browserRequest}=require('./search.js')
const {openBrowser,candidate,resultLink,chooseTitle}=require('./browser.cjs')
const {spawn}=require('node:child_process')
const path=require('node:path')
const Routes=require('./routes.js')
const {conductor}=require('./conductor.cjs')
const {sequenceFor,harmless,namedChoices,settled,excerpt}=require('./live.cjs')
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
function makeNative(dir) {
  const readLive=process.platform==='darwin'&&require('./live-ocr.cjs').liveOCR(path.join(dir,'Window'))
  return function native(cmd,params={},signal){
    if(cmd==='ocr'&&params.live===true&&signal&&readLive)return readLive(params.base64,signal)
    const win=process.platform==='win32'
    const exe=win?path.join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'):path.join(dir,'Window')
    const args=win?['-NoLogo','-NoProfile','-NonInteractive','-File',path.join(dir,'Window.ps1')]:[]
    return new Promise((resolve,reject)=>{
      if(signal?.aborted)return reject(Error('已取消'))
      const child=spawn(exe,args,{windowsHide:true,stdio:['pipe','pipe','ignore'],signal,timeout:16000})
      const failed=()=>reject(Error(signal?.aborted?'已取消':'系统窗口组件未能响应，检查系统权限后重试'))
      child.on('error',failed);child.stdin.on('error',failed)
      let data=''
      child.stdout.setEncoding('utf8')
      child.stdout.on('data',b=>{data+=b;if(data.length>12e6)child.kill()})
      child.on('close',code=>{
        if(code!==0||signal?.aborted)return failed()
        try {
          const result=JSON.parse(data)
          if(result.error)reject(Object.assign(Error(result.error),{code:result.code}))
          else resolve(result)
        }catch{failed()}
      })
      child.stdin.end(JSON.stringify({...params,cmd}))
    })
  }
}
const same=(a,b)=>a&&b&&['id','pid','name','app','w','h'].every(k=>a[k]===b[k])
// Both native readers stop at 200. A shortened MCP preview can omit a
// second target even below that ceiling. Never infer uniqueness in either.
const partialLabels=(snap,rows)=>snap.limited||rows.length>=200
const labelLimit='文字数量达到识别上限，无法排除同名按钮。请放大目标区域或手动标点。'
function difference(a,b,p){
  if(!a||!b||a.length!==b.length||a.length!==96*96*4)return true
  let n=0,local=0
  for(let j=0;j<96*96;j++){
    const i=j*4,d=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])
    if(d>110) {
      n++
      if(Math.abs(j%96-96*p.x)<5&&Math.abs(Math.floor(j/96)-96*p.y)<5)local++
    }
  }
  return n>320||local>6
}
function session({native,folder,openPath,openTimeout,external,bitmap,getConfig,ask=run,foreground,restore,highlight,now=Date.now,platform=process.platform,progress=()=>{}}){
  const apps=launcher(native,platform)
  // File receipts are independent of transient activity / progress windows.
  const saved=receipt=>progress({saved:receipt})
  const work=workflow({native,apps,folder,platform,openPath,openTimeout,now,saved})
  const tour=conductor({native,apps,folder,platform,openPath,openTimeout,external,progress,now,saved})
  let waiting=null,videoOffer=null,reviewOffer=null
  let windows=[],selection=null,preview=null,pending=null,active=null,context=[],stepList=[],lastTask=''
  let reviewing=null,watch=null,picker=null
  function stopObserve(){
    watch?.controller.abort()
    watch=null
  }
  function clearPreview(){
    selection=preview=null;context=[];stepList=[];lastTask=''
  }
  function requireFrame(id){
    if(id!==undefined&&id!==(preview?.frameId??null))throw Error('窗口预览已改变，请重新选择窗口。')
  }
  function abort(reset=false){
    picker?.abort();picker=null
    stopObserve();reviewing?.abort();reviewing=null
    tour.cancel();work.cancel();active?.abort();active=null;pending=null;waiting=videoOffer=reviewOffer=null
    if(reset){windows=[];clearPreview()}
  }
  function start(){
    abort();active=new AbortController();return active.signal
  }
  function guard(s){if(s.aborted||(s!==active?.signal&&s!==watch?.controller.signal))throw Error('已停止')}
  // Browsing the picker must not cancel an approved workflow or its pending action.
  async function list(s){
    const rows=await native('list',{},s)
    if(picker?.signal!==s)guard(s)
    windows=rows.filter(w=>w.pid!==process.pid&&w.id&&typeof w.name==='string'&&!blockedWindow.test(w.app+' '+w.name)&&!/lingdrop|^qing(?:\.exe)?$|轻点(?: Qing)? · 中文桌面助手/i.test(w.app)).slice(0,90)
    return windows.map(({id,name,app})=>({id,name,app}))
  }
  async function selectWindows(){
    picker?.abort()
    const request=picker=new AbortController()
    try{return await list(request.signal)}
    finally{if(picker===request)picker=null}
  }
  async function capture(s,sel){
    const data=await native('capture',{pid:sel.pid,id:sel.id},s);guard(s)
    if(!same(data,sel)||!data.base64)throw Error('窗口已切换或大小改变，请重新选择')
    return data
  }
  async function readFrame(s,sel,fresh){
    const data=fresh||await capture(s,sel)
    const screen={url:'data:image/jpeg;base64,'+data.base64,width:data.width,height:data.height}
    if(platform==='darwin'&&data.workspaceBar===true&&data.app==='Blender'&&data.h===sel.h)
      Object.defineProperty(screen,'workspaceHeight',{value:data.h})
    const {provider}=getConfig()
    let ocr,limited=false
    if(provider==='mcp'){
      const rows=await native('ocr',{pid:sel.pid,id:sel.id,base64:data.base64},s)
      guard(s)
      if(getConfig().provider!==provider)throw Error('连接方式改变，请重新选择窗口。')
      // An empty result is a valid local preview while a document is loading.
      // Keep [] distinct from an API image (undefined), and never reuse the last text.
      limited=rows.length>160
      ocr=rows.filter(r=>typeof r.text==='string'&&r.text.slice(0,160).trim()&&r.x>0&&r.x<1&&r.y>0&&r.y<1).slice(0,160).map((r,i)=>({id:i+1,text:r.text.slice(0,160),x:r.x,y:r.y}))
    }
    return {frameId:randomUUID(),screen,ocr,limited,provider,at:now()}
  }
  function attachment(sel,frame){
    return {frameId:frame.frameId,screen:frame.screen,ocr:frame.ocr?.map(t=>t.text).join('\n'),name:sel.name,app:sel.app}
  }
  async function prepare(s,sel,fresh){
    const frame=await readFrame(s,sel,fresh)
    guard(s)
    selection=sel;preview=frame
    return attachment(sel,frame)
  }
  // Blender prefixes a modified document with "* " when a workspace enters
  // edit mode. Permit only this addition, and only to produce a new preview
  // after a confirmed local click. Never reuse a plan against a changed title.
  async function afterClick(s,target,snap,plan){
    if(!snap.screen.workspaceHeight||plan.action!=='click'||!plan.local)
      return prepare(s,target)
    const data=await native('capture',{id:target.id,pid:target.pid},s)
    guard(s)
    if(!data?.base64||data.workspaceBar!==true)throw Error('窗口已改变')
    if(same(target,data))return prepare(s,target,data)
    if(target.name.startsWith('*')||data.name!=='* '+target.name)throw Error('文档已切换')
    const marked=Object.freeze({...target,name:data.name})
    if(!same(marked,data))throw Error('窗口已改变')
    return prepare(s,marked,data)
  }
  function validWatch(w){
    return w===watch&&!w.controller.signal.aborted&&!pending&&w.target===selection&&w.prev===preview&&
      now()-w.prev.at<=180000&&getConfig().provider===w.prev.provider
  }
  // Never substitute the result of a background OCR job for an image the user saw.
  // The renderer acknowledges a staged frame only while the same watch is active.
  async function observe(frameId){
    requireFrame(frameId)
    if(!selection||!preview||pending||now()-preview.at>180000)throw Error('窗口跟随已结束，请刷新。')
    stopObserve()
    const w=watch={controller:new AbortController(),prev:preview,target:selection}
    const s=w.controller.signal
    try{
      if(!validWatch(w))throw Error('连接已改变，跟随已暂停。')
      const fresh=await capture(s,w.target)
      if(!validWatch(w))throw Error('跟随已暂停。')
      if(w.prev.screen.url==='data:image/jpeg;base64,'+fresh.base64)return null
      const frame=await readFrame(s,w.target,fresh)
      guard(s)
      if(!validWatch(w)||frame.provider!==w.prev.provider)throw Error('跟随已暂停。')
      w.frame=frame
      return attachment(w.target,frame)
    }finally{
      if(w===watch&&!w.frame)stopObserve()
    }
  }
  function acceptObservation(id){
    const w=watch
    if(!w?.frame||w.frame.frameId!==id)return false
    const ok=validWatch(w)
    if(ok)preview=w.frame
    stopObserve()
    return ok
  }
  async function choose(id){
    const row=windows.find(w=>w.id===id)
    const sel=row&&Object.freeze({...row})
    const s=start()
    clearPreview()
    if(!sel)throw Error('请选择列表中的窗口')
    return prepare(s,sel)
  }
  async function sightTarget(frameId,signal,duplex=false,watching=false,drive=false){
    requireFrame(frameId)
    const target=selection,snap=preview
    if(!target||!snap||pending||!(duplex&&watching)&&now()-snap.at>180000)throw Error('请刷新窗口预览后开始实况。')
    if(!duplex&&snap.provider!=='api'||getConfig().provider!==snap.provider)throw Error('实况需要 AI-HIVE API 连接。')
    // Re-enumerating ScreenCaptureKit sources can stall behind an active
    // stream. Recheck the exact OS window and owner, never a title search.
    const rows=drive&&watching?[await native('info',{id:target.id,pid:target.pid},signal)]:await native('list',{},signal)
    if(signal.aborted||target!==selection||preview!==snap||!rows.some(r=>same(r,target))||getConfig().provider!==snap.provider)throw Error('窗口或连接已改变，请重新选择。')
    return target
  }
  async function sightTurn({frameId,mode,task,frames,pcm,signal,verify=()=>{}},recognize){
    verify()
    if(signal?.aborted)throw Error('已停止')
    requireFrame(frameId)
    if(!selection||pending||preview?.provider!=='api'||getConfig().provider!=='api')throw Error('窗口或连接已改变。')
    const s=start(),target=selection
    // A late cancellation belongs only to this turn, never a newer approval.
    const cancel=()=>{if(active?.signal===s)active.abort()}
    signal?.addEventListener('abort',cancel,{once:true})
    const current=()=>{
      guard(s);verify();requireFrame(frameId)
      if(target!==selection||getConfig().provider!=='api')throw Error('窗口或连接已改变。')
    }
    try{
      // A literal navigation sequence is already a plan. Never send a voice
      // correction, an ambiguous match or a display-inferred action down this path.
      const chain=mode==='act'&&!pcm?sequenceFor(task):null
      if(chain){
        const snap=await readFrame(s,target);guard(s)
        const rows=chain[0].scroll?[]:await read(s,snap);current()
        if(chain[0].click&&partialLabels(snap,rows))return {result:{local:true,action:'answer',reason:labelLimit}}
        const plan=localPlan(chain[0],rows,snap.screen,'act')
        const options=offerChoices(chain,rows,snap)
        if(options){
          stepList=[];lastTask=task;preview=snap
          return {result:options,attached:attachment(target,snap)}
        }
        if(!plan||!harmless(plan,rows,true))return {result:{local:true,action:'answer',reason:'未能唯一确认第一步的导航按钮。请核对窗口后再试。'}}
        stepList=[];lastTask=task;preview=snap
        const id=randomUUID()
        pending={id,plan,snap,at:now(),target,chain}
        return {result:{...plan,id,chain:chain.length},attached:attachment(target,snap)}
      }
      const config=await getConfig(true);current()
      if(config.provider!=='api'||!config.key)throw Error('请先绑定 AI-HIVE API。')
      // Capture the final reference through the trusted native bridge. Never map
      // coordinates from compressed motion samples to the real desktop.
      const snap=await readFrame(s,target);current()
      if(snap.provider!=='api')throw Error('连接方式改变。')
      const result=await recognize({mode,task,frames,pcm,key:config.key,screen:snap.screen,signal:s})
      current()
      if(mode==='ask'||!['point','click','scroll','type'].includes(result.action))
        return {result:{action:'answer',reason:result.reason}}
      const fresh=await capture(s,target);current()
      if(difference(bitmap(snap.screen.url),bitmap('data:image/jpeg;base64,'+fresh.base64),result)){
        return {result:{action:'answer',reason:'分析时画面发生变化，已放弃旧位置。请刷新后再试。'},stale:true}
      }
      const id=randomUUID()
      const plan=mode==='guide'?{...result,action:'point'}:result
      stepList=[];lastTask=task;preview=snap
      pending={id,plan,snap,at:now(),target}
      return {result:{...plan,id},attached:attachment(target,snap)}
    }finally{
      signal?.removeEventListener('abort',cancel)
      if(active?.signal===s)active=null
    }
  }
  async function refresh(frameId){
    requireFrame(frameId)
    if(!selection)throw Error('请先选择窗口')
    const s=start()
    try{return await prepare(s,selection)}
    catch(e){if(active?.signal===s)clearPreview();throw e}
  }

  const io={native,platform,external}
  async function search(req){
    abort(true)
    const s=start()
    const url=new URL('https://search.bilibili.com/all')
    url.searchParams.set('keyword',req.query)
    let browser=req.browser
    if(!browser&&platform==='darwin'){
      try{if((await apps.list(false,s)).some(item=>item.id==='chrome'))browser='chrome'}catch{guard(s)}
      guard(s)
    }
    const {pid,name}=await openBrowser(io,browser,url.href,s)
    guard(s)
    const result={action:'search',query:req.query,name,reason:'已在 '+name+' 发起 B 站搜索「'+req.query+'」。'}
    if(req.pick&&pid>0&&platform==='darwin'){
      for(const delay of [350,650,950,1150]){
        await wait(delay);guard(s)
        let response
        try{response=await native('public-results',{pid,query:req.query},s)}catch{guard(s);break}
        guard(s)
        if(response?.matched)result.matched=true
        if(!response?.available)break
        const video=candidate(response.rows||[],req.key)
        if(video){
          const token=randomUUID()
          videoOffer={token,bv:video.bv,browser,at:now()}
          return {...result,token,title:video.title,reason:'在 '+name+' 的 B 站搜索结果中找到一条视频。'}
        }
      }
    }
    if(req.pick&&result.matched&&pid){
      const id=randomUUID()
      reviewOffer={id,pid,key:req.key,query:req.query,at:now()}
      return {...result,review:id,reason:'已在 '+name+' 打开「'+req.query+'」搜索页。网页没有提供可读的视频链接，可以用本机识别挑选标题。'}
    }
    if(req.pick)result.reason+=' 暂时没能从页面确认具体视频，可以在浏览器里查看结果。'
    return result
  }
  async function reviewSearch(id){
    const offer=reviewOffer
    if(!offer||offer.id!==id||now()-offer.at>180000)throw Error('搜索已过期，请重新搜索。')
    const s=start()
    reviewOffer=offer
    await list(s);guard(s)
    const pages=windows.filter(w=>w.pid===offer.pid&&w.name.includes(offer.query)&&/哔哩哔哩|bilibili/i.test(w.name))
    if(pages.length!==1)throw Error('未找到唯一的搜索页。请切到原来的 B 站标签，再重试。')
    const attached=await prepare(s,pages[0])
    const rows=await read(s,preview)
    guard(s)
    const hit=chooseTitle(rows,offer.key,offer.query)
    if(!hit){
      selection=preview=null
      throw Error('当前页没有识别到匹配标题。请等视频列表加载好，或滚动页面再试。')
    }
    const plan={action:'point',x:hit.x,y:hit.y,label:hit.text,local:true,reason:'在搜索页找到「'+hit.text+'」。可以在原窗口标出它的位置。'}
    const token=randomUUID()
    pending={id:token,plan,snap:preview,at:now(),target:selection}
    reviewOffer=null
    return {attached,plan:{id:token,...plan}}
  }
  async function openVideo({token,offline}){
    const item=videoOffer
    if(offline||getConfig().offline)throw Error('仅本机模式已开启，未打开视频。')
    if(!item||item.token!==token||now()-item.at>180000)throw Error('这条推荐已过期，请重新搜索')
    const s=start()
    await openBrowser(io,item.browser,resultLink(item.bv),s);guard(s)
    return true
  }
  async function resume(){
    const current=waiting
    if(!current||now()-current.at>600000)throw Error('原任务已过期，请重新选择窗口')
    const s=start()
    return follow(current.id,current.task,current.opened,s)
  }

  async function openApp({id,task=''}){
    abort(true)
    const s=start()
    const opened=await apps.launch(id,s)
    guard(s)
    if(!task){waiting={id,task,opened,at:now()};return {action:'launched',local:true,appId:id,name:opened.name,reason:'已打开「'+opened.name+'」。要继续操作，可接入它的窗口。'}}
    return follow(id,task,opened,s)
  }
  async function follow(id,task,opened,s){
    const result={action:'launched',local:true,appId:id,name:opened.name,task}
    const note='已启动「'+opened.name+'」。'
    try{
      waiting={id,task,opened,at:now()}
      for(const pause of [180,350,650,1000,1200]){
        await wait(pause);guard(s)
        await list(s)
        const matches=windows.filter(opened.match)
        if(!matches.length)continue
        if(matches.length>1)return {...result,reason:note+'有多个可见窗口，请选择要操作的那一个。',choices:matches.map(({id,name})=>({id,name}))}
        const attached=await prepare(s,matches[0])
        guard(s)
        waiting=null
        const mode=/^(?:请|帮我)?(?:找|指|圈|标出)/.test(task)?'guide':'act'
        const cmd=intent(task,mode)
        let suggested
        if(cmd){
          try{
            const rows=cmd.scroll?[]:await read(s,preview)
            guard(s)
            const plan=localPlan(cmd,rows,preview.screen,mode)
            if(plan&&['point','click','type','scroll'].includes(plan.action)){
              const token=randomUUID()
              pending={id:token,plan,snap:preview,at:now(),target:selection}
              suggested={...plan,id:token}
            }
          }catch{guard(s)}
        }
        return {...result,attached,suggested,reason:note+'窗口已就绪，仅在本机预览。'}
      }
      return {...result,reason:note+'还没有可用窗口。请打开文档或取消最小化，再选择窗口。'}
    }catch(e){guard(s);return {...result,permission:e.code==='SCREEN_DENIED',reason:note+e.message}}
  }
  async function read(s,snap){
    if(snap.ocr)return snap.ocr
    if(snap.textRows)return snap.textRows
    const rows=await native('ocr',{id:selection.id,pid:selection.pid,base64:snap.screen.url.split(',')[1]},s)
    guard(s)
    if(!Array.isArray(rows))throw Error('没有识别到文字')
    snap.textRows=rows
    return rows
  }
  // The user operates the target. Only acknowledge a step on an explicit
  // confirmation, and resolve each new label against the current window.
  async function locateGuide(s,labels,index,snap){
    const label=labels[index]
    const rows=await read(s,snap)
    guard(s)
    const match=localPlan({text:clean(label)},rows,snap.screen,'guide')
    const found=match?.action==='point'
    const missing=rows.length?'还没看到「'+label+'」。请在原窗口展开对应面板，再重新查找。':'暂未识别到文字。等原窗口加载完，或放大文字后点「重新查找」。'
    const plan=found?{...match,reason:'请在「'+selection.app+'」中点「'+match.label+'」。'}:
      {local:true,action:'answer',reason:match?.reason||missing}
    const id=randomUUID()
    const guidePath={labels:[...labels],index,found}
    pending={id,plan,snap,at:now(),target:selection,walk:{labels,index,found}}
    return {id,...plan,guidePath}
  }
  async function advanceGuide({id,frameId,retry=false}={}){
    const p=pending
    if(!p?.walk||p.id!==id||p.snap!==preview||p.target!==selection||frameId!==p.snap.frameId||now()-p.at>60000)
      throw Error('这次指引已失效，请重新选择窗口并发送指令。')
    const {labels,index,found}=p.walk
    if(retry!==true&&(!found||retry!==false))throw Error('尚未定位这一步，请重新查找。')
    const s=start()
    const n=retry?index:index+1
    try{
      if(n===labels.length){
        clearPreview()
        return {finished:true,total:n}
      }
      if(getConfig().provider!==p.snap.provider)throw Error('连接方式改变，请重新选择窗口。')
      const snap=await readFrame(s,p.target)
      guard(s)
      if(snap.provider!==p.snap.provider)throw Error('连接方式改变，请重新选择窗口。')
      const result=await locateGuide(s,labels,n,snap)
      guard(s)
      preview=snap
      return {attached:attachment(selection,snap),result}
    }catch(e){
      if(active?.signal===s){pending=null;clearPreview()}
      throw e
    }finally{if(active?.signal===s)active=null}
  }
  async function send({task,mode='act',continuing=false,offline=false,turn,frameId,guideOnly=false,materials}){
    if(materials&&(mode!=='ask'||continuing||frameId||preview||guideOnly))throw Error('附件仅用于单独问答。')
    if(typeof task!=='string'||task.length>5000)throw Error('指令最多 5000 字')
    const path=mode==='guide'&&!continuing?guidePath(task):null
    if(guideOnly&&!path)throw Error('指引内容已改变，请重新核对。')
    if(path){
      requireFrame(frameId)
      const snap=preview
      if(!selection||!snap||now()-snap.at>180000||snap.provider!==getConfig().provider)throw Error('请重新选择窗口。')
      const s=start()
      try{
        if(path.error)return {local:true,action:'answer',reason:path.error}
        if(path.labels.some(t=>!clean(t)||risk.test(clean(t))||blockedWindow.test(t)))
          return {local:true,action:'manual',reason:'步骤中包含敏感操作或无法确定的目标，请你亲自核对。'}
        stepList=[];lastTask=task
        return await locateGuide(s,path.labels,0,snap)
      }finally{if(active?.signal===s)active=null}
    }
    if(!continuing&&!materials){
      const route=Routes.parse(task)
      if(mode!=='act'&&(route||workRequest(task)||browserRequest(task)||launchIntent(task))){
        return {action:'switch',local:true,reason:mode==='ask'?'问一问只提供答案。要执行这条指令，请切到「帮我做」。':'指给我会逐步标出按钮，由你点击并确认。要让轻点执行计划，请切到「帮我做」。'}
      }
      if(route){
        if(route.window)requireFrame(frameId)
        if(route.window&&(!selection||!preview||now()-preview.at>180000))throw Error('请重新选择窗口。')
        abort(!route.window)
        if(route.window){
          const s=start()
          const lines=await read(s,preview)
          guard(s);active=null
          route.excerpt=excerpt(lines,selection)
          if(!route.excerpt)throw Error('没有识别到可用于整理的正文。请放大文字并重新选择窗口。')
        }
        const offered=tour.offer(route,{offline:offline||getConfig().offline,selected:selection})
        if(route.window)offered.reference=true
        return offered
      }
      if(mode==='act'&&/→|->/.test(task)&&!workRequest(task))throw Error('没有识别出完整流程。请按快捷指令的格式修改，未启动应用。')
      const workflowRequest=workRequest(task)
      if(workflowRequest){abort(true);return work.offer(workflowRequest)}
      const request=browserRequest(task)
      if(request){
        if(offline||getConfig().offline)throw Error('仅本机模式已开启，没有把关键词发给 B 站。请关闭「仅本机」后再搜索。')
        return search(request)
      }
      const app=launchIntent(task)
      if(app)return openApp(app)
      if(/^(?:(?:麻烦|请)?你?)?(?:帮我|给我)?(?:打开|启动|切换到|唤起|运行|切到)/.test(task)&&!preview)throw Error('没有匹配到软件。选择「打开软件」查看本机列表，或先选择要操作的窗口。')
    }
    requireFrame(frameId)
    const s=start(),config=getConfig()
    const snap=preview
    if(snap&&now()-snap.at>180000)throw Error('预览已过期，请刷新画面后再发')
    if(snap&&config.provider!==snap.provider)throw Error('连接方式改变，请重新选择窗口')
    if(mode!=='ask'&&!snap)throw Error('请先选择一个窗口')
    if(!continuing||lastTask!==task){stepList=[];lastTask=task}
    if(stepList.length>=6)throw Error('已达到单次任务的 6 步上限，请核对结果并发起新任务。')
    if(snap&&mode==='ask'&&/^(?:请|帮我|请帮我)?(?:提取|读取|识别)(?:当前|窗口|所有|全部|图片|画面|上|中|里|的|屏幕)*(?:文字|文本)[。！! ]*$/.test(task)){
       const rows=await read(s,snap)
       guard(s)
       return {local:true,action:'answer',reason:rows.map(v=>v.text).join('\n').slice(0,12000)||'没有识别到可读文字。'}
    }
    if(snap?.provider==='mcp'&&!snap.ocr?.length)throw Error('暂未识别到文字，没有发送窗口内容。请等原窗口加载完后刷新预览。')
    const chain=mode==='act'&&!continuing&&snap?sequenceFor(task):null
    const cmd=stepList.length?null:chain?chain[0]:intent(task,mode)
    if(cmd&&snap){
      let rows=snap.ocr||[]
      if(!cmd.scroll&&!rows.length){
        try{rows=await read(s,snap)}catch{rows=[]}
        guard(s)
      }
      if(cmd.click&&partialLabels(snap,rows))return {action:'answer',local:true,reason:labelLimit}
      const offline=localPlan(cmd,rows,snap.screen,mode)
      if(offline){
        if(mode==='act'&&!continuing&&cmd.click){
          const options=offerChoices(chain||[cmd],rows,snap)
          if(options)return options
        }
        if(!['point','click','type','scroll'].includes(offline.action))return offline
        const id=randomUUID()
        pending={id,plan:offline,snap,at:now(),target:selection,chain,
          recheck:offline.action==='click'&&cmd.click&&!chain?cmd.text:null}
        return {id,...offline,chain:chain?.length}
      }
    }
    if(offline||config.offline)throw Error('这一步需要理解画面。你可以指定按钮原文、手动标点，或允许 AI-HIVE 识别。')
    const auth=await getConfig(true);guard(s)
    if(auth.provider!==config.provider||auth.model!==config.model)throw Error('连接已改变，请重试。')
    if(!auth.key)throw Error('本机未能唯一定位目标。请绑定蜂巢，或改成“找到”加上按钮原文。')
    const plan=await ask({...auth,task,mode,materials,screen:snap?.screen,ocr:snap?.ocr,history:mode==='ask'?context:[],steps:stepList,signal:s,onDelta:piece=>{if(s===active?.signal&&!s.aborted)progress({turn,piece})}})
    guard(s)
    if(mode==='ask')context=[...context,{role:'user',content:task},{role:'assistant',content:plan.reason}].slice(-6)
    if(['point','click','type','scroll'].includes(plan.action)){
      const id=randomUUID()
      pending={id,plan,snap,at:now(),target:selection,cloud:mode==='act',task}
      return {id,...plan,cloud:mode==='act'}
    }
    return plan
  }
  function mark({x,y,text,action,frameId}){
    requireFrame(frameId)
    if(!selection||!preview||now()-preview.at>180000)throw Error('预览已过期，请刷新画面')
    if(!['point','click','type'].includes(action)||!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>=1||y>=1)throw Error('请在窗口中标出位置')
    const {width,height}=preview.screen
    const plan=require('./core.cjs').parsePlan(JSON.stringify({action,x:Math.floor(x*width),y:Math.floor(y*height),text,label:'手动标记位置',reason:'请核对自己标出的位置。'}),action==='point'?'guide':'act',preview.screen)
    if(plan.action==='manual')throw Error('此处不支持操作，请自行处理')
    const id=randomUUID()
    start()
    pending={id,plan,snap:preview,at:now(),target:selection}
    return {id,...plan,local:true}
  }
  // A choice is not executable. The renderer receives only numbered marks,
  // never a way to replace the stored coordinates or supply another action.
  function offerChoices(chain,rows,snap){
    const choices=namedChoices(chain[0],rows,snap.screen)
    if(!choices)return null
    const id=randomUUID(),label=choices[0].label
    pending={id,choices,chain,at:now(),snap,target:selection}
    return {id,choice:true,local:true,action:'answer',label,remaining:chain.length,
      marks:choices.map(({x,y})=>({x,y})),reason:'找到 '+choices.length+' 个「'+label+'」。请选择要操作的位置。'}
  }
  const samePosition=(a,b)=>a?.action==='click'&&a.label===b.label&&a.x===b.x&&a.y===b.y
  function matchChoices(group,rows,snap){
    if(partialLabels(snap,rows))throw Error(labelLimit)
    const options=namedChoices(group.chain[0],rows,snap.screen)
    if(options?.length!==group.choices.length||!options.every((m,i)=>samePosition(m,group.choices[i])))
      throw Error('同名目标或位置已变化，未点击。请刷新后重新选择。')
    return options
  }
  async function pickMatch({id,frameId,index}={}){
    const p=pending
    if(!p?.choices||p.id!==id||p.target!==selection||p.snap!==preview||frameId!==preview?.frameId||
       !Number.isInteger(index)||index<0||index>=p.choices.length||now()-p.at>60000||getConfig().provider!==p.snap.provider)
       throw Error('此位置选择已过期，请刷新后重试。')
    const s=start()
    try{
      const snap=await readFrame(s,p.target);guard(s)
      const rows=await read(s,snap);guard(s)
      if(snap.provider!==p.snap.provider||getConfig().provider!==p.snap.provider||now()-p.at>60000||
         difference(bitmap(p.snap.screen.url),bitmap(snap.screen.url),p.choices[index]))
        throw Error('窗口或连接已改变，未点击。请重新核对。')
      const plan=matchChoices(p,rows,snap)[index]
      plan.reason='已选第 '+(index+1)+' 个「'+plan.label+'」。确认后才会点击。'
      const token=randomUUID(),chain=p.chain.length>1?p.chain:undefined
      preview=snap
      pending={id:token,plan,at:now(),target:p.target,snap,chain,picked:{choices:p.choices,chain:p.chain}}
      return {attached:attachment(p.target,snap),result:{id:token,...plan,picked:true,chain:chain?.length}}
    }finally{if(active?.signal===s)active=null}
  }
  // A distant second button may be below the pixel-difference threshold.
  // macOS OCR can reuse identical image bytes. Windows reads a live UI tree.
  async function verifyNamed(s,target,frame,fresh,remaining,step,picked){
    const cmd=remaining[0]
    if(!cmd?.click||step.action!=='click')return
    if(getConfig().provider!==frame.provider)throw Error('连接已改变，操作已停止。')
    if(platform==='darwin'&&frame.screen.url==='data:image/jpeg;base64,'+fresh.base64)return
    const snap=await readFrame(s,target,fresh);guard(s)
    const rows=await read(s,snap);guard(s)
    if(partialLabels(snap,rows))throw Error(labelLimit)
    if(picked)matchChoices(picked,rows,snap)
    else if(!samePosition(localPlan(cmd,rows,snap.screen,'act'),step)){
      const offer=offerChoices(remaining,rows,snap)
      if(offer){preview=snap;return {proposal:offer,next:attachment(target,snap)}}
      throw Error('目标位置已变化，未点击。请刷新后核对。')
    }
    const final=await capture(s,target);guard(s)
    if(final.base64!==fresh.base64||getConfig().provider!==frame.provider)
      throw Error('核对时画面或连接已变化，未点击。请刷新后核对。')
  }
  async function apply(id,pointOnly=false,follow=false){
    const p=pending
    if(!p||p.id!==id||!p.target||now()-p.at>60000)throw Error('建议已过期，请重新提问')
    if(p.choices)throw Error('请先选择一个位置，再确认点击。')
    if(p.walk&&(!p.walk.found||p.plan.action!=='point'||follow))throw Error('这一步只能查看位置，请核对指引。')
    const {plan,target,snap}=p, guide=pointOnly||plan.action==='point'
    const s=start()
    const ident={id:target.id,pid:target.pid}
    try {
      if(!guide&&!(await native('check',{},s)).access)throw Error('请在连接设置中打开「辅助功能」授权，再试一次')
      guard(s)
      // Windows grants foreground requests to children of its active window.
      // Let the helper acquire and verify the target before hiding Qing.
      if(platform!=='win32'){foreground();await wait(85);guard(s)}
      let row=await native('activate',ident,s)
      guard(s)
      if(!same(target,row))throw Error('目标窗口已变化，操作停止')
      if(platform==='win32'){foreground();await wait(85);guard(s)}
      const newData=await capture(s,target)
      const before=bitmap(snap.screen.url),after=bitmap('data:image/jpeg;base64,'+newData.base64)
      if((plan.marks||[plan]).some(point=>difference(before,after,point))){
        // Activation can change the native window's chrome. Never relax the pixel guard.
        // Keep the foreground preview so the next confirmation covers what will be clicked.
        if(guide||follow||p.refreshed||!p.recheck||getConfig().provider!==snap.provider)
          throw Error('窗口画面改变，请刷新预览并核对目标')
        const next=await prepare(s,target,newData)
        const changed={review:true,next,why:'窗口切到前台后画面有变化，未点击。请先核对最新预览。'}
        let updated
        try{
          const rows=await read(s,preview)
          updated=localPlan({text:p.recheck,click:true},rows,preview.screen,'act')
        }catch{guard(s);return changed}
        guard(s)
        if(updated?.action!=='click'||updated.label!==plan.label||
           Math.abs(updated.x-plan.x)>.015||Math.abs(updated.y-plan.y)>.015)return changed
        const id=randomUUID()
        updated.reason='画面有变化，未点击。已在前台重新找到「'+updated.label+'」，请核对新位置。'
        pending={id,plan:updated,snap:preview,at:now(),target,recheck:p.recheck,refreshed:true}
        return {...changed,proposal:{id,...updated}}
      }
      guard(s)
      if(guide){
        await highlight(newData,plan,s);guard(s)
        if(p.walk||pointOnly&&plan.action!=='point')pending=p
        return {guided:true}
      }
      if(follow&&(p.chain||p.cloud))return await continueOnScreen(s,p,ident)
      if(p.picked||p.chain||p.recheck){
        const commands=p.picked?.chain||p.chain||[{text:p.recheck,click:true}]
        const check=await verifyNamed(s,target,snap,newData,commands,plan,p.picked)
        guard(s)
        if(check)return {review:true,...check}
      }
      await native('apply',{...ident,action:plan.action,x:plan.x,y:plan.y,w:target.w,h:target.h,text:plan.text,direction:plan.direction},s)
      guard(s)
      stepList.push({action:plan.action,label:plan.label})
      preview=null
      await wait(plan.action==='scroll'?350:240);guard(s)
      let next=null
      try {next=await afterClick(s,target,snap,plan)} catch {if(s.aborted)throw Error('已停止');selection=null}
      return {applied:true,next,count:stepList.length}
    }finally{restore()}
  }
  async function continueOnScreen(s,p,ident){
    const {chain,cloud,target}=p
    const limit=Math.min(6-stepList.length,chain?.length||6)
    let step=p.plan,frame=p.snap,done=0,why='',proposal
    const say=text=>progress({follow:{text,index:done,total:limit}})
    let next=attachment(target,frame)
    for(let i=0;i<limit;i++){
      guard(s)
      if(i){
        say('读取变化，判断下一步')
        if(cloud){
          const config=await getConfig(true);guard(s)
          if(config.provider!==frame.provider||config.offline||!config.key){why='连接已改变，已暂停。';break}
          step=await ask({...config,task:p.task,mode:'act',screen:frame.screen,ocr:frame.ocr,steps:stepList,signal:s})
        }else{
          const rows=chain[i].scroll?[]:await read(s,frame)
          guard(s)
          if(chain[i].click&&partialLabels(frame,rows)){why=labelLimit;break}
          const choices=offerChoices(chain.slice(i),rows,frame)
          if(choices){proposal=choices;why='已完成 '+done+' 步，下一步有多个同名位置。';break}
          step=localPlan(chain[i],rows,frame.screen,'act')
        }
        guard(s)
        if(!step||!['type','scroll','click','point'].includes(step.action)){why=step?.reason||'没有唯一的下一步目标，请检查画面。';break}
        const rows=step.action==='click'&&!cloud?await read(s,frame):[]
        if(!harmless(step,rows,!!chain)){
          const id=randomUUID()
          pending={id,plan:step,snap:frame,at:now(),target}
          proposal={id,...step};why='这一步需要你核对。';break
        }
        if(stepList.some(t=>t.action==='click'&&t.label===step.label)){why='刚刚点过这个目标，已停止重复操作。';break}
      }
      say('正在'+(step.action==='scroll'?'滚动':step.action==='type'?'填写':'点击')+' · '+step.label)
      const fresh=await capture(s,target)
      guard(s)
      if(difference(bitmap(frame.screen.url),bitmap('data:image/jpeg;base64,'+fresh.base64),step)){
        why='画面已变，取消本步，请重新核对。';next=await prepare(s,target,fresh);break
      }
      if(chain){
        const change=await verifyNamed(s,target,frame,fresh,chain.slice(i),step,i===0?p.picked:null)
        guard(s)
        if(change){proposal=change.proposal;next=change.next;why='画面出现同名位置，已暂停。';break}
      }
      const moves=step.action==='click'||step.action==='scroll'
      const settle=moves&&Number.isFinite(fresh.x)&&Number.isFinite(fresh.y)?
       progress({pointer:{x:Math.round(fresh.x+fresh.w*step.x),y:Math.round(fresh.y+fresh.h*step.y)}}):null
      let dispatched=false
      try{
       await native('apply',{...ident,action:step.action,x:step.x,y:step.y,w:target.w,h:target.h,text:step.text,direction:step.direction},s)
       dispatched=true
      }finally{if(typeof settle==='function')settle(dispatched)}
      guard(s);stepList.push({action:step.action,label:step.label});done++;preview=null
      say('等待画面稳定')
      // macOS Vision takes explicit image bytes. Resolve one named target while
      // waiting for the second identical frame. Windows reads the live UI tree.
      let warm
      const prime=platform==='darwin'&&chain?.[i+1]?.click&&frame.provider==='api'?data=>{
        warm={image:data.base64,rows:Promise.resolve(native('ocr',{...ident,base64:data.base64},s)).catch(()=>null)}
      }:null
      const updated=await settled({sample:()=>capture(s,target),prior:target,before:fresh.base64,signal:s,notify:say,prime})
      guard(s)
      next=await prepare(s,target,updated)
      if(next.ocr===''){why='暂未识别到文字，已暂停。请刷新预览后再继续。';break}
      if(updated.base64===fresh.base64){why='已尝试 '+done+' 步，画面没有变化，未重复操作。';break}
      if(updated.unstable){why='画面还在变化，请核对后继续。';break}
      frame=preview
      if(warm&&warm.image===updated.base64&&frame.provider==='api'){
        const rows=await warm.rows;guard(s)
        if(Array.isArray(rows))frame.textRows=rows
      }
    }
    return {applied:done>0,next,count:stepList.length,why:why||('已执行 '+done+' 步，请核对最终画面。'),proposal}
  }
  function routeRun({token,clear,listening,preserve}){
    if(active||reviewing)throw Error('请先停止当前操作')
    picker?.abort();picker=null
    const current=new AbortController()
    active=current
    return tour.run(token,current.signal,async s=>{
      if(!selection||!preview||now()-preview.at>180000)throw Error('窗口预览已过期。')
      const fresh=await capture(s,selection)
      if(difference(bitmap(preview.screen.url),bitmap('data:image/jpeg;base64,'+fresh.base64),{x:.5,y:.5}))throw Error('画面变化，请重新选择窗口。')
      const rows=await read(s,preview)
      const body=excerpt(rows,selection)
      guard(s);selection=preview=null;stepList=[];context=[]
      return body
    },clear,listening===true,preserve===true).finally(()=>{if(active===current)active=null})
  }
  // Inspecting an output is not a new task. Preserve a paused plan while checking the file.
  async function inspectOutput(fn){
    if(reviewing)throw Error('正在核对上一份结果，请稍候。')
    const controller=new AbortController()
    reviewing=controller
    try{
      const result=await fn(controller.signal)
      if(controller.signal.aborted)throw Error('已停止')
      return result
    }finally{if(reviewing===controller)reviewing=null}
  }
  function reopenFile(id){
    return inspectOutput(s=>tour.pathFor(id)?tour.reopen(id,s):work.reopen(id,s))
  }
  function openDefault(id){return inspectOutput(s=>tour.pathFor(id)?tour.openDefault(id,s):work.openDefault(id,s))}
  function checkFile(id){return inspectOutput(s=>tour.pathFor(id)?tour.checkFile(id,s):work.checkFile(id,s))}
  async function handoff(id){
    if(!['wechat','lark'].includes(id))throw Error('不支持的应用')
    return inspectOutput(async s=>{
      const opened=await apps.launch(id,s)
      return {name:opened.name,launched:platform!=='darwin'||opened.pid>0}
    })
  }
  async function compose(input){
    const s=start()
    const auth=await getConfig(true);guard(s)
    return require('./compose.cjs').compose(input,auth,ask,s)
  }
  function executeWork(token){
    if(active||reviewing)throw Error('请先停止当前操作')
    const current=new AbortController()
    active=current
    return work.run(token,current.signal,value=>progress({work:value})).finally(()=>{if(active===current)active=null})
  }
  return {abort,sightTarget,sightTurn,handoff,compose,observe,stopObserve,acceptObservation,routeRun,routeChange:tour.change,routePause:tour.pause,reviewSearch,executeWork,fileFor:id=>tour.pathFor(id)||work.pathFor(id),reopenFile,openDefault,checkFile,resume,resumeChat:rows=>{context=[]
    if(!Array.isArray(rows))return
    for(const r of rows.slice(-3)){
      if(!r||typeof r.task!=='string'||typeof r.answer!=='string')continue
      context.push({role:'user',content:r.task.slice(0,5000)},{role:'assistant',content:r.answer.slice(0,6500)})
    }
  },clearChat:()=>{context=[]},openVideo,list:selectWindows,choose,refresh,send,advanceGuide,pickMatch,apply,mark,apps:force=>apps.list(!!force),openApp}
}
module.exports={session,makeNative,difference}
