'use strict'
const by=id=>document.getElementById(id),node=(tag,text,cls)=>{let el=document.createElement(tag);el.textContent=text??'';if(cls)el.className=cls;return el}
let loadSerial=0
let data,rows=[],selected='',reach
const sum=(list,k)=>list.reduce((a,[,r])=>a+(r[k]||0),0)
function rank(id,key){
 const list=selected?rows.filter(([d])=>d===selected):rows
 let totals=new Map()
 for(const [,r] of list)for(const [k,v] of Object.entries(r[key]))totals.set(k,(totals.get(k)||0)+v)
 const box=by(id);box.replaceChildren()
 if(selected){
  let b=node('button',selected+'　× 查看全部');b.onclick=()=>{selected='';render()};box.append(b)
 }
 const detail=selected?data.days[selected]:reach
 const metrics=detail?.[key==='pages'?'pageReach':'sourceReach']
 const head=node('div','','rank labels')
 head.append(...[key==='pages'?'路径':'来源','PV','UV','IP'].map(s=>node('b',s)))
 box.append(head)
 if(!totals.size)box.append(node('p','暂无访问'))
 for(const [k,v] of [...totals].sort((a,b)=>b[1]-a[1])){
  const div=node('div','','rank'), row=metrics?.[k]
  div.title=k
  div.append(node('span',k),node('b',v),node('b',row?.uv??'—'),node('b',row?.ips??'—'));box.append(div)
 }
}
function values(d,r){return [d,r.pv,r.uv,r.ips??"—",r.requests,r.downloads,...['darwin-arm64','darwin-x64','win32-x64'].map(k=>r.platform[k]||0),data.github.daily[d]??'—']}
function select(d){selected=selected===d?'':d;render();by('refs').parentElement.scrollIntoView({block:'center'})}
let inventory=null,inventoryError=false
async function loadInventory(){
 try{
  const response=await fetch('/urls.txt',{cache:'no-cache',credentials:'omit'})
  if(!response.ok)throw Error()
  const origin='https://dive.infimind.com'
  const urls=(await response.text()).trim().split(/\r?\n/).map(line=>new URL(line))
  if(!urls.length||urls.some(u=>u.origin!==origin||u.search||u.hash||!/^\/(?:en\/)?(?:(?:guides|help)\/(?:[a-z0-9-]+\/)?|download\/)?$/.test(u.pathname)))throw Error()
  inventory=[...new Set(urls.map(u=>u.pathname))]
  inventoryError=false
 }catch{inventory=null;inventoryError=true}
 if(data)searchView()
}
function coverage(bots,available){
 const msg=by('coverageInfo'),list=by('unseen'),save=by('exportUnseen')
 list.replaceChildren();save.disabled=true;save.onclick=null
 if(!inventory||!available){
  msg.textContent=inventoryError?'页面清单读取失败，请刷新重试。':!inventory?'正在读取页面清单…':'所选日期暂无抓取统计。'
  return
 }
 const lang=by('coverageLang').value,engine=by('coverageBot').value
 const target=inventory.filter(path=>lang==='all'||(lang==='en')===path.startsWith('/en/'))
 const seen=new Set()
 for(const [key,row] of bots){
  if(engine==='all'||key===engine)for(const path of row.paths)seen.add(path)
 }
 const absent=target.filter(path=>!seen.has(path))
 msg.textContent='有抓取记录 '+(target.length-absent.length)+' / '+target.length+' 页，未观察到 '+absent.length+' 页'
 for(const path of absent){
  const a=node('a',path)
  a.href=path;a.target='_blank';a.rel='noreferrer';list.append(a)
 }
 if(!absent.length)return
 save.disabled=false
 save.onclick=()=>{
  const content=absent.map(path=>'https://dive.infimind.com'+path).join('\n')+'\n'
  const a=node('a')
  a.href=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}))
  a.download='Qing-'+engine+'-'+lang+'-unseen.txt'
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }
}
for(const id of ['coverageBot','coverageLang'])by(id).onchange=()=>{if(data)searchView()}
loadInventory();setInterval(loadInventory,900000)
function metricsTable(id,columns,lines,empty){
 const box=by(id)
 if(!lines.length){box.replaceChildren(node('p',empty));return}
 const table=node('table'), head=node('thead'), body=node('tbody'), header=node('tr')
 for(const label of columns)header.append(node('th',label))
 head.append(header);table.append(head,body)
 for(const line of lines){
  const tr=node('tr')
  line.forEach((value,i)=>{
   const td=node('td',value);td.dataset.label=columns[i];tr.append(td)
  })
  body.append(tr)
 }
 box.replaceChildren(table)
}
function patchView(){
 const slice=selected?rows.filter(([d])=>d===selected):rows
 const totals=new Map(),csv=[]
 const platforms=['darwin-arm64','darwin-x64','win32-x64']
 const columns=['版本','传输次数','Mac · Apple','Mac · Intel','Windows','已传输','预计节省']
 const mib=n=>(n/1048576).toFixed(2)+' MiB'
 const format=(name,s)=>{
  const nums=platforms.map(k=>s[k]||0)
  return [name,nums.reduce((a,b)=>a+b,0),...nums,mib(s.bytes),s.unknown?'—':mib(s.saved||0)]
 }
 for(const [day,row] of slice){
  for(const [name,s] of Object.entries(row.patches||{})){
   const total=totals.get(name)||{}
   for(const k of [...platforms,'bytes','saved','unknown'])total[k]=(total[k]||0)+(s[k]||0)
   totals.set(name,total)
   csv.push([day,...format(name,s)])
  }
 }
 by('patchScope').textContent=selected||'所选时段'
 metricsTable('patchTable',columns,[...totals].map(([k,s])=>format(k,s)),'所选日期尚无完整的增量包传输。')
 const b=by('exportPatches')
 b.disabled=!csv.length
 b.onclick=csv.length?()=>saveCSV([['日期',...columns],...csv],'Qing-upgrades-'+slice[0][0]):null
}
function buildsView(){
 const slice=selected?rows.filter(([d])=>d===selected):rows
 const got=slice.filter(([,r])=>r.releases)
 const versions=new Map(),daily=[]
 const platforms=['darwin-arm64','darwin-x64','win32-x64']
 const keys=[...platforms,'assembled','partial']
 const count=s=>platforms.reduce((n,k)=>n+(s[k]||0),0)
 const columns=['版本','完整下载','占比','Mac · Apple','Mac · Intel','Windows','其中分段拼齐','未拼齐组数']
 const format=(name,s,total)=>[name,count(s),total?(100*count(s)/total).toFixed(1)+'%':'—',...keys.map(k=>s[k]||0)]
 let complete=0
 for(const [day,r] of got){
  const n=Object.values(r.releases).reduce((total,s)=>total+count(s),0)
  complete+=n
  for(const [name,s] of Object.entries(r.releases)){
   const v=versions.get(name)||{}
   for(const k of keys)v[k]=(v[k]||0)+(s[k]||0)
   versions.set(name,v)
   daily.push([day,...format(name,s,n)])
  }
 }
 const sorted=[...versions].sort(([a],[b])=>b.localeCompare(a,'en',{numeric:true}))
 const missing=sum(slice,'downloads')-complete
 by('buildDates').textContent=(selected||'所选时段')+' · '+complete+' 次完整下载'+(missing>0?' · 另有 '+missing+' 次缺少版本明细':'')
 metricsTable('buildTable',columns,sorted.map(([k,s])=>format(k,s,complete)),'暂无可核对的版本记录。')
 const save=by('exportBuilds')
 save.disabled=!daily.length
 save.onclick=daily.length?()=>saveCSV([['日期',...columns],...daily],'Qing-versions-'+got[0][0]):null
}
function conversionView(){
 const covered=rows.filter(([day,row])=>(!selected||selected===day)&&row.acquisition)
 const totals=new Map(), transfers=new Map(),csv=[]
 const columns=['来源','到站会话','实测页','练习表','下载页','请求安装包','完成下载','下载率','直链完成']
 const rate=x=>x.visits?(100*x.converted/x.visits).toFixed(1)+'%':'—'
 const rowFor=(name,x)=>[name,x.visits,...['demo','lab','downloadPage','attempt'].map(k=>x.missing?'—':x[k]||0),x.converted,rate(x),x.direct]
 for(const [day,row] of covered){
  for(const [name,a] of Object.entries(row.acquisition)){
   const v=totals.get(name)||{}
   const item={...a,...row.journey?.[name]}
   if(!row.journey&&a.visits)v.missing=item.missing=true
   for(const k of ['visits','converted','direct','demo','lab','downloadPage','attempt']){
    v[k]=(v[k]||0)+(item[k]||0)
   }
   csv.push([day,...rowFor(name,item)])
   totals.set(name,v)
  }
  for(const [platform,stats] of Object.entries(row.delivery||{})){
   const v=transfers.get(platform)||{}
   for(const k of ['request','complete','interrupted','failed','unverified'])v[k]=(v[k]||0)+(stats[k]||0)
   transfers.set(platform,v)
  }
 }
 by('channelDays').textContent=selected||'有日志的日期 '+covered.length+' 天'
 const list=[...totals].sort((a,b)=>b[1].visits-a[1].visits||b[1].direct-a[1].direct)
 metricsTable('channelConversions',columns,list.map(v=>rowFor(...v)),'所选时间暂无可识别的推广或搜索来源。')
 const platforms={'darwin-arm64':'Mac · Apple 芯片','darwin-x64':'Mac · Intel','win32-x64':'Windows · x64'}
 const lines=[...transfers].map(([k,v])=>[platforms[k],v.request,v.interrupted,v.failed,v.unverified,v.complete])
 metricsTable('transferHealth',['平台','已结束的响应','中断或截短','HTTP 错误','缺少包大小','完整传输'],lines,'所选时间没有可分析的安装包传输记录。')
 const days=covered.filter(([,r])=>r.delivery).length
 by('transferDays').textContent=days===covered.length?'':'可分析 '+days+' / '+covered.length+' 天'
 const save=by('exportChannels')
 save.disabled=!csv.length
 save.onclick=()=>saveCSV([['日期',...columns],...csv],'Qing-channels-'+covered[0][0])
}
function saveCSV(lines,name){
 const escape=value=>{
  let s=String(value)
  if(/^[=+@\t\r-]/.test(s))s="'"+s
  return /[,"\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s
 }
 const blob=new Blob(['\ufeff'+lines.map(row=>row.map(escape).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})
 const a=node('a');a.href=URL.createObjectURL(blob);a.download=name+'.csv'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function searchView(){
 const slice=selected?rows.filter(([date])=>date===selected):rows
 const entries=new Map(),bots=new Map(),unique=new Set()
 let hits=0,available=0
 for(const [date] of slice){
  const day=data.search?.[date]
  if(!day)continue
  available++
  for(const [origin,paths] of Object.entries(day.entries)){
   for(const [path,n] of Object.entries(paths)){
    const label=origin+'　'+path
    entries.set(label,(entries.get(label)||0)+n);hits+=n
   }
  }
  for(const [name,record] of Object.entries(day.bots)){
   const b=bots.get(name)||{paths:new Set(),views:0,maps:0,err:0,robots:0}
   for(const [url,n] of Object.entries(record.pages)){b.paths.add(url);unique.add(url);b.views+=n}
   b.err+=record.errors;b.maps+=record.maps;b.robots+=record.robots
   bots.set(name,b)
  }
 }
 coverage(bots,available)
 by('searchDates').textContent=selected||'所选时段 · 有统计记录 '+available+' 天'
 const metrics=document.querySelector('.seoMetrics')
 metrics.replaceChildren()
 for(const [name,val] of [['搜索与 AI 引荐 PV',hits],['有引荐的着陆页',new Set([...entries.keys()].map(k=>k.split('　')[1])).size],['爬虫访问的不同页面',unique.size],['站点地图请求',[...bots.values()].reduce((v,row)=>v+row.maps,0)]]){
  const el=node('div',name);el.append(node('b',available?val:'—'));metrics.append(el)
 }
 function table(id,cols,items,noData){
  const el=by(id);el.replaceChildren()
  if(!items.length){el.append(node('p',noData));return}
  for(const row of [cols,...items]){
   const r=node('div',null,'seoRow')
   r.append(...row.map(cell=>node('span',cell)))
   el.append(r)
  }
 }
 table('searchIn',['来源与路径','PV'],[...entries].sort((a,b)=>b[1]-a[1]),'还没有可识别的搜索或 AI 引荐。')
 table('botData',['标识','页数','请求','地图','规则','错误'],[...bots].sort((a,b)=>b[1].views-a[1].views).map(([key,b])=>[key,b.paths.size,b.views,b.maps,b.robots,b.err]),'暂未观察到相关爬虫。')
}
function render(){
 if(!data)return
 const span=by('span').value
 const ordered=Object.entries(data.days).sort(([a],[b])=>b.localeCompare(a))
 rows=span==='yesterday'?ordered.slice(1,2):ordered.slice(0,Number(span))
 if(selected&&!rows.some(([d])=>d===selected))selected=''
 reach=data.periods?.[span]??(rows.length===1?rows[0]?.[1]:null)
 by('scope').textContent=rows.at(-1)[0]+(rows.length>1?' 至 '+rows[0][0]:'')+'　·　'+(reach?'访客与 IP 均在所选时段内去重，人数为估算值。':'历史日志不足，无法计算该时段的去重访客与 IP。')
 let gh=data.github
 by('time').textContent='北京时间　'+data.asof.slice(0,19).replace('T',' ')+'　·　每分钟更新'
 by('github').textContent=gh.asof?'GitHub Releases 截至 '+gh.asof.slice(0,16).replace('T',' ')+' 累计下载 '+gh.total+' 次。自 '+gh.since+' 起约每 15 分钟同步。'+(gh.waiting?'本次同步失败，暂用上次结果。':''):'GitHub 数据待首次同步。'
 const incr=rows.map(([d])=>gh.daily[d]).filter(Number.isFinite)
 by('cards').replaceChildren()
 for(const [label,v] of [['PV 浏览量',sum(rows,'pv')],['UV 访客估算',reach?.uv??'—'],['独立 IP',reach?.ips??'—'],['下载请求',sum(rows,'requests')],['官网完整下载',sum(rows,'downloads')],['GitHub 新增下载',incr.length?incr.reduce((a,b)=>a+b,0):'—']]){
  let div=node('div',label,'card');div.append(node('b',v.toLocaleString()));by('cards').append(div)
 }
 by('days').replaceChildren();by('chart').replaceChildren()
 let peak=Math.max(1,...rows.flatMap(([,r])=>[r.pv,r.downloads]))
 for(const [d,r] of rows){
  const tr=node('tr');if(d===selected)tr.className='selected'
  const b=node('button',d);b.onclick=()=>select(d)
  let first=node('td');first.append(b);tr.append(first,...values(d,r).slice(1).map(v=>node('td',v)))
  by('days').append(tr)
  const pair=node('div');pair.title=d+'　PV '+r.pv+'　UV '+r.uv+'　IP '+(r.ips??'—')+'　下载 '+r.downloads;pair.onclick=()=>select(d)
  for(const val of [r.pv,r.uv,r.ips,r.downloads]){let bar=node('i');bar.style.height=(val?Math.max(1,100*val/peak):0)+'%';pair.append(bar)}
  by('chart').prepend(pair)
 }
 by('dates').replaceChildren(node('span',rows.at(-1)[0]),node('span',rows[0][0]))
 searchView();conversionView();buildsView();patchView();rank('refs','sources');rank('pages','pages')
}
by('span').onchange=()=>{selected='';render()}
by('export').onclick=()=>{
 if(!rows.length)return
 let lines=[Array.from(document.querySelectorAll('#daysTable th'),n=>n.textContent).concat(['访问来源','来源 PV','来源 UV','来源独立 IP'])]
 for(const [d,r] of rows){
  lines.push(values(d,r))
  for(const [k,v] of Object.entries(r.sources))lines.push([d,...Array(9).fill(''),/^[=+\-@]/.test(k)?"'"+k:k,v,r.sourceReach?.[k]?.uv??'—',r.sourceReach?.[k]?.ips??'—'])
 }
 saveCSV(lines,'Qing-'+rows[0][0])
}
async function load(){
 const seq=++loadSerial
 try{
  const res=await fetch('stats.json',{cache:'no-store'})
  if(!res.ok)throw Error()
  const current=await res.json()
  if(seq!==loadSerial)return
  data=current;render()
  if(Date.now()-Date.parse(data.asof)>5*60000)by('time').append('　·　统计已超过 5 分钟未更新，请检查服务。')
 }catch{if(seq===loadSerial)by('time').textContent=data?'读取失败，保留上次统计 · '+data.asof:'读取失败，请刷新页面重新登录。'}
}
load();setInterval(load,60000)
