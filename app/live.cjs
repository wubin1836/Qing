'use strict'
const {intent,localPlan,clean}=require('./local.cjs')
const {blockedWindow,risk}=require('./core.cjs')
function sequenceFor(text){
 if(typeof text!=='string'||text.length>300||risk.test(text))return null
 const parts=text.trim().replace(/^(?:请|麻烦)?(?:你)?(?:帮我|给我)?(?:按顺序|依次)?(?:先)?/,'')
  .split(/\s*(?:[，,、；;]\s*(?:然后|接着|之后|最后|再)?|然后|接着|之后|最后|再(?=点击|点|单击|向|往|找到))\s*/).filter(Boolean)
 if(parts.length<2||parts.length>6)return null
 const parsed=parts.map(t=>intent(t,'act'))
 if(parsed.some(a=>!a||a.type||!(a.click||a.scroll)))return null
 return parsed
}
const navigation=/^(?:筛选|排序|数据|预览|详情|目录|视图|开始选项卡|插入选项卡|图表|格式选项卡|更多选项|展开|收起|首页|上一页|下一页|目录页|Filter|Sort|View|Preview|Details)$/i
function harmless(p,rows,requested){
 if(!p||p.action==='manual')return false
 if(p.action==='scroll')return ['up','down'].includes(p.direction)
 if(!requested||p.action!=='click'||!p.local)return false
 // Exact, user-named, unique navigation labels. Never let a model authorize a click.
 if(!navigation.test(p.label))return false
 const matches=rows.filter(row=>clean(row.text)===clean(p.label))
 return matches.length===1&&Math.abs(matches[0].x-p.x)<.02&&Math.abs(matches[0].y-p.y)<.02
}
function namedChoices(cmd,rows,screen){
 if(!cmd?.click||cmd.type||!navigation.test(cmd.text))return null
 const found=rows.filter(r=>clean(r.text)===cmd.text)
 if(found.length<2||found.length>5)return null
 const plans=[]
 for(const row of found){
  if(!Number.isFinite(row.x)||!Number.isFinite(row.y)||row.x<=0||row.x>=1||row.y<=0||row.y>=1)return null
  const p=localPlan(cmd,[row],screen,'act')
  if(!harmless(p,[row],true)||plans.some(m=>Math.abs(m.x-p.x)<.065&&Math.abs(m.y-p.y)<.1))return null
  plans.push(p)
 }
 // Keep indices independent of the order returned by OCR.
 const horizontal=Math.max(...plans.map(p=>p.y))-Math.min(...plans.map(p=>p.y))<.06
 return plans.sort((a,b)=>horizontal?a.x-b.x:a.y-b.y||a.x-b.x)
}
function validFrame(a,b){
 return a&&b&&a.id===b.id&&a.pid===b.pid&&a.app===b.app&&a.w===b.w&&a.h===b.h&&a.name===b.name&&!blockedWindow.test(b.app+' '+b.name)
}
async function settled({sample,signal,prior,before,prime,sameImage=(a,b)=>a===b,delay=ms=>new Promise(r=>setTimeout(r,ms)),notify=()=>{}}){
 let prev,latest
 for(const ms of prime?[55,130,190,340,450]:[95,150,230,340,450]){
   if(signal.aborted)throw Error('已停止')
   await delay(ms)
   if(signal.aborted)throw Error('已停止')
   try{latest=await sample()}catch(e){
     if(signal.aborted||/权限|切换|改变|停止|取消|过期/.test(e.message))throw e
     notify('等候窗口恢复');continue
   }
   if(!validFrame(prior,latest))throw Error('窗口身份变化，已停止。')
   if(prime&&!sameImage(latest.base64,before)){prime(latest);prime=null}
   if(prev&&sameImage(prev.base64,latest.base64)&&(!sameImage(latest.base64,before)||ms>=340))return latest
   prev=latest
 }
 if(!latest)throw Error('未能读取窗口。')
 return {...latest,unstable:true}
}
// Keep document text, not browser tabs, paths, address bars or contact details.
function excerpt(rows,target){
 const browser=/chrome|msedge|safari|firefox|edge|浏览器/i.test(target.app)
 const bad=/[\\/]|(?:地址栏|收藏夹|书签|标签页|新建标签|密码|验证码|api.?key|密钥|token|file:|localhost|sk-|[a-z]:\\|\.html\b|desktop|users|\.com\b|\.cn\b|https?:)/i
 return rows.filter(v=>Number.isFinite(v.y)&&v.y>(browser?.18:.07)&&v.y<.96&&v.x>.02&&v.x<.98)
  .sort((a,b)=>Math.abs(a.y-b.y)<.009?a.x-b.x:a.y-b.y)
  .map(v=>String(v.text||'').trim())
  .filter(v=>!bad.test(v)&&/[\p{L}]{2}/u.test(v)&&v.length<=240)
  .map(t=>t.replace(/[\w.+-]+@[\w.-]+\.[\w-]+/g,'[邮箱]').replace(/\d(?:[ -]?\d){6,}/g,'[号码]'))
  .slice(0,60).join('\n').slice(0,3000)
}
module.exports={excerpt,sequenceFor,harmless,namedChoices,settled,validFrame}
