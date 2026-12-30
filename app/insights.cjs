'use strict'
const {arithmetic}=require('./work.cjs')
const round=x=>Math.round(x*100)/100
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
function reportOf(q,raw=q.value){
 const value=String(raw||'').trim().replace(/[\u0000-\u0009\u000b-\u001f]/g,' ').slice(0,3600)
 const lines=value.split(/[；;\n]/).map(s=>s.trim()).filter(Boolean)
 if(!value)throw Error('没有拿到可用于整理的内容，请检查输入。')
 const report=(title,summary,cols,rows,note='')=>({title,summary,cols,rows,note})
 if(q.kind==='calc'){
  const result=Number(arithmetic(value))
  return report('计算核对',value.replace('*',' × ')+' = '+result,['算式','计算结果'],[[value,result]],'已独立核对本机计算结果。')
 }
 if(q.kind==='live'||q.kind==='sale'){
  const live=q.kind==='live'
  const d=value.normalize('NFKC').replace(/[\s元件单¥￥]/g,'').match(/^售价(\d{1,6}(?:\.\d{1,2})?),成本(\d{1,6}(?:\.\d{1,2})?)(?:,投流(\d{1,7}(?:\.\d{1,2})?))?,销量(\d{1,6})$/)
  if(!d||!!d[3]!==live||!+d[4])throw Error('按卡片格式填写售价、成本、'+(live?'投流、':'')+'销量，金额最多两位小数。')
  const [p,c,b]=[d[1],d[2],d[3]||0].map(v=>Math.round(+v*100)),n=+d[4]
  if(p<=c)throw Error('售价没有超过单件成本，无法靠增加销量保本。')
  if(live){
   const floor=Math.ceil(b/(p-c)),margin=k=>((p-c)*k-b)/100
   const qty=[...new Set([0,Math.floor(n*.5),floor,n,Math.ceil(n*1.2),Math.ceil(n*1.5)])].sort((a,b)=>a-b)
   return {...report('直播保本测算','保本 '+floor+' 单 · '+n+' 单预计贡献 ¥'+margin(n),['销量','成交额（元）','成本（元）','投流（元）','贡献（元）'],qty.map(k=>[k,k*p/100,k*c/100,b/100,margin(k)]),'按每件售价 ¥'+p/100+'、成本 ¥'+c/100+' 测算。未扣平台费、税费及退货损失。'),volume:n,threshold:floor}
  }
  return report('促销折扣推演','按原价卖 '+n+' 件，毛利 ¥'+(p-c)*n/100,['折扣','售价（元）','单件毛利','追平原毛利所需销量'],[100,95,90,85,80,70].map(x=>{const a=Math.round(p*x/100);return [x+'%',a/100,(a-c)/100,a>c?Math.ceil(n*(p-c)/(a-c)):'无法追平']}),'按单件成本 ¥'+c/100+' 测算，折后售价四舍五入到分。未计额外费用。')
 }
 if(q.kind==='ad'){
   if(lines.length<2||lines.length>60)throw Error('请提供 2 至 60 行渠道数据，每行写渠道、消耗和成交额。')
   const rows=lines.map(line=>{
    const m=line.match(/^([^，,\s]{1,24})[，,\s]+(\d{1,8}(?:\.\d{1,2})?)[，,\s]+(\d{1,8}(?:\.\d{1,2})?)$/)
    if(!m||!+m[2])throw Error('请按“渠道 消耗 成交额”填写，每个渠道一行，消耗需大于 0。')
    return [m[1],+m[2],+m[3],round(+m[3]/+m[2])]
   }).sort((a,b)=>b[3]-a[3])
   const spend=rows.reduce((sum,r)=>sum+Math.round(r[1]*100),0),sales=rows.reduce((sum,r)=>sum+Math.round(r[2]*100),0)
   return report('投放复盘',rows[0][0]+' 每元投放带来 ¥'+rows[0][3]+' 成交 · 整体 ROAS '+round(sales/spend),['渠道','广告消耗','成交额','ROAS'],rows,'成交额除以消耗。未计退款、归因差异和毛利，不能直接推断利润。')
 }
 if(q.kind==='tasks'){
   const chosen=q.window?lines.filter(t=>/待办|周[一二三四五六日天]|今天|明天|截止|跟进|负责|前完成|交付|确认|推进|需[要求]|[0-9]日/.test(t)):lines
   if(!chosen.length)throw Error('可见文字里没有找到明确的待办，请选择更具体的窗口。')
   const rows=chosen.slice(0,32).map((t,i)=>{
    const a=t.split(/[｜|]/).map(s=>s.trim()),date=t.match(/(?:下|本)?周[一二三四五六日天]|(?:今|明|后)天|\d{1,2}月\d{1,2}日/)?.[0]
    return a.length===3?[i+1,...a]:[i+1,'待确认',date||'待确认',t.slice(0,200)]
   })
   return report('会议跟进单',rows.length+' 项待办 · '+rows.filter(r=>r.includes('待确认')).length+' 项信息待核实',['编号','负责人','时间','任务'],rows,'请核对原文，尤其是相对日期。未在日历中创建提醒。')
 }
 if(!['shoot','video'].includes(q.kind))throw Error('未知资料类型')
 return require('./story.cjs').storyboard(q,value)
}
function brief(r){
 return [r.title,r.summary,'',r.cols.join('  /  '),...r.rows.map(row=>row.join('  ·  ')),'',r.note].join('\n')
}
const dashboard=require('./dashboard.cjs')
module.exports={reportOf,brief,dashboard}
