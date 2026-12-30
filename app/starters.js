
'use strict'
// One shared catalog. Only the named built-ins have an automatic public-data or game action.
// Other ideas go through the ordinary chat, window guidance and Bilibili routes.
const Starters=(()=>{
 const items=[
  ['gamepad','打开网页版五子棋，看两个 AI 对弈','本地棋局自动开场，点一下就能接手。','act','打开网页版五子棋，让两个 AI 自动下一局，我可以随时接手。','随时接手','game'],
  ['market','打开东方财富，三句话看懂上证指数','核对报价时间、涨跌和区间，不登录或交易。','act','打开东方财富，用三句话讲清上证指数的涨跌和盘中表现。','只读行情','market'],
  ['headset','打开 QQ 音乐，挑一张适合夜跑的歌单','从公开推荐中挑一张，打开歌单页，播放由你决定。','act','打开 QQ 音乐，帮我挑一张适合夜跑的歌单，先别播放。','只选不播','run'],
  ['clapperboard','去 B 站找一个让人看呆的篮球十佳球','打开浏览器搜索，挑一条候选视频。','act','打开 Chrome，帮我用 B 站找一个篮球十佳球视频','找视频'],
  ['wallet-small','四个朋友出去玩，算算谁该给谁转多少','三笔垫付，凑出最少的转账次数。','ask','四人旅行平摊费用，小林付了 1260 元住宿，小陈付了 480 元车费，小周付了 360 元饭钱，小许没垫钱。列出每人应付、最少几笔能结清和一段能直接贴到群里的话。只做计算，不发消息。','算笔账'],
  ['scan','在剪映里，带我给整段视频加上字幕','选择剪映窗口，一次只指下一步。','guide','先点击「文本」，再点击「识别字幕」','跟着点'],
  ['route-pin','周六去杭州，安排一条不走回头路的路线','按步行距离、用餐和日落排出一日游。','ask','周六早上 10 点从杭州龙翔桥地铁站出发，想看西湖、坐船、吃小吃，傍晚看日落。给我一条尽量不折返的路线，写明估计的步行时间、下雨备选和需事先核对的开放信息。不要代订。','排路线'],
  ['headset','打开 QQ 音乐，挑一张适合自驾的歌单','从公开歌单里寻找自驾、车载主题，不自动播放。','act','打开 QQ 音乐，给周末自驾挑一张歌单，先别播放。','只选不播','drive'],
  ['highlighter','在 Photoshop 里，教我一键去掉照片背景','选中 PS 窗口，跟着标记找下一步。','guide','请在当前 Photoshop 窗口标出“移除背景”，如果它不在画面内，请只指出到达它的下一步。','跟着点'],
  ['clapperboard','去 B 站找一段从太空看地球的延时摄影','找一个太空视角的视频，先看标题。','act','打开 Chrome，帮我用 B 站找一个空间站俯瞰地球延时摄影视频','找视频'],
  ['messages-square','用冰箱里仅剩的三样食材，救一下晚饭','改成你现有的食材，看看 15 分钟能做什么。','ask','只有鸡蛋、西红柿和剩米饭，另有油和盐。帮我安排 15 分钟、只用一口锅的两人晚饭，按分钟给步骤，最后告诉我怎么少洗两个碗。','想办法'],
  ['scan','在浏览器里，带我找到刚下载的文件','选择浏览器窗口，按指引找到下载记录。','guide','请在当前浏览器窗口指出下载记录的入口。如果它藏在菜单里，只标出要先点的按钮，不打开文件。','跟着点']
 ]
 const entries=items.map(([icon,title,detail,mode,text])=>[icon,title,detail,mode,text,'精选'])
 const normalize=s=>typeof s==='string'?s.trim().replace(/,/gu,'，').replace(/[。！!]+$/u,'').replace(/\s+/gu,'').toLowerCase():''
 function match(text){
   const prompt=normalize(text)
   if(!prompt)return null
   const music=prompt.match(/^(?:请)?打开qq音乐，?(?:帮我|给我)?(?:挑|选|找)(?:一张|个|一份)?(?:适合)?(夜跑|跑步|慢跑|开车|自驾|周末自驾|自驾游)(?:听)?的?歌单(?:，?(?:先别|不要|不自动)播放)?$/u)
   if(music)return /夜跑|跑步|慢跑/.test(music[1])?'run':'drive'
   if(/^(?:请)?打开东方财富，?(?:帮我)?(?:看看|看一下|解读|分析)(?:今天的)?上证指数$/u.test(prompt))return 'market'
   if(/^(?:请)?打开(?:网页(?:版)?)?五子棋(?:网页)?，?(?:让)?(?:两个)?ai(?:对弈|对战|自己下|下一局)$/u.test(prompt))return 'game'
   return items.find(row=>row[6]&&(normalize(row[4])===prompt||normalize(row[1])===prompt))?.[6]||null
 }
 return {entries,tags:items.map(r=>r[5]),match}
})()
if(typeof module!=='undefined')module.exports=Starters
