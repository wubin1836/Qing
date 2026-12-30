'use strict'
let hubStale=false,hubData,hubTab='all',hubQuery='',hubPage=0,hubView=0,hubTools=[],hubTask='',hubSelected,hubSelectedTitle
const glyphs={jianying:'clapperboard',blender:'blender-view','google-chrome':'globe',feishu:'send',notion:'file-text',douyin:'music',playwright:'mouse-pointer-2',ffmpeg:'video',photoshop:'image',figma:'pen-line',wechat:'messages-square'}
const hubButton=(name,text,ic='',cls='secondary',id='')=>btn('hub_'+name,text,ic,cls,id)
function hubBadge(r){return `<i class="hubGlyph" data-tone="${H(r.id)}">${icon(glyphs[r.id]||(r.mcp?'plug':r.cli?'terminal':'app-window'))}</i>`}
function hubReady(r){return r.installedMCP||r.installedCLI}
function hubLabel(r){
 if(r.changed)return '有新版'
 if(r.installedMCP&&r.authFields&&!r.bound&&r.id!=='context7')return '待授权'
 if(r.discovered)return r.discovered+' 个工具'
 if(hubReady(r))return '已安装'
 if(r.installedApp)return '可打开'
 return r.candidate&&!r.cli?'待核实':r.mcp||r.cli?'查看接入':'窗口协助'
}
async function getHub(force=false){
 if(!hubData||hubStale||force){hubData=await call('directory');hubStale=false}
 return hubData
}
async function toolDirectory(){
 const token=++hubView
 const root=$('sub')
 root.innerHTML='<p class="subtitle">正在核对本机软件…</p>'
 const d=await getHub(true)
 if(page!=='directory'||token!==hubView)return
 const at=d.checked?new Date(d.checked).toLocaleString('zh-CN',{hour12:false}):''
 root.innerHTML=`<div class="hubTitle"><div><h2>软件与工具</h2><p>${d.list.length} 款软件和工具 · ${d.list.filter(hubReady).length} 款已检测到 MCP 或 CLI</p></div>${hubButton('add','添加工具','plus','primary')}</div>
 <div class="hubUpdates"><span>${icon('refresh-cw')} ${d.checking?'检查更新中…':at?'上次检查 '+H(at)+(d.errors.length?' · '+d.errors.length+' 个来源暂不可用':''):'每天检查更新 · 退出后下次启动补查'}</span>${hubButton('sync','检查更新','','link')}</div>
 ${d.ready?'':`<div class="setupBar">${H(d.installMessage||'首次运行将下载 '+d.installed+' 个锁定版本的工具包，登录授权需单独完成。')}${d.installing?'':hubButton('setup','安装预设工具','','link')}</div>`}
 <div class="hubSearch">${icon('search')}<input type="search" id="hubQuery" placeholder="搜索软件、命令或功能" aria-label="搜索软件或工具" value="${H(hubQuery)}"></div>
 <div class="hubFilters" id="hubFilters"></div><div id="hubList"></div><div class="hubFoot" id="hubFoot"></div>`
 $('hubQuery').oninput=e=>{hubQuery=e.target.value;hubPage=0;paintDirectory()}
 paintDirectory()
}
function paintDirectory(){
 if(!$('hubList'))return
 const rows=hubData.list
 const tabs=[['all','全部',()=>true],['ready','已安装',hubReady],['mcp','MCP',r=>r.mcp&&!r.candidate],['cli','CLI',r=>r.cli],['community','社区线索',r=>r.candidate],['new','有更新',r=>r.changed],['custom','我添加的',r=>r.user]]
 const q=hubQuery.toLowerCase().trim()
 const items=rows.filter(tabs.find(t=>t[0]===hubTab)[2]).filter(r=>[r.name,r.id,r.cli,r.adapter,r.notes,r.group,r.pkg].join(' ').toLowerCase().includes(q))
 $('hubFilters').innerHTML=tabs.map(([k,title,f])=>hubButton('tab',title+' '+rows.filter(f).length,'',hubTab===k?'hubActive':'',k)).join('')
 const end=Math.max(0,Math.ceil(items.length/18)-1)
 hubPage=Math.min(hubPage,end)
 $('hubList').innerHTML=items.slice(hubPage*18,hubPage*18+18).map(r=>`<button class="hubRow" data-do="hub_detail" data-id="${H(r.id)}">${hubBadge(r)}<span><b>${H(r.name)}</b><small>${H(r.group)}${r.mcp?r.candidate?' · 社区 MCP 待核实':' · MCP':''}${r.cli?' · CLI':''}</small></span><em data-ready="${!!hubReady(r)}">${hubLabel(r)}</em>${icon('chevron-right')}</button>`).join('')||'<p class="emptyHub">没有匹配项。试试其他名称，或添加一个工具。</p>'
 $('hubFoot').innerHTML=(hubPage?hubButton('prev','上一页','','link'):'')+'<small>共 '+items.length+' 项　'+(hubPage+1)+' / '+(end+1)+'</small>'+(hubPage<end?hubButton('next','下一页','','link'):'')
}
function showTool(r){
 const op=(name,text)=>hubButton(name,text,'','secondary',r.id)
 const usable=r.authFields?.length&&!r.bound&&r.id!=='context7'
 const featured=r.id==='ffmpeg'&&r.installedCLI?op('probe','选择视频并读取参数'):r.id==='prettier'&&r.installedCLI?op('format','格式化 JSON'):''
 dialog(r.name,`<div class="toolInfo">${hubBadge(r)}<span><b>${hubLabel(r)}</b><small>${H(r.pkg||r.group)} ${H(r.current||'')}</small></span></div>
 <p>${H(r.notes||'选择软件窗口后，轻点可以定位控件或按确认的计划操作。')}</p>
 ${r.changed?'<p class="notice">上游发布版本 '+H(r.latest)+'，目录记录 '+H(r.current)+'。请核对来源后更新。</p>':''}
 ${r.candidate?'<p class="notice">社区项目根据同名仓库匹配，尚未核实兼容性。未安装或运行该项目。</p>':''}
 <div class="hubActions">${featured}${r.installedMCP?op('discover','读取 MCP 工具'):''}${r.installedCLI?op('version','查看版本')+op('help','命令帮助')+op('cliArgs','运行命令'):''}${r.authFields?.length?op('auth',r.bound?'管理授权':'绑定凭据'):''}${r.id==='douyin'&&!r.installedCLI?op('vendor','安装抖音官方 CLI'):''}${r.adapter&&!hubReady(r)?op('setup','安装预设工具'):''}${r.formula&&!r.installedCLI&&hubData.brew?op('brew','用 Homebrew 安装'):''}${r.installedApp?op('launch','打开软件'):r.app?btn('launch','启动并接入窗口','','secondary',r.app):''}${op('window','选择窗口操作')}${r.user?op('remove','从轻点移除'):''}</div>
 <div class="hubLinks">${r.source?op('source','软件来源 ↗'):''}${r.cliSource?op('cli','CLI 说明 ↗'):''}${r.mcp&&!r.user?op('mcp','MCP 来源 ↗'):''}${op('add','自行添加')}</div>
 <small>${usable?'安装和授权分开管理。':''}未核实的接口会保留窗口操作入口。</small>`)
}
async function hubExecute(r,kind,payload,title){
 const epoch=historyEpoch
 const text=title||r.name+' · '+({version:'查看版本',help:'命令帮助',probe:'读取视频参数',format:'格式化 JSON',brew:'安装命令行工具'}[kind]||kind)
 if(phase)return
 modal.close()
 await nav('home')
 const seq=++sequence
 phase='正在调用 '+r.name;sync()
 message(text,true)
 const target=message(phase+'…')
 target.classList.add('pending')
 try{
  const v=await call('toolRun',{id:r.id,kind,payload})
  if(epoch!==historyEpoch||seq!==sequence)return
  const answer=String(v||'没有返回数据，请在软件中核对。').slice(0,16000)
  const result=message(answer);result.querySelector('.name').textContent=r.name+' · '+(kind==='invoke'?'MCP':'CLI')
  record(text,answer)
  if(hubTask===task.value)task.value=''
  if(kind==='brew')hubStale=true
  if(kind==='probe'&&v){
   result.insertAdjacentHTML('beforeend',hubButton('report','用 WPS 生成检测报告','file-text','secondary',r.id))
   result.querySelector('[data-do="hub_report"]')._meta=answer
  }
 }catch(e){
  if(seq===sequence)message(e.message+' 未自动改用点击重试。')
 }finally{target.remove();if(seq===sequence){phase='';sync();bottom(true)}}
}
function showParams(){
 const t=hubTools[Number($('toolPick').value)]
 $('toolDesc').textContent=t.description
 $('toolSchema').textContent=JSON.stringify(t.schema,null,2)
 $('toolArgs').value=JSON.stringify(Object.fromEntries((t.schema.required||[]).map(k=>[k,''])),null,2)
}
async function discover(r){
 dialog(r.name,'<p>正在连接本机 MCP，读取可用操作…</p>'+hubButton('stop','停止'))
 const mark=$('dialogTip')
 try{
  const tools=await call('toolRun',{id:r.id,kind:'discover'})
  if(!mark.isConnected||!modal.open)return
  if(!tools.length)throw Error('没有可用操作。')
  hubTools=tools
  const select=tools.map((t,i)=>`<option value="${i}">${H(t.name)}</option>`).join('')
  dialog(r.name+' · '+tools.length+' 个工具',`<div class="hubForm"><label>想完成什么？<input id="toolGoal" value="${H(hubTask)}" placeholder="输入你的目标"></label>${hubButton('plan','让 AI-HIVE 填写参数','','secondary',r.id)}<small>只发送目标和工具定义。执行前会再让你核对。</small><select id="toolPick">${select}</select><small id="toolDesc"></small><details><summary>查看参数规范</summary><pre id="toolSchema"></pre></details><textarea rows="6" id="toolArgs" spellcheck="false"></textarea>${hubButton('review','核对操作','arrow-right','primary',r.id)}</div>`,true)
  $('toolPick').onchange=showParams;showParams()
 }catch(e){
  if(mark.isConnected&&modal.open)dialog(r.name,`<p>${H(e.message)}</p><p>还没有执行操作。你可以重新连接，也可以选择软件窗口，改用点击。</p>${hubButton('detail','查看设置','','secondary',r.id)}${hubButton('window','选择窗口','','primary',r.id)}`)
 }finally{hubStale=true}
}
async function hubClick(action,id,el){
 const b=(name,txt,cls='primary')=>hubButton(name,txt,'',cls,id)
 if(action==='stop'){await call('toolCancel');modal.close();return}
 if(action==='tab'){hubTab=id;hubPage=0;paintDirectory();return}
 if(['next','prev'].includes(action)){hubPage+=action==='next'?1:-1;$('sub').scrollTop=0;paintDirectory();return}
 if(['sync','setup','vendor'].includes(action)){
  el.disabled=true;el.textContent=action==='sync'?'检查中…':'安装中…'
  try{await call(action==='sync'?'catalogRefresh':action==='vendor'?'vendorInstall':'toolInstall');hubStale=true;if(modal.open)modal.close();if(page==='directory')await toolDirectory()}finally{el.disabled=false}
  return
 }
 if(action==='add'){
  dialog('添加工具',`<div class="hubForm"><select id="ownKind"><option value="mcp">MCP · 本地标准输入输出</option><option value="cli">CLI · 命令行</option></select><input id="ownPkg" placeholder="npm 包名@确切版本，例如 prettier@3.10.3"><input id="ownArgs" placeholder='可选启动参数，JSON 字符串数组' value="[]"><p>仅添加你信任的软件。安装时关闭脚本，运行工具时程序可使用你的系统权限。请勿在参数中填写密码或密钥。</p>${b('install','安装指定版本')}${b('local','选择本地可执行文件','secondary')}</div>`);return
 }
 if(action==='install'||action==='local'){
  const q={kind:$('ownKind').value,package:action==='install'?$('ownPkg').value.trim():'',args:JSON.parse($('ownArgs').value||'[]')}
  if(action==='install'&&!q.package)return notify('请先输入包名和版本。')
  el.disabled=true
  try{if(await call('toolAdd',q)){modal.close();hubTab='custom';hubPage=0;hubQuery='';await nav('directory')}}finally{el.disabled=false}
  return
 }
 const r=(await getHub()).list.find(x=>x.id===id)
 if(!r)return notify('工具列表变化，请刷新。')
 if(action==='detail'){hubTask='';return showTool(r)}
 if(action==='auth'){
  return dialog('绑定 '+r.name,`<div class="hubForm"><small>凭据由系统加密保存，仅传给这个工具。留空不会读取旧值。</small>${r.authFields.map(k=>`<label>${k}<input type="password" autocomplete="off" id="auth_${k}"></label>`).join('')}${b('saveAuth','保存授权')}${r.bound?b('clearAuth','解除绑定','secondary'):''}</div>`)
 }
 if(['saveAuth','clearAuth'].includes(action)){
  const values=action==='clearAuth'?{}:Object.fromEntries(r.authFields.map(k=>[k,$('auth_'+k).value]))
  await call('toolConnect',{id,values});modal.close();modal.replaceChildren();hubStale=true;return page==='directory'?toolDirectory():notify('凭据已更新')
 }
 if(action==='cliArgs')return dialog('运行 '+r.name,'<div class="hubForm"><small>仅传入 JSON 参数数组。程序将以你的身份运行，请勿在这里填写密码或令牌。</small><textarea id="cliArgs" rows="5">["--version"]</textarea>'+b('cliReview','核对参数')+'</div>')
 if(action==='cliReview'){
  try{hubSelected=JSON.parse($('cliArgs').value)}catch{return notify('请填写 JSON 数组，例如 ["--help"]。')}
  if(!Array.isArray(hubSelected)||hubSelected.some(k=>typeof k!=='string'))return notify('请输入由字符串组成的 JSON 数组。')
  return dialog('确认运行 '+r.name,'<pre class="toolReview">'+H(JSON.stringify(hubSelected,null,2))+'</pre><p>参数将直接传给程序，可能修改文件或账户数据。</p>'+b('cliRun','运行一次'))
 }
 if(action==='cliRun')return hubExecute(r,'custom',hubSelected,r.name+' · 运行自定义命令')
 if(action==='remove')return dialog('移除 '+r.name,'<p>移除轻点中的配置及独立安装的包。本地选择的原始程序将保留。</p>'+b('removeNow','确认移除','danger'))
 if(action==='removeNow'){await call('toolRemove',id);modal.close();return toolDirectory()}
 if(['mcp','cli','source','launch'].includes(action))return call('toolLink',{id,key:action==='launch'?'application':action})
 if(action==='window'){modal.close();await nav('home');mode='act';sync();return windows()}
 if(action==='discover')return discover(r)
 if(action==='plan'){
  const goal=$('toolGoal').value.trim()
  if(!goal)return notify('先写下目标。')
  el.disabled=true
  try{
   const v=await call('toolPlan',{task:goal,tools:hubTools})
   if(!el.isConnected||!modal.open)return
   $('toolPick').value=hubTools.findIndex(t=>t.name===v.name);showParams()
   $('toolArgs').value=JSON.stringify(v.args,null,2)
  }finally{el.disabled=false}
  return
 }
 if(action==='review'){
  const t=hubTools[Number($('toolPick').value)]
  hubSelected={name:t.name,args:JSON.parse($('toolArgs').value)}
  hubSelectedTitle=$('toolGoal').value||r.name+' · '+t.name
  return dialog('确认调用 '+r.name,`<p>${H(t.name)}</p><pre class="toolReview">${H(JSON.stringify(hubSelected.args,null,2))}</pre><p>将按上面的参数执行一次。涉及写入或外部发送时，请核对目标与内容。</p>${b('invoke','执行这一步')}`)
 }
 if(action==='invoke')return hubExecute(r,'invoke',hubSelected,hubSelectedTitle)
 if(action==='report'){
  if(phase)return
  const info=String(el._meta||'').replace(/[\r\n「」“”"<>]/g,' ').slice(0,450)
  if(!info)return
  mode='act';task.value='新建 WPS 文档，写入「视频检测报告　'+info+'」';sync();task.focus()
  if(workRequest(task.value)?.kind==='doc')return send()
  return
 }
 if(action==='brew')return dialog('安装 '+r.name,'<p>将运行 Homebrew 安装官方配方及其依赖，可能会占用较多磁盘空间。</p><pre>brew install --formula '+H(r.formula)+'</pre>'+b('brewGo','确认安装'))
 if(action==='brewGo')return hubExecute(r,'brew')
 if(action==='format')return dialog('格式化 JSON','<div class="hubForm"><textarea id="jsonText" rows="8" spellcheck="false"></textarea>'+b('formatGo','格式化')+'</div>')
 if(action==='formatGo')return hubExecute(r,'format',$('jsonText').value)
 return hubExecute(r,action)
}
function toolIntent(txt){
 if(/^(?:请|帮我)?(?:检查|读取|查看)(?:一下)?(?:这个|一个)?视频(?:参数|时长|分辨率|信息)/.test(txt))return {id:'ffmpeg',kind:'probe'}
 const format=txt.match(/^(?:请|帮我)?格式化\s*JSON[：:\s]*([\s\S]+)$/i)
 if(format)return {id:'prettier',kind:'format',payload:format[1]}
 const found=txt.match(/^(?:请|帮我)?(?:用|使用|调用)\s*([^\s，,]{1,70}?)\s*(?:的\s*)?(MCP|CLI)(?:[，,\s]|$)/i)
 if(found)return {name:found[1].toLowerCase(),kind:found[2].toLowerCase()}
 const version=txt.match(/^(?:请|帮我)?(?:查看|检查|查询)\s*([a-z0-9.+-]+)\s*(?:的)?版本[。？]?$/i)
 if(version)return {name:version[1].toLowerCase(),kind:'version'}
 const app=txt.match(/^(?:请|帮我)?(?:用|使用|调用)\s*(剪映专业版|剪映|Playwright|Notion|飞书|Context7|Supabase|Sentry)(?:，|,|\s|帮我|制作|生成|查询|搜索|列出|打开|做|剪)/i)
 if(app)return {name:app[1]==='剪映'?'jianying':app[1].toLowerCase(),kind:'mcp'}
 return null
}
async function tryTool(txt,intent){
 const epoch=historyEpoch
 const r=(await getHub()).list.find(x=>intent.id?x.id===intent.id:[x.id,x.name,x.cli,x.adapter,x.id==='jianying'?'剪映':''].some(k=>k&&k.toLowerCase()===intent.name))
 if(task.value.trim()!==txt||phase||epoch!==historyEpoch||mode!=='act')return
 if(!r)return windows()
 hubTask=txt
 if(intent.kind==='mcp'&&r.installedMCP&&(!['feishu','supabase','sentry'].includes(r.id)||r.bound)&&!r.user)return discover(r)
 if(['format','probe','version'].includes(intent.kind)&&r.installedCLI&&!r.user&&['prettier','ffmpeg','svgo','blender','gh','git','node'].includes(r.id))return hubExecute(r,intent.kind,intent.payload,txt)
 showTool(r)
}
window.light.on(name=>{
 if(name==='catalogChanged'){hubStale=true;if(page==='directory'&&!modal.open)toolDirectory().catch(e=>notify(e.message))}
 if(name==='account'){if(modal.open)modal.close();hubStale=true;hubTools=[];hubSelected=null;hubTask=''}
})
