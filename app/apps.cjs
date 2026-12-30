'use strict'
// Public names resolve only to entries in an OS inventory. Never pass user text to the OS.
const {blockedWindow}=require('./core.cjs')
const catalog=[
 ['calculator','计算器','com.apple.calculator','Calculator|calc|WindowsCalculator|计算器'],
 ['notes','备忘录','com.apple.Notes','Notes|备忘录'],
 ['text','文本编辑','com.apple.TextEdit','TextEdit|文本编辑|记事本|Notepad|WindowsNotepad'],
 ['wps','WPS','com.kingsoft.wpsoffice.mac','WPS Office|WPSOffice|WPS表格|WPS文字|wps|et|kingsoft|wpsoffice'],
 ['excel','Excel','com.microsoft.Excel','Microsoft Excel|excel'],
 ['word','Word','com.microsoft.Word','Microsoft Word|winword|word'],
 ['ppt','PowerPoint','com.microsoft.Powerpoint','Microsoft PowerPoint|PPT|powerpnt|PowerPoint'],
 ['chrome','Chrome','com.google.Chrome','Chrome|Google Chrome|谷歌浏览器|谷歌'],
 ['edge','Edge','com.microsoft.edgemac','Edge|Microsoft Edge|msedge'],
 ['safari','Safari','com.apple.Safari','Safari|苹果浏览器'],
 ['firefox','Firefox','org.mozilla.firefox','Firefox|Mozilla Firefox|火狐浏览器'],
 ['wechat','微信','com.tencent.xinWeChat','微信|WeChat|Weixin'],
 ['work','企业微信','com.tencent.WeWorkMac','企业微信|WeCom|WXWork|WeWork'],
 ['lark','飞书','com.electron.lark','飞书|Lark|Feishu'],
 ['ding','钉钉','com.alibaba.DingTalkMac','钉钉|DingTalk'],
 ['qq','QQ','com.tencent.qq','QQ|腾讯QQ'],
 ['meeting','腾讯会议','com.tencent.meeting','腾讯会议|TencentMeeting|WeMeet|WeMeetApp'],
 ['zoom','Zoom','us.zoom.xos','Zoom Workplace|Zoom'],
 ['reminders','提醒事项','com.apple.reminders','提醒事项|Reminders'],
 ['calendar','日历','com.apple.iCal','Calendar|日历'],
 ['preview','预览','com.apple.Preview','预览|Preview'],
 ['finder','访达','com.apple.finder','Finder|访达'],
 ['music','音乐','com.apple.Music','Music|Apple Music|音乐'],
 ['photos','照片','com.apple.Photos','照片|Photos|Microsoft Photos'],
 ['mail','邮件','com.apple.mail','邮件|Mail'],
 ['pages','Pages','com.apple.iWork.Pages','Pages|文稿'],
 ['keynote','Keynote','com.apple.iWork.Keynote','Keynote|讲演'],
 ['numbers','Numbers','com.apple.iWork.Numbers','Numbers|表格'],
 ['maps','地图','com.apple.Maps','Maps|地图'],
 ['chatgpt','ChatGPT','com.openai.chat','ChatGPT|Chat GPT'],
 ['notion','Notion','notion.id','Notion'],
 ['figma','Figma','com.figma.Desktop','Figma'],
 ['obsidian','Obsidian','md.obsidian','Obsidian|黑曜石'],
 ['outlook','Outlook','com.microsoft.Outlook','Microsoft Outlook|Outlook'],
 ['paint','画图','','Paint|mspaint|画图'],
 ['capcut','剪映','com.lemon.lvpro','剪映|剪映专业版|JianyingPro'],
 ['blender','Blender','org.blenderfoundation.blender','Blender'],
 ['photoshop','Photoshop','com.adobe.Photoshop','Adobe Photoshop|Photoshop|PS'],
 ['slack','Slack','com.tinyspeck.slackmacgap','Slack'],
 ['telegram','Telegram','ru.keepcoder.Telegram','Telegram'],
 ['pdf','Acrobat','com.adobe.Acrobat.Pro','Adobe Acrobat|Acrobat|AcroRd32'],
 ['clock','时钟','com.apple.clock','Clock|时钟|Windows Clock']
]
const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/\s+/g,'')
const windowsAlias=s=>aliases.get(norm(s).replace(/^(blender)\d+\.\d+(?:\.\d+)?(?:lts)?$/,'$1').replace(/^(adobephotoshop)20\d\d$/,'$1'))
const aliases=new Map()
for(const [id,name,bundle,keys] of catalog)for(const k of [name,...keys.split('|')])aliases.set(norm(k),id)
function launchIntent(task){
 if(typeof task!=='string'||task.length>500||/[;|&`<>]/.test(task))return null
 const m=task.trim().replace(/[。！!]+$/,'').match(/^(?:(?:麻烦|请)?你?)?(?:帮我|给我)?(?:打开|启动|切换到|唤起|运行|切到)\s*(.+)$/iu)
 if(!m)return null
 const [,which,rest='']=m[1].match(/^(.+?)(?:(?:[，,、。；;]\s*|然后|并且|并|接着|再|\s+(?=找到|点击|输入|向下|向上))(.*))?$/u)||[]
 if(!which)return null
 const id=aliases.get(norm(which).replace(/(?:应用|软件|客户端)$/,''))
 if(!id)return null
 return {id,task:rest.replace(/^(?:然后|再|并且|并|接着)[，, ]*/,'').trim()}
}
function launcher(native,platform=process.platform){
 const mac=platform==='darwin'
 let snapshot,at=0
 async function list(force=false,signal){
   if(!snapshot||force||Date.now()-at>60000){
    const records=await native('catalog',{bundles:mac?catalog.map(c=>c[2]).filter(Boolean):[]},signal)
    const data=new Map()
    for(const row of records){
     const item=mac?catalog.find(c=>c[2]&&norm(c[2])===norm(row.bundle)):catalog.find(c=>windowsAlias(row.name)===c[0])
     if(!item||data.has(item[0])||(!mac&&!/^[A-Za-z0-9_!.{}\\ :()+-]{1,180}$/.test(row.appId)))continue
     const [id,name,bundle,keys]=item
     data.set(id,{id,name,bundle,appId:row.appId,keys})
    }
    if(signal?.aborted)throw Error('已停止')
    snapshot=data;at=Date.now()
   }
   return [...snapshot.values()].map(({id,name,keys})=>({id,name:name==='文本编辑'&&!mac?'记事本':name,keys}))
 }
 async function launch(id,signal){
  const app=(await list(false,signal)).find(v=>v.id===id)
  if(signal?.aborted)throw Error('已停止')
  const record=snapshot.get(id)
  if(!app||!record)throw Error('没有找到受支持的本机应用。若软件已打开，可直接选择窗口。')
  const {pid}=await native('launch',mac?{bundle:record.bundle}:{appId:record.appId},signal)
  if(signal?.aborted)throw Error('已停止')
  const match=row=>!blockedWindow.test(row.app+' '+row.name)&&(mac?pid>0&&row.pid===pid:windowsAlias(row.app)===id)
  return {name:app.name,match,pid}
 }
 return {list,launch}
}
module.exports={launcher,launchIntent}
