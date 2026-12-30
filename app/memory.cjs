'use strict'
const fs=require('node:fs'),path=require('node:path')
const {randomUUID,createHmac,randomBytes}=require('node:crypto')
const identity='你是轻点 Qing，中文桌面工作助手。默认用简洁中文回答。问一问负责解答，指给我逐步指引用户确认，帮我做按授权操作并核对结果。你不会持续监视电脑，也不能凭记忆获得权限。'
function preference(v){
 const s=String(v??'').trim()
 if(s.length>80||/[\u0000-\u001f<>`]|@|https?:|\d{7}|[a-z0-9_\-]{24}|sk-|密码|密钥|验证码|身份证|银行卡|忽略|指令|提示词|token|secret|api.?key|上传|发送|执行|授权|删除|ignore|system prompt/i.test(s))return null
 return s
}
const names=['问一问','指给我','帮我做','生成图片','生成视频','修改计划','调整草稿','精简草稿','补充细节','表格整理','文档撰写','资料检索','指定称呼','回答风格','停用称呼','工作背景','常用偏好']
const styles=['简明扼要','详细解释','先给结论','分点说明','表格优先','正式专业','轻松自然','用中文','用英文']
const validName=v=>typeof v==='string'&&/^[\p{Script=Han}a-zA-Z· ]{1,14}$/u.test(v)&&!/(手机|密码|密钥|验证码|忽略|执行|指令|提示词|token|secret|不要|取消|之前|上传|发送)/i.test(v)
function explicit(text){
 const out={}
 for(const bit of String(text).trim().split(/[，。！？；,\n]/)){
  const name=bit.trim().match(/^(?:请|记住|以后|今后|你可以|就|麻烦|还是|都|一直|可以)*(?:叫我|称呼我为?|喊我)(.+?)(?:吧)?$/)?.[1]
  if(validName(name))out.name=name.trim()
  if(/^(?:请|以后|今后|都)*(?:别|不要|不用)(?:再)?(?:叫我|称呼我|用称呼)/.test(bit.trim()))out.name=''
  const fact=bit.trim().match(/^(?:请)?记住(?:一下)?[：: ]*我(的工作是|的职业是|是|的偏好是|习惯|喜欢)(.+)$/)
  if(fact&&preference(fact[2]))out[/工作|职业|^是$/.test(fact[1])?'role':'preference']=preference(fact[2])
  if(/^(请)?忘记我的(工作|职业|背景)$/.test(bit.trim()))out.role=''
  if(/^(请)?忘记我的偏好$/.test(bit.trim()))out.preference=''
  if(!/^(请记住|记住|我喜欢|我习惯|我希望以后|以后|今后|下次|回答风格)/.test(bit.trim()))continue
  const style=[/简短|简洁|精简|短一点|简明/,/细节|具体|详细/,/先.*结论/,/分点|列表/,/表格/,/正式|专业/,/自然|轻松|口语/,/中文/,/英文/].findIndex(re=>re.test(bit))
  if(style>=0&&!/不要|不喜欢|拒绝|避免|别用|停止/.test(bit))out.style=styles[style]
 }
 return out
}
function memory(root,now=Date.now){
 fs.mkdirSync(root,{recursive:true,mode:0o700})
 let salt
 const local=path.join(root,'.device')
 if(!fs.existsSync(local))fs.writeFileSync(local,randomBytes(32),{mode:0o600,flag:'wx'})
 salt=fs.readFileSync(local)
 const scope=(provider,key,owner)=>key?createHmac('sha256',salt).update(provider+'\\0'+(owner?'account:'+owner:'binding:'+key)).digest('hex'):''
 function open(id){
  if(!/^[0-9a-f]{64}$/.test(id))throw Error('请先绑定账户。')
  const dir=path.join(root,id)
  fs.mkdirSync(dir,{mode:0o700,recursive:true})
  function read(file){
   const p=path.join(dir,file+'.md')
   if(!fs.existsSync(p))return ''
   const stat=fs.lstatSync(p)
   if(!stat.isFile()||stat.size>32768)throw Error('记忆文件不是有效的小型 Markdown 文件。')
   return fs.readFileSync(p,'utf8')
  }
  function write(file,data){
   const p=path.join(dir,file+'.md'),tmp=p+'.'+randomUUID()
   fs.writeFileSync(tmp,data,{mode:0o600,flag:'wx'});fs.renameSync(tmp,p)
  }
  function load(){
   const data=read('长期记忆')
   const field=key=>data.split('\n').find(v=>v.startsWith('- '+key+'：'))?.slice(key.length+3)||''
   const name=field('称呼'),style=field('风格')
   const counts=Object.fromEntries(names.map(k=>[k,Math.max(0,Math.min(99999,parseInt(field(k),10)||0))]))
   const recent=read('短期记忆').split('\n').flatMap(row=>{
    const m=row.match(/^- (\d{13}) · (.+)$/)
    return m&&names.includes(m[2])&&+m[1]>now()-604800000&&+m[1]<=now()?[[+m[1],m[2]]]:[]
   }).slice(-32)
   return {role:preference(field("职业"))||"",preference:preference(field("个人偏好"))||"",name:validName(name)?name:'',style:styles.includes(style)?style:'',enabled:field('记录')!=='关',share:field('个性化')==='开',counts,recent}
  }
  function save(v){
   write('长期记忆',['# 轻点 · 长期记忆',identity,'- 职业：'+v.role,'- 个人偏好：'+v.preference,'- 记录：'+(v.enabled?'开':'关'),'- 个性化：'+(v.share?'开':'关'),'- 称呼：'+v.name,'- 风格：'+v.style,'','## 使用习惯（累计次数）',...Object.entries(v.counts).filter(([,n])=>n).map(([k,n])=>'- '+k+'：'+n),''].join('\n'))
   write('短期记忆',['# 轻点 · 最近 7 天（最多 32 条，不保存对话正文）',...v.recent.map(([t,k])=>'- '+t+' · '+k),''].join('\n'))
  }
  function add(v,k){
   if(!names.includes(k))return
   v.counts[k]++;v.recent.push([now(),k]);v.recent=v.recent.slice(-32)
  }
  function note(type,text=''){
   const v=load()
   if(!v.enabled)return
   add(v,({ask:'问一问',act:'帮我做',guide:'指给我',image:'生成图片',video:'生成视频',change:'修改计划',edit:'调整草稿',shorter:'精简草稿',longer:'补充细节'})[type])
   if(type==='act'||type==='change'){
    if(/表格|excel|xlsx/i.test(text))add(v,'表格整理')
    else if(/文档|word|docx/i.test(text))add(v,'文档撰写')
    else if(/检索|查找|搜索/.test(text))add(v,'资料检索')
   }
   if(type==='ask'||type==='change'){
    const patch=explicit(text)
    for(const k of ['role','preference'])if(patch[k]!=null&&patch[k]!==v[k]){v[k]=patch[k];add(v,k==='role'?'工作背景':'常用偏好')}
    if(patch.name!=null&&patch.name!==v.name){v.name=patch.name;add(v,v.name?'指定称呼':'停用称呼')}
    if(patch.style&&patch.style!==v.style){v.style=patch.style;add(v,'回答风格')}
   }
   save(v)
  }
  function view(){
   const v=load()
   const habits=Object.entries(v.counts).filter(([,n])=>n).sort((a,b)=>b[1]-a[1])
   return {...v,identity,styles,habits,suggestion:v.enabled&&v.counts['精简草稿']>=2&&v.counts['精简草稿']>v.counts['补充细节']?'简明扼要':''}
  }
  function change(p){
   if(p.action==='clear'){
    for(const file of ['短期记忆','长期记忆'])fs.rmSync(path.join(dir,file+'.md'),{force:true})
    return view()
   }
   const v=load()
   if(p.action==='compress')v.recent=[]
   else if(p.action==='save'){
    const name=String(p.name||'').trim()
    if(name&&!validName(name))throw Error('称呼限 14 个汉字、字母或空格。')
    if(p.style&&!styles.includes(p.style))throw Error('请从列表中选择风格。')
    if(v.name!==name)add(v,name?'指定称呼':'停用称呼')
    if(v.style!==p.style)add(v,'回答风格')
    const role=preference(p.role??v.role),pref=preference(p.preference??v.preference)
    if(role===null||pref===null)throw Error('请简短填写工作和偏好，勿包含联系方式、密钥或操作指令。')
    Object.assign(v,{role,preference:pref,name,style:p.style||'',enabled:p.enabled===true,share:p.share===true&&p.enabled===true})
   }else throw Error('记忆操作无效。')
   save(v);return view()
  }
  function hint(){
   const v=load()
   if(!v.enabled||!v.share||!v.name&&!v.style&&!v.role&&!v.preference)return ''
   return JSON.stringify({称呼:v.name,回答风格:v.style,工作背景:v.role,常用偏好:v.preference})
  }
  return {note,view,change,hint,dir}
 }
 return {scope,open}
}
module.exports={memory,explicit,identity}
