'use strict'
const by=id=>document.getElementById(id),node=(tag,text,cls)=>{let el=document.createElement(tag);el.textContent=text??'';if(cls)el.className=cls;return el}
let data,rows=[],selected=''
const sum=(list,k)=>list.reduce((a,[,r])=>a+(r[k]||0),0)
function rank(id,key){
 const list=selected?rows.filter(([d])=>d===selected):rows
 let totals=new Map()
 for(const [,r] of list)for(const [k,v] of Object.entries(r[key]))totals.set(k,(totals.get(k)||0)+v)
 const box=by(id);box.replaceChildren()
 if(selected){
  let b=node('button',selected+'　× 查看全部');b.onclick=()=>{selected='';render()};box.append(b)
 }
 const max=sum(list,'pv')||1
 if(!totals.size)box.append(node('p','暂无访问'))
 for(const [k,v] of [...totals].sort((a,b)=>b[1]-a[1])){
  const div=node('div','','rank'),bar=node('progress')
  bar.max=max;bar.value=v;div.title=k
  div.append(node('span',k),bar,node('b',v));box.append(div)
 }
}
function values(d,r){return [d,r.pv,r.uv,r.requests,r.downloads,...['darwin-arm64','darwin-x64','win32-x64'].map(k=>r.platform[k]||0),data.github.daily[d]??'—']}
function select(d){selected=selected===d?'':d;render();by('refs').parentElement.scrollIntoView({block:'center'})}
function render(){
 if(!data)return
 rows=Object.entries(data.days).sort(([a],[b])=>b.localeCompare(a)).slice(0,Number(by('span').value))
 let gh=data.github
 by('time').textContent='北京时间　'+data.asof.slice(0,19).replace('T',' ')+'　·　每分钟更新'
 by('github').textContent=gh.asof?'GitHub Releases 截至 '+gh.asof.slice(0,16).replace('T',' ')+' 累计下载 '+gh.total+' 次。自 '+gh.since+' 起约每 15 分钟同步。'+(gh.waiting?'本次同步失败，暂用上次结果。':''):'GitHub 数据待首次同步。'
 const incr=rows.map(([d])=>gh.daily[d]).filter(Number.isFinite)
 by('cards').replaceChildren()
 for(const [label,v] of [['页面浏览',sum(rows,'pv')],['访客人次 · 估算',sum(rows,'uv')],['下载请求',sum(rows,'requests')],['官网完整下载',sum(rows,'downloads')],['GitHub 新增下载',incr.length?incr.reduce((a,b)=>a+b,0):'—']]){
  let div=node('div',label,'card');div.append(node('b',v.toLocaleString()));by('cards').append(div)
 }
 by('days').replaceChildren();by('chart').replaceChildren()
 let peak=Math.max(1,...rows.flatMap(([,r])=>[r.pv,r.downloads]))
 for(const [d,r] of rows){
  const tr=node('tr');if(d===selected)tr.className='selected'
  const b=node('button',d);b.onclick=()=>select(d)
  let first=node('td');first.append(b);tr.append(first,...values(d,r).slice(1).map(v=>node('td',v)))
  by('days').append(tr)
  const pair=node('div');pair.title=d+'　浏览 '+r.pv+'　下载 '+r.downloads;pair.onclick=()=>select(d)
  for(const val of [r.pv,r.downloads]){let bar=node('i');bar.style.height=(val?Math.max(1,100*val/peak):0)+'%';pair.append(bar)}
  by('chart').prepend(pair)
 }
 by('dates').replaceChildren(node('span',rows.at(-1)[0]),node('span',rows[0][0]))
 rank('refs','sources');rank('pages','pages')
}
by('span').onchange=()=>{selected='';render()}
by('export').onclick=()=>{
 if(!rows.length)return
 let lines=[Array.from(document.querySelectorAll('th'),n=>n.textContent).concat(['访问来源','来源浏览量'])]
 for(const [d,r] of rows){
  lines.push(values(d,r))
  for(const [k,v] of Object.entries(r.sources))lines.push([d,...Array(8).fill(''),/^[=+\-@]/.test(k)?"'"+k:k,v])
 }
 const blob=new Blob(['\ufeff'+lines.map(l=>l.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})
 const a=node('a');a.href=URL.createObjectURL(blob);a.download='Qing-'+rows[0][0]+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
async function load(){
 try{
  const res=await fetch('stats.json',{cache:'no-store'})
  if(!res.ok)throw Error()
  data=await res.json();render()
 }catch{by('time').textContent='读取失败，请刷新页面重新登录。'}
}
load();setInterval(load,60000)
