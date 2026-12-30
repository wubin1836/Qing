'use strict'
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto')
const rows=require('./software.json'),fixed=require('./bundled.json'),lock=require('./tool-lock.json')
const {executable,command,mcp,randomUUID}=require('./bridge-tools.cjs')
const {daily}=require('./directory-sync.cjs')
const directoryId=crypto.createHash('sha256').update(JSON.stringify(lock)).digest('hex').slice(0,16)
const presets=Object.keys(lock.packages[''].dependencies)
const fields={notion:['NOTION_TOKEN'],feishu:['APP_ID','APP_SECRET'],supabase:['SUPABASE_ACCESS_TOKEN'],sentry:['SENTRY_ACCESS_TOKEN'],context7:['CONTEXT7_API_KEY']}
function checkLock(){
 for(const [key,val] of Object.entries(lock.packages)){
  if(!key)continue
  if(!key.startsWith('node_modules/')||key.split('/').includes('..')||!val.resolved?.startsWith('https://registry.npmjs.org/')||!/^sha512-[A-Za-z0-9+/=]+$/.test(val.integrity))throw Error('预装清单缺少校验值。')
 }
 for(const [pkg,bin,v,digest] of Object.values(fixed)){
  const item=lock.packages['node_modules/'+pkg]
  if(item.version!==v||item.integrity!==digest||bin.includes('..'))throw Error('工具版本校验失败。')
 }
}
function direct(pkg,root){
 const [name,entry]=fixed[pkg]
 return path.join(root,'node_modules',name,entry)
}
function checkPack(folder){
 return Object.entries(fixed).every(([key,[name,,version]])=>{
  try{return JSON.parse(fs.readFileSync(path.join(folder,'node_modules',name,'package.json'))).version===version&&fs.statSync(direct(key,folder)).isFile()}catch{return false}
 })
}
function packageFile(id){
 if(typeof id!=='string'||!/^(@[a-z0-9][a-z0-9._-]{0,68}\/)?[a-z0-9][a-z0-9._-]{0,75}@\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(id)||id.includes('..'))throw Error('请输入 npm 包名和确切版本，例如 prettier@3.10.3。')
 return id.slice(0,id.lastIndexOf('@'))
}
function createDirectory({root,engine,notify=()=>{},open,chooseFile,disabled=false,cache,vault,resolve,account=()=>null,mac=process.platform==='darwin'}){
 checkLock()
 fs.mkdirSync(root,{recursive:true,mode:0o700})
 const home=path.join(root,'data'),base=path.join(root,directoryId)
 fs.mkdirSync(home,{recursive:true,mode:0o700})
 const douyin=require('./native-tools.cjs').nativeTools(root,resolve)
 const updater=daily(path.join(root,'catalog.json'),notify,disabled,resolve)
 let installing,installMessage='',custom=[],lastDiscovery=new Map(),active
 const secretsFile=()=>path.join(root,'credentials-'+crypto.createHash('sha256').update(String(account()||'guest')).digest('hex').slice(0,18)+'.json')
 const auth=()=>{try{return JSON.parse(fs.readFileSync(secretsFile()))}catch{return {}}}
 async function connect({id,values}){
  const keys=fields[id]
  if(!vault||!Array.isArray(keys)||!values||typeof values!=='object')throw Error('无效的账户参数。')
  const file=secretsFile(),current=auth()
  if(!Object.keys(values).length)delete current[id]
  else{
    const data={}
    for(const k of keys){
      if(typeof values[k]!=='string'||!values[k].trim()||values[k].length>4000||/[\r\n\0]/.test(values[k]))throw Error('请填完整授权信息。')
      data[k]=values[k].trim()
    }
    current[id]=await vault.seal(JSON.stringify(data))
  }
  if(file!==secretsFile())throw Error('账户已切换，请重试。')
  fs.writeFileSync(file+'.tmp',JSON.stringify(current),{mode:0o600});fs.renameSync(file+'.tmp',file)
  lastDiscovery.delete(id)
 }
 const customPath=path.join(root,'personal.json')
 try{custom=JSON.parse(fs.readFileSync(customPath)).filter(r=>r.user&&/^user-[a-f0-9-]+$/.test(r.id))}catch{}
 const save=()=>{fs.writeFileSync(customPath+'.tmp',JSON.stringify(custom),{mode:0o600});fs.renameSync(customPath+'.tmp',customPath)}
 const row=id=>{const r=rows.find(r=>r.id===id)||custom.find(r=>r.id===id);if(!r)throw Error('软件未收录');return r}
 const candidates=[path.join(engine,'installer/bin/npm-cli.js'),path.join(__dirname,'../build/installer/bin/npm-cli.js')]
 async function install(folder,task,signal){
  const npm=candidates.find(f=>fs.existsSync(f))
  if(!npm)throw Error('安装组件不可用。')
  const args=[task,'--ignore-scripts','--no-audit','--no-fund','--no-bin-links','--registry=https://registry.npmjs.org','--fetch-retries=2','--fetch-timeout=55000','--fetch-retry-mintimeout=1250','--maxsockets=10','--prefer-offline']
  if(cache)args.push('--cache='+cache,'--offline')
  let env
  if(resolve&&!cache){
   const proxy=(await resolve())['registry.npmjs.org']
   if(proxy)env={HTTPS_PROXY:proxy}
  }
  await command({home:folder,file:npm,install:true,env},args,{signal,ms:900000})
  fs.rmSync(path.join(folder,'cache'),{recursive:true,force:true})
 }
 function prepare(){
  if(installing)return installing
  if(checkPack(base))return Promise.resolve(true)
  installing=(async()=>{
   const folder=fs.mkdtempSync(path.join(root,'.setup-'))
   installMessage='正在安装 '+presets.length+' 个预设包';notify()
   try{
    fs.writeFileSync(path.join(folder,'package.json'),JSON.stringify({...lock.packages[''],private:true}))
    fs.writeFileSync(path.join(folder,'package-lock.json'),JSON.stringify(lock))
    await install(folder,'ci')
    if(!checkPack(folder))throw Error('预设包不完整。')
    if(fs.existsSync(base))fs.renameSync(base,base+'-old-'+Date.now())
    fs.renameSync(folder,base);installMessage='';return true
   }catch(e){fs.rmSync(folder,{force:true,recursive:true});installMessage='预装未完成，可重试';throw e}
  })().finally(()=>{installing=null;notify()})
  return installing
 }
 function toolSpec(r,kind='mcp'){
  if(r.user){
   if(!fs.existsSync(r.file))return
   return {file:r.file,args:r.args||[],home}
  }
  let adapter=r.adapter
  if(kind==='cli'&&Object.hasOwn(fixed,r.cli||''))adapter=r.cli
  if(adapter&&Object.hasOwn(fixed,adapter)&&(kind==='mcp'?r.mcp:r.cli)){
   const file=direct(adapter,base)
   if(fs.existsSync(file)){
    const args=adapter==='playwright-mcp'?['--isolated','--headless']:adapter==='chrome-devtools-mcp'?['--isolated','--headless','--no-usage-statistics','--no-performance-crux']:adapter==='lark-mcp'?['mcp']:adapter==='mcp-server-supabase'?['--read-only']:[]
    return {file,args,home}
   }
  }
  if(kind==='cli'&&r.cli){
   const file=(r.id==='douyin'&&douyin.ready())||executable(r.cli)||(r.id==='blender'&&fs.existsSync('/Applications/Blender.app/Contents/MacOS/Blender')?'/Applications/Blender.app/Contents/MacOS/Blender':null)
   if(file)return {file,home}
  }
 }
 function installedGUI(r){
  if(!mac||!r.bundle||path.basename(r.bundle)!==r.bundle||!r.bundle.endsWith('.app'))return
  return ['/Applications',path.join(os.homedir(),'Applications')].map(x=>path.join(x,r.bundle)).find(f=>{
   try{return fs.lstatSync(f).isDirectory()&&fs.existsSync(path.join(f,'Contents/Info.plist'))}catch{return false}
  })
 }
 function index(){
  const data=updater.value(),credentials=auth()
  const list=[...custom,...rows].map(r=>{
   const pkg=fixed[r.adapter]?.[0],v=data.versions?.[pkg||r.id],current=r.adapter?fixed[r.adapter][2]:r.version
   const {file,args,...info}=r
   const known=data.checks?.community&&r.candidate&&r.id!=='blender'
   const suggestion=data.candidates?.[r.id]
   if(known){info.candidate=!!suggestion;info.mcp=suggestion}

   return {...info,authFields:fields[r.id],bound:!!credentials[r.id],...(!r.mcp&&suggestion?{candidate:true,mcp:suggestion}:{}),installedCLI:!!r.cli&&!!toolSpec(r,'cli'),installedMCP:!!r.mcp&&!!toolSpec(r),installedApp:!!installedGUI(r),pkg,current,latest:v,changed:!!(v&&current&&v!==current),discovered:lastDiscovery.get(r.id)?.length||0}
  })
  return {list,ready:checkPack(base),checking:updater.busy(),installed:presets.length,installing:!!installing,installMessage,checked:data.checked,complete:data.complete,errors:data.errors||[],mac,brew:mac&&!!executable('brew')}
 }
 async function add(arg){
  if(!['cli','mcp'].includes(arg.kind))throw Error('请选择工具类型。')
  if(!Array.isArray(arg.args)||arg.args.length>24||arg.args.some(v=>typeof v!=='string'||v.length>512||/[\0\r\n]|password|secret|token|api[-_]?key|bearer |sk-[\w-]{10}/i.test(v)))throw Error('启动参数无效，请勿在此保存密码或令牌。')
  const id='user-'+randomUUID()
  let file,version,label,source
  if(arg.package){
   const pkg=packageFile(arg.package)
   const folder=path.join(root,id)
   fs.mkdirSync(folder,{mode:0o700})
   try{
    version=arg.package.slice(pkg.length+1)
    fs.writeFileSync(path.join(folder,'package.json'),JSON.stringify({name:'qing-personal',version:'1.0.0',private:true,dependencies:{[pkg]:version}}))
    await install(folder,'install')
    const dir=path.join(folder,'node_modules',pkg),d=JSON.parse(fs.readFileSync(path.join(dir,'package.json')))
    const js=typeof d.bin==='string'?d.bin:Object.values(d.bin||{})[0]
    if(d.name!==pkg||d.version!==version||!js||!/\.[cm]?js$/i.test(js)||!fs.realpathSync(path.resolve(dir,js)).startsWith(fs.realpathSync(dir)+path.sep))throw Error('该包没有可直接运行的 JavaScript 命令。')
    file=path.resolve(dir,js);label=pkg;source='https://www.npmjs.com/package/'+pkg
   }catch(e){fs.rmSync(folder,{recursive:true,force:true});throw e}
  }else{
   file=await chooseFile('选择本地工具的可执行文件')
   if(!file)return false
   if(!/\.[cm]?js$/i.test(file))fs.accessSync(file,fs.constants.X_OK)
   label=path.basename(file)
  }

  custom.unshift({id,file,user:true,args:arg.args,name:label,group:'我的工具',version,source,[arg.kind]:label})
  save();return true
 }
 async function run(id,kind,payload,signal){
  const r=row(id),spec=toolSpec(r,kind==='discover'||kind==='invoke'?'mcp':'cli')
  if(kind==='brew'){
   const brew=mac&&executable('brew')
   if(!r.formula||!brew)throw Error('需要 Homebrew 和可安装的命令行配方。')
   return command({home:os.homedir(),file:brew},['install','--formula',r.formula],{signal,ms:1200000})
  }
  if(!spec)throw Error('未安装对应工具，试试选择窗口。')
  if((kind==='discover'||kind==='invoke')&&fields[id]){
   const file=secretsFile(),cipher=auth()[id]
   if(cipher){
    const plain=JSON.parse(await vault.reveal(cipher))
    if(file!==secretsFile())throw Error('账号已切换。')
    spec.env=Object.fromEntries(fields[id].map(k=>[k,plain[k]]))
   }else if(['feishu','supabase','sentry'].includes(id))throw Error('连接器已装好，请在工具详情中绑定该软件的凭据。')
  }
  if(kind==='discover'){
   lastDiscovery.delete(id)
   const list=await mcp(spec,{signal})
   lastDiscovery.set(id,list);return list
  }
  if(kind==='invoke'){
   const tool=lastDiscovery.get(id)?.find(t=>t.name===payload.name)
   if(!tool)throw Error('请先读取工具列表。')
   lastDiscovery.delete(id)
   return mcp(spec,{signal,ms:90000,call:{...payload,snapshot:JSON.stringify(tool)}})
  }
  if(kind==='format'&&r.id==='prettier'){
   const text=JSON.stringify(JSON.parse(String(payload).slice(0,60000)))
   return command(spec,['--parser','json','--no-config','--no-editorconfig'],{signal,text})
  }
  if(kind==='probe'&&id==='ffmpeg'){
   const file=await chooseFile('选择视频，读取时长、分辨率与编码')
   if(!file)return
   const probe=executable('ffprobe')
   if(!probe)throw Error('请先安装 ffprobe。')
   const result=await command({file:probe,home},['-v','error','-protocol_whitelist','file','-show_entries','stream=codec_type,codec_name,width,height,nb_frames:format=duration','-of','json',file],{signal})
   const v=JSON.parse(result),video=v.streams.find(x=>x.codec_type==='video')
   return path.basename(file)+' · '+Number(v.format.duration).toFixed(2)+' 秒'+(video?' · '+video.width+' × '+video.height+' · '+video.codec_name:'')+' · '+(v.streams.some(x=>x.codec_type==='audio')?'含音轨':'无音轨')
  }
  if(kind==='custom'&&r.cli){
   if(!Array.isArray(payload)||payload.length>36||payload.some(v=>typeof v!=='string'||v.length>2000||/[\r\n\0]/.test(v)))throw Error('请用 JSON 字符串数组提供参数。')
   return command(spec,payload,{signal,ms:60000})
  }
  if(!['version','help'].includes(kind))throw Error('没有可用的操作。')
  return command(spec,[kind==='help'?'--help':id==='ffmpeg'?'-version':'--version'],{signal})
 }
 return {
  index,prepare,base,connect,vendor:()=>douyin.install(),update:()=>updater.run().then(()=>index()),add,
  async run(id,kind,payload){
   if(active)throw Error('已有工具运行中。')
   const token=active=new AbortController()
   try{return await run(id,kind,payload,token.signal)}finally{if(active===token)active=null}
  },
  stop(){active?.abort()},
  clear(){active?.abort();lastDiscovery.clear()},
  remove(id){
   const r=row(id);if(!r.user)throw Error('不能移除内置清单。')
   custom=custom.filter(v=>v.id!==id);lastDiscovery.delete(id);save()
   if(r.file.startsWith(path.join(root,id)+path.sep))fs.rmSync(path.join(root,id),{recursive:true,force:true})
  },
  async link(id,key){
   const r=row(id)
   if(key==='application'){
    const file=installedGUI(r);if(!file||require('./core.cjs').blockedWindow.test(r.name+' '+r.bundle))throw Error('未找到已安装的软件。')
    return open(file,false)
   }
   const url=key==='mcp'?(r.candidate&&r.id!=='blender'?updater.value().candidates?.[id]:null)||r.mcp||updater.value().candidates?.[id]:key==='cli'?r.cliSource:r.source
   if(!/^https:\/\/(?:www\.npmjs\.com|github\.com|formulae\.brew\.sh|docs\.stripe\.com|www\.capcut\.cn|developer\.open-douyin\.com|developer\.adobe\.com|ffmpeg\.org|lf3-cdn-tos\.draftstatic\.com|developers\.figma\.com|docs\.blender\.org)\//.test(url||''))throw Error('未收录可打开的来源。')
   return open(url,true)
  }
 }
}
module.exports={createDirectory,checkPack,checkLock,directoryId,packageFile}
