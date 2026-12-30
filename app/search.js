'use strict'
// The renderer uses this only to route the prompt. The main process parses it again.
function browserRequest(input){
 if(typeof input!=='string'||input.length>220||/[\u0000-\u001f\u007f]/.test(input))return null
 const text=input.normalize('NFKC').trim().replace(/[。!]+$/,'')
 const lead=/^(?:麻烦|请)?你?(?:帮我|给我)?\s*/
 const prefix=/^(?:打开|启动|切换到|切到|用|使用)\s*(Google\s*Chrome|Chrome|谷歌浏览器|Safari|苹果浏览器|Microsoft\s*Edge|Edge|Firefox|火狐浏览器)\s*[,、。]?\s*(?:然后|接着|再|并且|并)?\s*/i
 const plain=text.replace(lead,'')
 const match=plain.match(prefix)
 const browser=match?(/chrome|谷歌/i.test(match[1])?'chrome':/safari|苹果/i.test(match[1])?'safari':/edge/i.test(match[1])?'edge':'firefox'):null
 const rest=plain.replace(prefix,'').replace(lead,'')
 const m=rest.match(/^(?:用|使用|在|去|打开|上|进入|到)?\s*(?:B\s*站|哔哩哔哩|bilibili)\s*(?:上|里|中)?\s*[,、]?\s*(?:帮我|给我)?(?:搜索一下|搜一下|搜一搜|搜个|搜索|搜|找一下|找一找|找到|找出|找|推荐)\s*(.+)$/iu)
 if(!m)return null
 const raw=m[1].trim()
 if(!/^[\p{L}\p{N} +“”「」《》_·-]{1,72}$/u.test(raw)||/密码|验证码|令牌|密钥|身份证|电话|手机号|信用卡|银行卡|token|password|api.?key|sk-|[0-9]{7}|然后|接着|之后|再点|再打|并|不要|别搜|登录|付款|发送|转账|下载|我的|剪贴板|粘贴|屏幕上|这个|这张|当前/i.test(raw))return null
 const pick=/^(?:一个|一条|一部|个|条|部)/.test(raw)||/推荐/.test(rest)
 const key=raw.replace(/^(?:一个|一条|一部|个|条|部)?\s*(?:比较|特别|很|最|非常)?(?:好看的|精彩的|热门的|高播放的)?\s*/,'')
   .replace(/[「」“”《》]/g,'').replace(/(?:的?视频)?(?:吧|谢谢)?$/,'').trim()
 if(!key||key.length>54||!/[a-z0-9\p{Script=Han}]/iu.test(key))return null
 const query=key+(/^(?:篮球|足球|网球|乒乓球|羽毛球|排球|NBA|CBA)$/i.test(key)&&/精彩|好看/.test(raw)?'精彩集锦':'')
 return {browser,key,query,pick}
}
if(typeof module!=='undefined')module.exports={browserRequest}
