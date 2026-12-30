
'use strict'
const {match}=require('./starters.js')
const page='https://quote.eastmoney.com/zs000001.html'
const quote='https://push2.eastmoney.com/api/qt/stock/get?secid=1.000001&fields=f43,f44,f45,f46,f57,f58,f60,f86,f170&fltt=2'
const music='https://y.qq.com/'
function shanghai(time){return new Date(time+8*3600000).toISOString().slice(0,16).replace('T',' ')}
function summarize(payload,now=Date.now()){
 const d=payload?.data
 if(payload?.rc!==0||d?.f57!=='000001'||d.f58!=='上证指数')return null
 const {f43:last,f44:high,f45:low,f46:open,f60:previous,f86:epoch,f170:percent}=d
 if(![last,high,low,open,previous].every(n=>Number.isFinite(n)&&n>0&&n<1e6)||
    !Number.isFinite(percent)||!Number.isSafeInteger(epoch)||
    low>Math.min(open,last)||high<Math.max(open,last)||Math.abs((last/previous-1)*100-percent)>.015)return null
 const t=epoch*1000
 if(t>now+60000||now-t>7*86400000)return null
 const stamp=shanghai(t),date=stamp.slice(0,10)
 const label=date===shanghai(now).slice(0,10)?'报价时间':'历史报价'
 const direction=last===previous?'与昨收持平':(last>previous?'较昨收上涨 ':'较昨收下跌 ')+Math.abs(percent).toFixed(2)+'%'
 const place=high===low?'点位没有变化':(last-low)/(high-low)>.75?'靠近区间高位':(last-low)/(high-low)<.25?'靠近区间低位':'位于区间中段'
 return '东方财富 · '+label+' '+stamp+'（北京时间，数据可能延迟）\n\n上证指数报 '+last.toFixed(2)+' 点，'+direction+'。\n盘中最低 '+low.toFixed(2)+' 点，最高 '+high.toFixed(2)+' 点，报价时'+place+'。\n'+(last===open?'这一点位与开盘时相同':'从开盘的 '+open.toFixed(2)+' 点算起，指数'+(last>open?'走高了 ':'回落了 ')+Math.abs(last-open).toFixed(2)+' 点')+'。'
}
// Read only links and visible titles from the public music hall. Never pass through a remote URL.
function playlist(html,kind){
 const run=kind==='run',strong=run?/夜跑|跑步|慢跑|跑者|晨跑/:/自驾|开车|车载|开往远方|公路旅行/
 const broad=run?/健身|运动|训练|燃脂/:/兜风|公路|驾驶|驾车/
 let best=null
 for(const m of html.matchAll(/<a\b[^>]*?\shref="\/n\/ryqq(?:_v2)?\/playlist\/([1-9]\d{4,14})"[^>]*>([^<>]{2,100})<\/a>/gi)){
   const title=m[2].replace(/&amp;/g,'&').trim()
   if(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]|https?:|登录|充值|会员|加群|微信|扣扣|二维码|[0-9]{7}/iu.test(title))continue
   const score=(strong.test(title)?10:broad.test(title)?5:0)+(run&&/夜跑/.test(title)?10:0)
   if(score>(best?.score||0))best={title,score,url:music+'n/ryqq_v2/playlist/'+m[1],keyword:title.match(strong)?.[0]||title.match(broad)[0]}
 }
 return best
}
async function readPublic(fetch,url,stop){
 const signal=AbortSignal.any([stop,AbortSignal.timeout(6500)])
 const response=await fetch(url,{signal,redirect:'error',credentials:'omit',useSessionCookies:false,cache:'no-store',referrerPolicy:'no-referrer'})
 if(!response.ok||!response.body)throw Error('站点未返回内容')
 const max=url===music?1200000:32768
 const chunks=[]
 let size=0
 for await(const chunk of response.body){
   signal.throwIfAborted()
   size+=chunk.byteLength
   if(size>max)throw Error('网页过大')
   chunks.push(Buffer.from(chunk))
 }
 return Buffer.concat(chunks).toString('utf8')
}
async function experience(q,{fetch,open,play,signal}){
 const kind=match(q.task)
 if(!kind||q.mode!=='act'||q.continuing||q.offline||q.frameId!=null)throw Error('请在新对话中使用「帮我做」发送这条示例。')
 signal.throwIfAborted()
 if(kind==='game'){
   const existing=await play(signal)
   return {action:'starter',kind,reason:existing?'已回到五子棋窗口，原来的棋局还在。':'五子棋已开局。两位规则 AI 会自动落子，点「接手下一手」就能上场。按空格暂停或继续。'}
 }
 const isMarket=kind==='market'
 let result=null
 try{
   const text=await readPublic(fetch,isMarket?quote:music,signal)
   result=isMarket?summarize(JSON.parse(text)):playlist(text,kind)
 }catch{/* The public page remains usable when the metadata endpoint is unavailable. */}
 signal.throwIfAborted()
 let opened=true
 try{await open(isMarket?page:result?.url||music+'n/ryqq_v2/category')}catch{opened=false}
 signal.throwIfAborted()
 const site=isMarket?'东方财富':'QQ 音乐'
 const status=opened?'已请求浏览器打开'+site+'。':'浏览器未能打开'+site+'。'
 const reason=!result?status+(isMarket?'没有读到可核实的上证指数数据，请以页面标注的时间和数值为准。':'公开推荐里暂时没找到合适的歌单，可以在分类歌单里试试「'+(kind==='run'?'跑步':'自驾')+'」。'):
    isMarket?result+(opened?'':'\n'+status):
    '我选了《'+result.title+'》。\n\n歌单标题里有「'+result.keyword+'」，符合'+(kind==='run'?'夜跑':'开车出游')+'的场景。'+(opened?'已请求浏览器打开歌单，播放由你决定。':status)
 return {action:'starter',kind,matched:!!result,opened,reason}
}
module.exports={experience,summarize,playlist}
