'use strict'
const $=id=>document.getElementById(id), call=window.light.invoke
const H=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.sparkles}</svg>`
const btn=(act,title,ic='',cls='secondary',i='')=>`<button class="${cls}" data-do="${act}" data-id="${H(i)}">${ic?icon(ic):''}${H(title)}</button>`
const pages={home:['工作台','house'],skills:['快捷指令','layout-grid'],history:['任务记录','history'],directory:['软件与工具','plug'],settings:['偏好设置','settings']}
const modes={ask:['问一问','message-circle-more','只给答案，不操作电脑'],guide:['指给我','scan','你点击并确认，轻点再找下一步'],act:['帮我做','mouse-pointer-2','按计划托管 · 关键操作再确认 · Esc 接管']}
const presets=[...Routes.samples,
 ['file-spreadsheet','计算后写入表格','用计算器算 128 × 36，放到 WPS','act','打开计算器，计算 128 × 36，把结果放到 WPS 表格里','办公'],
 ['pen-line','新建一份文档','把一段文字写进 WPS 文档','act','新建 WPS 文档，写入「本周待办\n整理选品清单\n确认拍摄时间\n核对发布计划」','办公'],
 ['clapperboard','去 B 站找视频','用 Chrome 搜索篮球精彩集锦','act','打开 Chrome，帮我用 B 站找一个好看的篮球视频','创作'],
 ['scan-text','读懂当前页面','提炼页面重点，整理待办','ask','请总结当前窗口中最重要的三点，用清单列出接下来的待办。没有明确提到的信息请留空。','办公'],
 ['file-spreadsheet','定位表格功能','在 WPS 里找到筛选按钮','guide','请指出这张表格的筛选功能在哪里，并告诉我接下来怎么按实付金额筛选。','办公'],
 ['pen-line','填写商品标题','把标题填入商品编辑框','act','请找到商品标题输入框，填入「轻量通勤双肩包 14 英寸电脑隔层」。已有文字请先提醒我，不发布、不提交。','电商'],
 ['messages-square','起草客户回复','写一段有分寸的微信回复','ask','根据当前对话帮我写三种可以直接复制的简短微信回复，真诚利落，不编造价格和承诺。','办公'],
 ['shopping-bag','看懂经营数据','找出成交变化与可能原因','ask','请根据当前画面，用一张简短的清单指出成交额、访客、转化变化。分开写已知事实和待验证猜测，最后给我三个今天能做的动作。','电商'],
 ['clapperboard','短视频开场','把卖点改成有吸引力的开头','ask','读当前商品页，提炼可以验证的卖点，写三版中文口播前五秒，不添加页面没有的功效或承诺。','创作'],
 ['list-todo','拆解客户需求','整理需求、负责人和交期','ask','请把当前聊天中明确的客户要求按需求、负责人、截止日期、待确认问题整理成表。未说明就留空。隐去真实客户姓名。','办公'],
 ['crosshair','找到导出入口','定位当前页面的导出按钮','guide','帮我找出导出表格的入口。如果当前页面没有，请解释下一步应该点击哪个菜单。','电商'],
 ['text-cursor-input','输入笔记标题','为新笔记填入复盘标题','act','把「本周内容复盘与下周计划」输入空白标题栏。只填标题，不要改正文。','创作'],
 ['languages','中英对照','把界面里的英文解释清楚','ask','用简明中文解释当前界面的主要英文选项，按原文、中文、用途排列。','办公'],
 ['megaphone','直播卖点卡','提炼直播介绍和常见疑问','ask','从当前商品页面整理一份可念的直播卖点卡，含30秒介绍和5条真实问答。缺失的参数标明待核实。','电商'],
 ['highlighter','跟着做一次字幕','选中剪辑窗口，逐步找文本和识别字幕','guide','先点击「文本」，再点击「识别字幕」','创作'],
 ['scan','追踪长网页','选好页面，确认后连续下翻两次','act','向下滚动，然后向下滚动','办公'],
 ['messages-square','客户异议攻防','提取对话里的顾虑，准备回应与下一问','ask','从可见信息提炼三条客户顾虑，给每条做事实核查清单、回复草稿和下一问，不编造承诺。','办公'],
 ['crosshair','找出工具栏里的搭档','选取 WPS 窗口，同时标出两个入口','guide','圈出筛选和排序','办公'],
 ['scan','Blender · 导出竖屏','选中 Blender，找渲染分辨率的入口','guide','请在当前 Blender 窗口中指出输出属性，下一步我想把分辨率设置为 1080 × 1920。只标出可见的下一步。','设计'],
 ['highlighter','Photoshop · 一键抠图','选中 PS，找移除背景的快捷操作','guide','我要在 Photoshop 里为当前图片移除背景，请标出属性面板中的移除背景按钮。看不到时指出进入属性面板的入口。','设计'],
 ['clapperboard','Premiere · 粗剪变字幕','在剪辑窗口中定位文字面板','guide','在当前 Adobe Premiere 窗口，带我找到从序列转录生成字幕的入口。只标出当前可见的下一步。','创作'],
 ['scan','Figma · 给开发切图','选中设计稿，定位 Export','guide','在当前 Figma 窗口，指出右侧 Export 导出区域。只标注可见的下一步。','设计'],
 ['messages-square','王者荣耀 · 赛后复盘','选中战报窗口，梳理参团和经济差','ask','根据这张王者荣耀赛后战报，区分可见数据、推断和未知信息。提炼两条下一局可以练习的要点。不猜玩家身份。','游戏'],
 ['file-spreadsheet','游学预算一次算清','36 人 × 128 元，出预算表、看板和草稿','act','打开计算器，计算 128 × 36 → WPS 表格 → Chrome 看板 → 飞书草稿','教育'],
 ['list-todo','把课前准备分到人','拆好期限，做教师备忘和家长通知底稿','act','会议拆解：小徐｜周二｜检查教室；王老师｜周三｜确认讲义；班主任｜周四｜收齐回执 → 文本备忘 → 飞书草稿','教育'],
 ['list-todo','展览开幕倒排工期','从布展到彩排，做协作清单和沟通稿','act','会议拆解：策展组｜周一｜确认动线；搭建组｜周二｜灯光测试；运营组｜周三｜开放预约 → 文本备忘 → 微信草稿','活动'],
 ['file-spreadsheet','场地预算发给团队','核算 18 小时场租，生成看板和汇报底稿','act','打开计算器，计算 320 × 18 → Chrome 看板 → 飞书草稿','活动'],
 ...Starters.entries
]
let profile,page='home',mode='ask',offset=0,history=[],attached,plan,latest,dialogAction,recording,phase='',clock=0,sequence=0,settingsProvider='api',category='全部',toastTimer,recorderStream,recTimer,isCompact=false
const task=$('task'),modal=$('modal'),thread=$('thread')
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i))
const short=k=>!k?'未启用':k.replace('CommandOrControl+',profile.mac?'⌘ ':'Ctrl + ').replace('Shift+',profile.mac?'⇧ ':'Shift + ').replace('Alt+',profile.mac?'⌥ ':'Alt + ').replace('Space','空格')
const modelName=()=> 'GPT-6.3 Astra'
function notify(txt){
 if(modal.open){let tip=$('dialogTip');if(tip){tip.hidden=false;tip.textContent=txt;return}}
 $('toast').textContent=txt;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4000)
}
function dialog(title,content,wide=false){
 freezeObserve()
 if(modal.open)modal.close()
 modal.classList.toggle('wide',wide)
 modal.innerHTML=`<div class="between bar"><h3>${H(title)}</h3>${btn('dismiss','','x','icon')}</div>${content}<p class="notice" id="dialogTip" hidden></p>`
 modal.showModal()
}
function cards(indices){
 return indices.map((idx,i)=>{let [ic,name,desc]=presets[idx];return `<button data-do="preset" data-id="${idx}" class="sample"><span class="row"><i class="badge c${i%3}">${icon(ic)}</i>${H(name)}${icon('arrow-up-right')}</span><p>${H(desc)}</p><span class="routeTags">${(Routes.parse(presets[idx][4])?.dest.map(k=>Routes.outputs[k])||[modes[presets[idx][3]][0]]).map(H).join(' <em>›</em> ')}</span></button>`}).join('')
}
function chrome(){
 document.body.classList.toggle('mac',profile.mac)
 $('key').textContent=short(profile.accelerator)
 $('floating').title='悬浮窗  '+short(profile.accelerator)
 $('floating').setAttribute('aria-label','悬浮窗')
 $('launcherKey').textContent=profile.mac?'⌘ O':'Ctrl O'
 $('newKey').textContent=profile.mac?'⌘ N':'Ctrl N'
 $('nav').innerHTML=Object.entries(pages).filter(([k])=>['skills','directory'].includes(k)).map(([k,[name,ic]])=>btn(k,name,ic,'nav'+(k===page?' active':''))).join('')
 $('title').textContent=pages[page][0]
 $('status').innerHTML=`<span class="dot ${profile.connected[profile.provider]?'on':''}"></span>${profile.connected[profile.provider]?profile.provider.toUpperCase()+(profile.saved?.[profile.provider]?' 已保存':' 已绑定'):'绑定密钥'}`

 paintHistory()
 const base=presets.length-Starters.entries.length
 $('samples').innerHTML=Starters.entries.slice(offset,offset+3).map(([ic,name,desc,kind],i)=>{
   const idx=base+offset+i
   return `<button data-do="preset" data-id="${idx}" class="idea" data-kind="${kind}" data-tone="${i}" title="${H(desc)}">${icon(ic)}<span>${H(name)}</span><small>${H(Starters.tags[offset+i])}</small>${icon('arrow-up-right')}</button>`
 }).join('')

 sync()
}
function syncSend(){
 const hint=$('hint'),send=$('send')
 const builtIn=!phase&&mode==='act'&&Starters.match(task.value)
 const route=!phase&&mode==='act'&&task.value.trim()?Routes.parse(task.value):null
 const walkthrough=!phase&&mode==='guide'&&guidePath(task.value)
 send.dataset.empty=String(!phase&&!task.value.trim())
 const title=phase?'停止任务':walkthrough?'开始逐步指引':route?'查看计划，确认后执行':'发送指令'
 send.title=title
 send.setAttribute('aria-label',route||phase||walkthrough?title:'发送')
 hint.dataset.intent=route?'route':builtIn?'starter':''
 hint.textContent=phase?phase+'  ·  Esc 停止':builtIn?
   (builtIn==='game'?'回车开始本地对弈 · 随时可以接手':builtIn==='market'?'回车打开东方财富 · 仅查看公开行情':'回车打开 QQ 音乐网页版 · 不自动播放'):walkthrough?.labels?
   walkthrough.labels.length+' 步指引 · 你点击并确认，轻点再找下一步':route?
   (route.dest.length+1)+' 步 · '+route.dest.map(k=>Routes.outputs[k]).join(' › ')+' · 回车预览':
   mode==='ask'?'Enter 发送  ·  Shift + Enter 换行':modes[mode][2]
 hint.title=route?hint.textContent:''
 window.artHint?.()
}
task.addEventListener('input',e=>{if(!e.isComposing)syncSend()})
task.addEventListener('compositionend',syncSend)
function sync(){
 paintMode();fitTask()
 $('send').innerHTML=icon(phase?'square':'arrow-up')
 syncSend()
 $('record').classList.toggle('live',!!recording)
 $('record').innerHTML=icon(recording?'square':'mic')
 $('record').title=recording?'停止录音并转写':/转写/.test(phase)?'正在转写语音':'说出你的任务'
 $('pick').disabled=!!phase
 $('launchBtn').disabled=!!phase
 window.paintStudio?.()
 $('record').disabled=!!phase&&!recording
 task.placeholder=recording?'正在聆听，点击麦克风结束…':phase||['想问点什么？也可以点麦克风说话','试试“先点文本，再点击识别字幕”','说说你想交给轻点的任务'][Object.keys(modes).indexOf(mode)]
 $('attach').innerHTML=attached?`<div class="row attachment" data-watching="${observing}"><button data-do="preview"><img src="${attached.screen.url}" alt="窗口预览"><div style="text-align:left"><b class="clamp">${H(attached.name)}</b><small>${observing?'本机跟随 · 还剩 <span data-clock></span>':plan?.guidePath?'逐步指引 · 本机识别':attached.ocr===''?'暂无文字 · 点击预览':(attached.ocr?'提问时分享识别文字':'提问时分享这张截图')+' · 点击预览'}</small></div></button>${btn('observe',observing?'停止跟随':'本机跟随','scan','secondary')}${btn('mark','手动标点','crosshair','secondary')}${btn('extract','提取文字','scan-text','secondary')}${btn('refresh','','refresh-cw','icon')}${btn('detach','','x','icon')}</div>`:''
 if(attached){
  for(const [name,text] of Object.entries({refresh:'刷新窗口画面',detach:'移除窗口',observe:observing?'停止本机跟随':'在本机跟随此窗口 60 秒'})){
   const b=$('attach').querySelector('[data-do="'+name+'"]');b.title=text;b.setAttribute('aria-label',text)
   if(name==='observe')b.setAttribute('aria-pressed',String(observing))
  }
  watchStatus()
 }
}
async function nav(p){
 if(page==='settings')discardCheck()
 if(isCompact)await call('compact',false)
 voiceEnd?.();if(mainSpeech)cancelVoice()
 page=p;$('desk').hidden=p!=='home';$('sub').hidden=p==='home'
 $('sub').innerHTML='';$('sub').scrollTop=0;document.body.dataset.page=p
 chrome()
 if(p==='skills')skills()
 if(p==='history')records()
 if(p==='settings'){settingsProvider=profile.provider;settings()}
 if(p==='directory')await toolDirectory()
 if(p==='home')task.focus()
}
function skills(){
 $('sub').innerHTML=`<h2>快捷指令</h2><p class="subtitle">选一条放进输入框，改好细节再发送。</p><div class="segment">${['全部','精选','跨软件','办公','设计','创作','教育','活动','游戏','电商'].map(c=>btn('category',c,'',category===c?'active':'',c)).join('')}</div><div class="cards">${cards(presets.map((p,i)=>[p,i]).filter(([p])=>category==='全部'||(category==='跨软件'&&Routes.parse(p[4]))||p[5]===category).map(([,i])=>i))}</div>`
}
let historyPending=false,historyReading=false,historyEpoch=0
async function restoreHistory(){
 if(!historyPending||historyReading)return
 const epoch=historyEpoch
 historyReading=true
 if(page==='history')records()
 try{
  const stored=await call('recent')
  if(epoch!==historyEpoch||!profile.remember)return
  const hasNew=history.length>0
  history=history.concat(stored.map(asThread)).slice(0,60)
  historyPending=false
  if(hasNew)await persistChats()
 }catch{if(epoch===historyEpoch)notify('上次记录仍保持加密，本次新记录暂留在内存。')}
 finally{
  if(epoch===historyEpoch){historyReading=false;chrome();if(page==='history')records()}
 }
}
function records(){
 $('sub').innerHTML=`<div class="between"><h2>对话记录</h2>${history.length&&!historyPending?btn('clear','清空记录','trash-2'):''}</div><p class="subtitle">${profile.remember?'在本机加密保留最近 60 个对话，每个最多 100 条消息。':'记录仅在本次运行期间保留。'}不保存窗口截图和语音。</p>${historyPending?'<div class="notice">'+(historyReading?'等待系统解锁上次记录，可继续本机操作。':btn('loadHistory','载入加密记录','lock','secondary'))+'</div>':''}${history.length?history.map((v,i)=>`<div class="chatRow"><button class="item" data-do="view" data-id="${i}"><i class="badge">${icon(modes[v.mode][1])}</i><span class="clamp"><strong>${H(v.task)}</strong><small>${H(v.time)} · ${modes[v.mode][0]}</small></span>${icon('chevron-right')}</button>${btn('drop','删除','trash-2','link',i)}</div>`).join(''):`<div class="box">还没有任务。${btn('home','去工作台','arrow-right','link')}</div>`}`
}
let connectionAttempt=0
function discardCheck(){
 const card=$('connectionCard')
 if(!card?.dataset.preview)return
 connectionAttempt++
 delete card.dataset.preview
 call('cancelBinding').catch(()=>{})
 card.querySelectorAll('button[disabled],input[disabled]').forEach(el=>el.disabled=false)
}
function settings(){
 discardCheck()
 const p=settingsProvider,bound=profile.connected[p],active=profile.provider
 const current=profile.connected[active]?('工作台正在使用 '+active.toUpperCase()+' · '+modelName()):'尚未绑定，仍可使用本机功能'
 $('sub').innerHTML=`<h2>偏好设置</h2><p class="subtitle">用你自己的 AI-HIVE 账号连接模型，权限和蜂蜜用量随账号切换。</p>
 <div class="box" id="connectionCard"><div class="between"><div><h3>连接 AI-HIVE</h3><small id="activeLink">${H(current)}</small></div><div class="segment">${['api','mcp'].map(k=>btn('provider',k.toUpperCase(),'',k===p?'active':'',k)).join('')}</div></div>
 ${profile.saved?.[p]?'<div class="notice">已保存连接。首次使用云端功能时，系统可能需要确认。你可以继续使用本机功能。</div>':''}<div class="join"><b>我的账号</b>${btn('open','1　注册 AI-HIVE','external-link','link','join')}${btn('open',p==='api'?'2　创建 API 密钥':'2　获取 MCP 密钥','external-link','link',p)}<span>3　粘贴并绑定</span></div>
 <p class="muted" style="margin-top:10px">${p==='api'?'一把 API 密钥用于对话、窗口分析、实时语音、作图和视频。实际可用模型以账号授权为准。':'使用蜂巢官方 MCP 密钥和网关。Mac 在本机识别文字，Windows 读取窗口控件。仅发送识别文本。'}</p>
 <label class="field"><div class="between">${p.toUpperCase()} 密钥 ${btn('open','获取密钥','external-link','link',p)}</div><input id="secret" type="password" spellcheck="false" autocomplete="off" placeholder="${bound?'已绑定，留空可沿用当前密钥':'请粘贴 AI-HIVE '+p.toUpperCase()+' 密钥'}"></label>
 <p class="muted">日常对话和电脑操作固定使用 GPT-6.3 Astra。图片与视频可在输入框单独选择创作模型。</p>
 <div class="row">${btn('bind','绑定并连接','link-2','primary')}${btn('probe','测试连接')}<div class="spacer"></div>${bound?btn('unbind','解除绑定','','danger'):''}</div>
 <p id="bindTip" role="status" class="muted">测试不会切换工作台的连接。点击「绑定并连接」后，密钥将由系统加密保存。</p></div>
 <div class="box" id="duplexPrefs"></div>
 <div class="box"><div class="between"><h3>我的记忆</h3>${btn('memory','管理记忆','history','secondary')}</div><small>本机按账户保存称呼、工作、个人偏好和操作摘要。可查看、修改、压缩或清空。</small></div><div class="box"><h3>通用</h3>
 <div class="setting between"><div>悬浮窗快捷键<small>通话中切换悬浮窗和工作台，按 Esc 结束通话</small></div><select id="hotkey">${['CommandOrControl+Shift+Space','CommandOrControl+Shift+J','CommandOrControl+Shift+K','Alt+Space'].map(k=>`<option value="${k}" ${k===profile.accelerator?'selected':''}>${short(k)}</option>`).join('')}</select></div>
 <label class="setting between"><div>保存对话历史<small>打开后在本机加密存储，关闭会清除磁盘中的历史</small></div><input type="checkbox" id="remember" ${profile.remember?'checked':''}></label>
 <label class="setting between"><div>朗读回答<small>只使用设备上的中文语音，按 Esc 停止</small></div><input id="voiceReply" type="checkbox" ${profile.voiceReply?'checked':''}></label></div>
 <div class="box"><div class="between"><h3>隐私与权限</h3>${btn('welcome','权限向导','shield-check','secondary')}</div><p class="muted" style="margin:9px 0">轻点仅在你主动选择、刷新或确认操作后读取指定窗口。普通语音输入在本机转写。实时对话和实况语音经你确认后发给 AI-HIVE。</p>
 ${profile.mac?['screen','access','mic'].map((k,i)=>`<div class="setting between"><div>${['屏幕录制','辅助功能','麦克风'][i]}<small>${['选择窗口时使用','确认点击、滚动或输入时使用','点麦克风后开始录音'][i]}</small></div>${btn('open','系统设置','external-link','secondary',k)}</div>`).join(''):'<div class="notice">支持普通权限的主窗口。部分受保护应用或管理员窗口无法读取。</div>'}
 </div><div class="box"><h3>近 30 天的运行情况</h3><p id="operationStats" class="muted">正在读取本机统计…</p><small>统计这台电脑的对话、操作、转写、读网页、创作核价与提交请求。失败含网络、余额和输入错误。取消不计入成功率。仅在本机保存每日计数。</small></div><div class="between muted">轻点 Qing · 1.2.4 <span>${btn('help','使用指南','circle-help','link')}${btn('upgradeQing','下载更新','arrow-up-right','link')}</span></div>`
 renderDuplexPrefs()
 const stats=$('operationStats')
 call('operationStats').then(v=>{
   if(stats?.isConnected)stats.textContent=(v.total?'请求成功率 '+v.rate+'%　·　成功 '+v.ok+' / '+v.total+'　·　错误 '+v.failed+'　·　异常中断 '+v.interrupted:'暂时没有完成的请求')+'　·　取消 '+v.cancelled+'　·　耗时超过 15 秒 '+v.slow+(v.stored?'':'　·　统计文件暂不可用')
 }).catch(()=>{if(stats?.isConnected)stats.textContent='暂时无法读取统计。'})
 $('secret').oninput=()=>{
   discardCheck()
   $('bindTip').dataset.kind='edit'
   $('bindTip').textContent='尚未绑定这次修改。测试只检查模型目录'+(p==='api'?'和余额':'')+'，不会发起模型对话。'
 }
 for(let k of ['hotkey','remember','voiceReply'])$(k).onchange=async()=>{
  try{
   profile=await call('prefs',{hotkey:$('hotkey').value,remember:$('remember').checked,voiceReply:$('voiceReply').checked})
   if(!profile.remember){resetSaveState();historyEpoch++;historyReading=false;historyPending=false}
   if(profile.remember&&!historyPending)await persistChats()
   chrome();notify('偏好已更新')
  }catch(e){notify(e.message);settings()}
 }
}
async function binding(save){
 const card=$('connectionCard')
 if(!card||card.dataset.preview==='checking'||card.dataset.preview==='saving')return
 const p=settingsProvider,key=$('secret').value.trim(),model=profile.models[p]
 const active=++connectionAttempt
 const current=()=>active===connectionAttempt&&card.isConnected&&page==='settings'&&settingsProvider===p
 const buttons=card.querySelectorAll(save?'button,input':'button:not([data-do="provider"])')
 buttons.forEach(b=>b.disabled=true)
 card.dataset.preview=save?'saving':'checking'
 const tip=$('bindTip')
 tip.dataset.kind='busy'
 tip.textContent=save?'正在核对并保存连接…':'正在核对模型目录'+(p==='api'?'和余额':'')+'…'
 if(!save)tip.insertAdjacentHTML('beforeend',btn('cancelProbe','取消测试','','link'))
 try{
   const res=await call('bind',{provider:p,key,model,save})
   if(!current()){
     if(save){profile=await call('profile');chrome()}
     return
   }
   if(save){
     delete card.dataset.preview
     profile=res.profile
     const draft=task.value
     resetLocal();task.value=draft;settings();chrome()
   }else card.dataset.preview='tested'
   const result=$('bindTip')
   result.dataset.kind=res.warning?'warning':'ok'
   result.textContent=(save?'已绑定 '+p.toUpperCase()+'。':'仅测试，工作台连接未切换。')+
    (res.warning||('已确认 GPT-6.3 Astra 可用。'+(save?'':'点击「绑定并连接」后生效。')))
   if(save)result.insertAdjacentHTML('beforeend',btn('home','回到工作台','arrow-right','link'))
 }catch(e){
   if(current()){
     delete card.dataset.preview
     tip.dataset.kind='warning'
     tip.textContent=(save?'未更改工作台连接。':'测试未通过。')+e.message
   }
 }finally{if(active===connectionAttempt)buttons.forEach(b=>b.disabled=false)}
}
function frame(s,target,zoom=false){
 if(target?.choice&&!zoom){
  const marks=target.marks.map((p,i)=>`<button type="button" data-do="pickMatch" data-id="${target.id}/${i}" style="left:${p.x*100}%;top:${p.y*100}%" aria-label="选择位置 ${i+1}" class="pin${p.y<.24?' below':''}">${i+1}</button>`).join('')
  return `<div class="frame" style="--ratio:${s.screen.width/s.screen.height}"><img src="${s.screen.url}" alt="同名目标预览">${marks}</div>`
 }
 return `<div class="frame ${zoom?'zoom':''}"><img src="${s.screen.url}" alt="本机窗口预览">${target?(target.marks||[target]).map((p,i)=>`<mark style="left:${p.x*100}%;top:${p.y*100}%">${target.marks?i+1:''}</mark>`).join(''):''}</div>`
}
async function windows(forSight=false,driveFirst=false){
 const returnMini=forSight==='duplex'&&isCompact
 if(isCompact)await call('compact',false)
 if(phase)return
 // Explicit entry into voice control, before choosing a window or opening a mic.
 if(forSight==='duplex'&&driveFirst)call('warmVoice').catch(()=>{})
 dialog(forSight?'选择实况窗口':'选择一个窗口','<p>正在本机读取窗口列表…</p>')
 const request=modal.firstElementChild
 try{
  const list=await call('list')
  if(!modal.open||request!==modal.firstElementChild)return
  dialog('选择一个窗口',`<p>仅预览选定窗口。${forSight?'开始前可核对语音和画面的接收方。':'云端请求会发送'+(profile.provider==='api'?'窗口截图':'提取的文字')+'。'}</p><input id="windowSearch" class="searchApps" placeholder="搜索应用或窗口标题" aria-label="搜索应用或窗口标题">${list.map(w=>`<button data-do="${forSight==='duplex'?'chooseDuplex':forSight?'chooseSight':'choose'}" data-id="${H(w.id)}" class="window"><i class="badge">${icon('app-window')}</i><span class="clamp">${H(w.name)}<small>${H(w.app)}</small></span>${icon('chevron-right')}</button>`).join('')||'<div class="notice">没找到可用窗口。请先打开目标应用，取消最小化并检查录屏权限。</div>'}${btn(forSight==='duplex'?'duplexWindows':forSight?'sight':'windows','刷新列表','refresh-cw','link')}`)
  if(driveFirst)for(const b of modal.querySelectorAll('[data-do="chooseDuplex"],[data-do="duplexWindows"]'))b.dataset.drive='1'
  if(returnMini)for(const b of modal.querySelectorAll('[data-do="chooseDuplex"]'))b.dataset.returnMini='1'
 }catch(e){if(!modal.open||request!==modal.firstElementChild)return;dialog('暂时无法选择窗口',`<p>${H(e.message)}</p>${btn('welcome','权限向导','shield-check','primary')}`)}
}
async function choose(id,forSight=false,returnMini=false,driveFirst=false){
 if(phase)return
 endObserve();closeRoute()
 const seq=++sequence, prior=attached?.frameId
 attached=plan=null;clearActions()
 phase='正在获取窗口预览';sync()
 if(modal.open)modal.close()
 try{
  const a=await call(id?'choose':'refresh',id||prior)
  if(seq!==sequence)return
  attached=a;sync();if(forSight){phase='';showSight(forSight==='duplex',returnMini,driveFirst)}else preview()
 }catch(e){
  if(seq!==sequence)return
  call('reset').catch(()=>{})
  dialog('窗口已断开','<p>'+H(e.message)+'</p><p>旧画面已移除，输入的文字仍在。</p>'+btn('windows','重新选择窗口','app-window','primary'))
 }finally{if(seq===sequence){phase='';sync()}}
}
function preview(){
 if(!attached)return
 const guided=plan?.choice||plan?.picked||mode==='guide'&&(plan?.guidePath||guidePath(task.value))
 dialog('核对窗口内容',`<p>${H(attached.app)} · ${attached.ocr===''?'暂未识别到文字。MCP 不会发送这张截图。':guided||Routes.parse(task.value)?.window?'只在本机处理所选窗口。':attached.ocr?'仅发送下面识别出的文字。':'将发送这张截图，请检查有无敏感信息。'}</p>${frame(attached,plan,true)}${attached.ocr?`<div class="notice" style="max-height:125px;overflow:auto">${H(attached.ocr)}</div>`:''}<div class="between">${btn('detach','移除窗口')}${attached.ocr===''&&!plan?.guidePath?btn('refresh','刷新预览','refresh-cw','secondary'):''}${btn('dismiss','返回输入框','check','primary')}</div>`,true)
}
function connect(){dialog('把 GPT 接到轻点',`<p>先注册 AI-HIVE，创建密钥并在轻点绑定。GPT 可回答问题、理解窗口并建议操作，按 AI-HIVE 账户计费。打开软件和本机提取文字可直接使用。</p><div class="row">${btn('open','注册 AI-HIVE','external-link','secondary','join')}${btn('settings','绑定密钥','key-round','primary')}</div>`)}
function message(text,user=false){
 $('desk').classList.add('isChat');thread.hidden=false
 const el=document.createElement('div');el.dataset.mode=mode;el.className='msg'+(user?' user':'')
 el.innerHTML=(user?'':'<span class="name"></span>')+`<div class="text">${H(text)}</div>`
 thread.appendChild(el);bottom(user);queueConversation();return el
}
// Keep the scroll position stable while the user reviews earlier results.
const latestButton=$('jumpLatest')
let pinned=true,scrollQueued=false,lastTop=0
function atLatest(){
 return thread.scrollHeight-thread.clientHeight-thread.scrollTop<=12
}
function updateLatest(){
 latestButton.hidden=thread.hidden||pinned||atLatest()
}
thread.addEventListener('scroll',()=>{
 if(thread.hidden||!thread.clientHeight)return
 if(atLatest())pinned=true
 else if(thread.scrollTop<lastTop||!scrollQueued)pinned=false
 lastTop=thread.scrollTop
 updateLatest()
},{passive:true})
function bottom(force=false){
 // Chromium can defer scroll events and painting while resizing an occluded window.
 if(force)pinned=true
 else if(!scrollQueued&&thread.clientHeight&&thread.scrollTop<lastTop-1&&!atLatest())pinned=false
 if(scrollQueued)return
 scrollQueued=true
 queueMicrotask(()=>{
   scrollQueued=false
   if(!thread.clientHeight)return
   if(pinned)thread.scrollTop=thread.scrollHeight
   lastTop=thread.scrollTop
   updateLatest()
 })
}
function resetScroll(){
 lastTop=0;pinned=true;latestButton.hidden=true
}
latestButton.addEventListener('click',()=>{
 bottom(true)
 task.focus({preventScroll:true})
})
new ResizeObserver(()=>bottom(pinned&&!!plan?.guidePath)).observe(thread)
function clearActions(){thread.querySelectorAll('.actionUI').forEach(n=>n.remove())}
function record(task,answer){saveConversation(task,answer)}
function speak(txt){
 speechSynthesis.cancel()
 const voice=speechSynthesis.getVoices().find(v=>v.localService&&/^zh/i.test(v.lang))
 if(!voice){notify('请先在系统里安装中文朗读语音');return}
 const u=new SpeechSynthesisUtterance(txt.slice(0,1600));u.voice=voice;u.lang=voice.lang;speechSynthesis.speak(u)
}
function renderGuide(el,p){
 const {labels,index,found}=p.guidePath
 const last=index===labels.length-1
 el.classList.add('guideMessage','actionUI')
 el.replaceChildren()
 const steps=labels.map((label,i)=>`<li ${i===index?'aria-current="step"':''} data-state="${i<index?'done':i===index?'now':'later'}"><i>${i<index?icon('check'):i+1}</i><span>${H(label)}</span></li>`).join('')
 const action=found?btn('guideNext',last?'我已完成':'已点击，找下一步',last?'check':'arrow-right','primary',p.id):''
 el.insertAdjacentHTML('beforeend',`<section class="messageCard actionUI guideCard" aria-label="逐步指引">
 <div class="between"><strong aria-live="polite">指给我　${index+1} / ${labels.length}　·　${found?'请点击':'未找到'}「${H(labels[index])}」</strong>${btn('preview','放大核对','maximize-2','link')}</div>
 <ol aria-label="指引步骤">${steps}</ol>${frame(attached,found?p:null)}
 <small>${found?'在原窗口点击后，回到这里确认。':H(p.reason)}${found&&last?'完成后将移除预览。':''}</small>
 <div class="act row">${action}${found?btn('guide','在屏幕标出','crosshair'):''}${btn('guideRetry','重新查找','refresh-cw',found?'secondary':'primary',p.id)}${btn('cancel','结束指引','','link')}</div></section>`)
 const img=el.querySelector('.frame img')
 const ratio=attached.screen.width/attached.screen.height
 if(Number.isFinite(ratio)&&ratio>0)img.parentElement.style.setProperty('--ratio',String(ratio))
 bottom(true)
}
async function advanceGuide(id,retry){
 if(phase||!plan?.guidePath||mode!=='guide'||!attached||plan.id!==id)return
 const seq=++sequence
 phase=retry?'正在重新定位':plan.guidePath.index+1===plan.guidePath.labels.length?'正在结束指引':'正在原窗口查找下一步'
 sync()
 try{
  const r=await call('advanceGuide',{id,frameId:attached.frameId,retry})
  if(seq!==sequence)return
  plan=attached=null;clearActions()
  if(r.finished){
   message('你已确认全部 '+r.total+' 步，指引结束。已移除窗口预览。')
   latest=null
  }else{attached=r.attached;answer(r.result)}
 }catch(e){
  if(seq!==sequence)return
  clearActions();plan=attached=null
  if(!task.value)task.value=latest||''
  call('reset').catch(()=>{})
  const el=message(e.message+' 指引已停止。')
  el.insertAdjacentHTML('beforeend',btn('windows','重新选择窗口','app-window','secondary'))
 }finally{if(seq===sequence){phase='';sync();bottom(true)}}
}
async function chooseMatch(token){
 const [id,num]=token.split('/')
 if(phase||mode!=='act'||!attached||!plan?.choice||plan.id!==id)return
 const seq=++sequence
 phase='正在核对所选位置';sync()
 try{
  const r=await call('pickMatch',{id,index:Number(num),frameId:attached.frameId})
  if(seq!==sequence)return
  clearActions();plan=null;attached=r.attached;answer(r.result)
 }catch(e){
  if(seq!==sequence)return
  clearActions();plan=attached=null
  if(!task.value)task.value=latest||''
  call('reset').catch(()=>{})
  message(e.message).insertAdjacentHTML('beforeend',btn('windows','重新选择窗口','app-window','secondary'))
 }finally{if(seq===sequence){phase='';sync();bottom(true)}}
}
function answer(result){
 const el=message(result.reason)
 if(result.choice&&result.id&&attached){
  plan=result
  const marks=plan.marks
  const pair=marks.length===2?Math.abs(marks[0].y-marks[1].y)<.06?['左侧','右侧']:['上方','下方']:null
  const options=marks.map((_,i)=>btn('pickMatch',(i+1)+'　'+(pair?.[i]||plan.label),'','secondary',plan.id+'/'+i)).join('')
  el.insertAdjacentHTML('beforeend',`<section class="messageCard actionUI choiceCard" aria-label="选择同名按钮">
    <div class="between"><b>已暂停 · 选择「${H(plan.label)}」</b>${btn('preview','放大核对','maximize-2','link')}</div>
    ${frame(attached,plan)}
    <small>选好后再确认点击。${plan.remaining>1?'后续 '+(plan.remaining-1)+' 步已保留。':''}</small>
    <div class="act row">${options}${btn('cancel','停止','','link')}</div></section>`)
  bottom(true);return
 }
 if(result.id&&attached&&result.guidePath){
  plan=result
  renderGuide(el,result)
  if(profile.voiceReply)speak(result.reason)
  return
 }
 if(result.local)el.querySelector('.name').insertAdjacentHTML('beforeend','<small>本机处理 · 未发送到云端</small>')
 Reading.answerTools(el)
 if(profile.voiceReply)speak(result.reason)
 if(result.id&&attached){
   plan=result
   let desc={point:'指引位置',type:'填入文字',click:'点击',scroll:'滚动'}[plan.action]
   el.insertAdjacentHTML('beforeend',`<div class="messageCard actionUI"><div class="between"><b>${desc} · ${H(plan.label)}</b>${btn('preview','放大核对','maximize-2','link')}</div>${frame(attached,plan)}${plan.text?`<div class="notice">${H(plan.text)} ${btn('copyText','复制','','link')}</div>`:''}
    <small>${plan.action==='point'?'只显示位置，不会点击。':'请核对蓝圈目标，确认后只执行这一步。'}建议 60 秒内有效。</small><div class="act row">${plan.action!=='point'?btn('apply','确认'+desc,'check','primary'):''}${(plan.chain||plan.cloud)&&plan.action!=='point'?btn('follow','连续协助','arrow-right','secondary'):''}${btn('guide','屏幕指引','crosshair',plan.action==='point'?'primary':'secondary')}${btn('cancel','取消','','link')}${plan.action==='point'&&!plan.marks?btn('followClick','改为点击','mouse-pointer-click','secondary'):''}</div></div>`)
 }
 bottom()
}
function resetLocal(){
 window.Intake?.clear()
 window.exitArt?.(false)
 activeThread=null;conversationDirty=false;clearTimeout(chatSave);closePop();task.style.height=''
 endObserve();closeRoute();resetScroll()
 sequence++;cancelVoice();speechSynthesis.cancel();phase='';thread.replaceChildren();thread.hidden=true;$('desk').classList.remove('isChat');attached=plan=latest=null;task.value='';mode='ask';sync()
}
async function newTask(){
 flushConversation()
 voiceEnd?.();cancelVoice()
 await call('reset');resetLocal();await nav('home')
}
function cancelTask(){
 const cancelled=call('cancel')
 stopped()
 return cancelled
}
function stopped(){
 endObserve();closeRoute()
 if(liveResponse?.seq===sequence){
   if(!task.value&&liveResponse.draft)task.value=liveResponse.draft
   if(liveResponse.requestMessage?.classList.contains('unanswered'))liveResponse.requestMessage.remove()
   liveResponse.el.remove()
   liveResponse=null
 }
 if(liveWork?.seq===sequence){
   stoppedWork(liveWork.box)
   if(!liveWork.box._saved&&!task.value)task.value=liveWork.box._prompt
 }
 sequence++;phase='';plan=null;clearActions();cancelVoice();speechSynthesis.cancel();sync();notify('已停止，未继续执行后续步骤')
}

async function send(cont=false,confirmed=false,batch=null){
 if(phase)return cancelTask()
 if(window.artActive?.())return window.quoteArt()
 if(isCompact){await call('compact',false);if(attached){preview();return}}
 let txt=cont?latest:task.value.trim()
 if(!txt){task.focus();notify('说说你想做什么');return}
 if(!cont&&!attached&&mode==='ask'&&!window.Intake?.has()&&/^(?:(?:请)?记住(?:一下)?[：: ]*我(?:是|习惯|喜欢|的工作是|的职业是|的偏好是)|(?:请)?忘记我的(?:工作|职业|背景|偏好)[。！!]?$|(?:你记得我什么|你记得我的哪些信息|我的记忆|你记住了什么)[？?。]?$)/.test(txt)){
   const rev=sequence
   try{
     await call('memoryCommand',txt)
     if(rev!==sequence||task.value.trim()!==txt)return
     task.value='';sync();return window.studioAction('memory')
   }catch(e){return notify(e.message)}
 }
 let materials
 if(window.Intake?.has()){
   if(cont||mode!=='ask'||attached)return notify('请在问一问中单独发送附件。')
   if(!profile.connected[profile.provider])return connect()
   materials=Intake.packet(batch)
   if(!materials)return Intake.review(txt)
 }
 if(!cont&&!attached&&mode==='act'){
  const intent=toolIntent(txt)
  if(intent)return tryTool(txt,intent)
 }
 const starter=!materials&&Starters.match(txt)
 if(starter&&attached)return notify('请先移除已选择的窗口，再启动这条示例。')
 const guideOnly=mode==='guide'&&!cont&&!!guidePath(txt)
 const route=!materials&&!cont&&!guideOnly&&Routes.parse(txt)
 const work=!materials&&!cont&&workRequest(txt)
 const search=!materials&&!cont&&browserRequest(txt)
 const launch=!materials&&!guideOnly&&(starter||opening(txt)||!!search||!!work||!!route||/→|->/.test(txt))&&!cont
 if(launch&&mode!=='act'){
   dialog('此操作需要「帮我做」', '<p>当前为「'+modes[mode][0]+'」，不会启动软件或写入文件。切换后请检查指令再发送。</p>'+btn('toAct','切换到帮我做','arrow-right','primary')+' '+btn('dismiss','返回'))
   return
 }
 if(route?.window&&!attached)return windows()
 endObserve();closeRoute()
 if(!launch&&mode==='ask'&&!attached){
   if(window.hiveBlocked?.()){window.updateStatus?.();return notify('当前云端不可用，仍能打开软件和使用本地指令。')}
   if(!profile.connected[profile.provider])return connect()
 }
 if(!launch&&mode!=='ask'&&!attached){
   if(mode==='guide')return windows()
   return dialog('需要我怎么做？','<p>要操作正在使用的软件，请选择窗口。要把一句话整理成计算、文档或看板计划，可以让 GPT 先拆步骤。</p><p class="notice">只把输入框文字送到 AI-HIVE，按账户计费。先返回可编辑计划，不会直接操作电脑。</p>'+btn('windows','选择窗口','app-window','primary')+' '+btn('compose','用 GPT 拆步骤','sparkles','secondary')+' '+btn('skills','本机快捷指令','','link'))
 }
 if(attached&&!launch&&!guideOnly&&!confirmed&&!(mode==='ask'&&txt==='提取窗口文字')){
   if(attached.ocr===''){
     return dialog('暂未识别到文字','<p>MCP 只发送识别出的文字。没有发送截图，输入的内容已保留。等窗口加载完或放大文字后，再刷新预览。</p><div class="row">'+btn('dismiss','返回修改')+btn('refresh','刷新预览','refresh-cw','primary')+'</div>')
   }
   const check=attached.frameId
   dialog('确认窗口内容',`<p>本次可能向 AI-HIVE 发送${attached.ocr?'识别出的文字':'当前预览'}。请先检查敏感信息。</p>${frame(attached,plan,true)}<div class="row">${btn('dismiss','返回修改')}${btn('shareWindow','确认并继续','check','primary',check)}</div>`,true)
   modal._continue=cont;modal._payload={txt,mode,seq:sequence}
   return
 }
 const seq=++sequence,draft=cont?'':task.value
 latest=txt;task.value='';plan=null;clearActions()
 phase=starter?(starter==='market'?'正在核对东方财富的指数和时间':starter==='game'?'正在打开五子棋':'正在 QQ 音乐的公开推荐中挑歌单'):guideOnly?'正在本机查找第一步':route?'正在核对操作顺序':work?'正在准备本机操作':search?'正在浏览器中搜索 B 站':launch?'正在打开应用':attached?'正在处理窗口':'正在连接 AI-HIVE';sync()
 const requestMessage=cont?null:message(txt,true)
 // Only completed questions may become context when a conversation is reopened.
 if(mode==='ask'&&!launch)requestMessage?.classList.add('unanswered')
 const loading=message(phase+'…')
 const stamp=Date.now()
 liveResponse={seq,el:loading,content:'',draft,requestMessage}
 const elapsed=setInterval(()=>{if(seq!==sequence||liveResponse?.content)return
    loading.querySelector('.text').textContent=phase+' · '+Math.floor((Date.now()-stamp)/1000)+' 秒　Esc 停止'
 },1000)
 loading.classList.add('pending')
 loading.querySelector('.name').innerHTML='<i class="busy">'+icon('loader-circle')+'</i> '+(search?'轻点 · B 站':launch||guideOnly?'轻点 · 本机':H(modelName()))
 try{
   const result=await call('send',{task:txt,mode,materials,continuing:cont,guideOnly,turn:seq,frameId:attached?.frameId??null})
   if(seq!==sequence)return
   requestMessage?.classList.remove('unanswered')
   if(result.action==='starter'){
     attached=plan=latest=null
     const el=message(result.reason)
     const follow=result.kind==='market'&&result.matched
       ?btn('explainMarket','让 AI 讲讲这些数字','messages-square','secondary')
       :result.kind!=='game'&&!result.matched?btn('windows','选择网页窗口','app-window','secondary'):''
     el.insertAdjacentHTML('beforeend',`<div class="row actionUI">${follow}${btn('new','新对话','plus','link')}</div>`)
     record(txt,result.reason);return
   }
   if(result.action==='route'){if(!result.reference)attached=null;plan=latest=null;return presentRoute(result,txt)}
   if(result.action==='work'){attached=plan=latest=null;return presentWork(result,txt)}
   if(result.action==='search'){
     attached=plan=latest=null
     const el=message(result.reason)
     el.dataset.matched=String(!!result.matched)
     if(result.title)el.insertAdjacentHTML('beforeend',`<div class="videoResult"><i>${icon('play')}</i><div><small>B 站　/　${H(result.query)}</small><b>${H(result.title)}</b></div></div>`)
     el.insertAdjacentHTML('beforeend',`<div class="row actionUI">${result.review?btn('reviewSearch','本机识别并挑一条','scan-text','primary',result.review):''}${result.token?btn('video','打开这条视频','play','primary',result.token):''}${btn('windows','选择结果窗口','app-window','secondary')}</div>`)
     record(txt,result.reason+(result.title||''));return
   }
   if(result.action==='launched'){attachApp(result);return}
   if(materials&&batch===Intake.version())Intake.clear()
   answer(result);record(txt,result.reason)
 }catch(e){
   if(seq!==sequence)return
   if(!launch&&mode==='ask'&&liveResponse?.seq===seq&&liveResponse.content){
     // Display partial text only. Do not record it or use it to plan the next action.
     const partial=message(liveResponse.content)
     partial.classList.add('interrupted')
     partial.querySelector('.name').insertAdjacentHTML('beforeend','<small>回复中断 · 仅显示已收到的部分</small>')
     partial.insertAdjacentHTML('beforeend',btn('copy','复制已收到的文字','copy','link'))
   }
   if(!window.hiveBlocked?.()||launch||attached&&!/限流|蜂巢|余额/.test(e.message)){
    const el=message(e.message)
    if(!launch&&mode==='ask')el.classList.add('unanswered')
    if(launch||/绑定|识别|窗口/.test(e.message))el.insertAdjacentHTML('beforeend',btn(launch?'apps':attached?'mark':'settings',launch?'选择应用':attached?'手动标点':'绑定 AI-HIVE','arrow-right','secondary'))
   }
   if(!task.value)task.value=draft||txt
 }finally{clearInterval(elapsed);if(liveResponse?.seq===seq)liveResponse=null;loading.remove();if(seq===sequence){phase='';sync();bottom()}}
}
async function perform(guide,follow=false){
 if(!plan||plan.choice||phase)return
 const seq=++sequence
 const wasLocal=plan.local
 phase=guide?'正在标出位置':'正在检查目标';sync()
 try{
  const res=await call('apply',{id:plan.id,guide,follow})
  if(seq!==sequence)return
  if(res.review){
   clearActions();plan=null;attached=res.next
   if(res.proposal)answer(res.proposal)
   else{
    const el=message(res.why)
    el.insertAdjacentHTML('beforeend','<div class="messageCard actionUI">'+frame(attached)+btn('preview','放大核对','maximize-2','secondary')+'</div>')
    if(!task.value)task.value=latest||''
   }
   return
  }
  if(follow){
   clearActions();plan=null;attached=res.next;message(res.why)
   if(res.proposal)answer(res.proposal)
   return
  }
  if(res.guided&&plan.guidePath){notify('在原窗口点击后，回来确认这一步。');return}
  if(res.guided){if(plan.action==='point'){plan=null;clearActions();notify('指引结束。操作后可刷新窗口继续提问。')}return}
  clearActions();plan=null;attached=res.next
  const el=message(`已执行第 ${res.count} 步。${attached?'请检查更新后的画面。':'窗口已改变，请重新选择。'}`)
  if(attached)el.insertAdjacentHTML('beforeend',`<div class="actionUI messageCard">${frame(attached)}<div class="row">${res.count<6&&latest&&!wasLocal?btn('continue','检查下一步','arrow-right','primary'):''}${btn('detach','结束任务','check')}</div></div>`)
 }catch(e){if(seq===sequence){clearActions();plan=null;message(e.message);if(!task.value)task.value=latest||''}}
 finally{if(seq===sequence){phase='';sync();bottom()}}
}
