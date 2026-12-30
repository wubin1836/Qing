'use strict'
// Use the same verified rows as the workbook. Keep headings beside the numbers.
function draftFor(kind,report,destination){
 const {title,rows,summary,note}=report
 const heading=destination==='lark'?'【'+title+'】':'和大家同步一下，'+title+'整理好了。'
 const lines=[heading,summary]
 if(kind==='live'){
   const target=rows.find(r=>r[0]===report.volume)
   if(target){
     const [units,revenue,cost,ads]=target
     const gap=units-report.threshold
     lines.push('按 '+units+' 单算，成交额 ¥'+revenue+'，商品成本 ¥'+cost+'，投流 ¥'+ads+'。')
     lines.push(gap===0?'刚好达到保本单量。':gap>0?'比保本线多 '+gap+' 单。':'还差 '+(-gap)+' 单才能覆盖投流。')
   }
 }else if(kind==='tasks'){
   for(const [i,who,when,what] of rows.slice(0,8))lines.push(i+'. '+(who||'负责人待确认')+' · '+(when||'日期待确认')+' · '+what)
   if(rows.length>8)lines.push('另有 '+(rows.length-8)+' 项待办未列出，交接前请核对。')
 }else if(kind==='sale'){
   for(const [rate,price,margin,needed] of rows.slice(1)){
     lines.push('原价的 '+rate+'，售价 ¥'+price+'，单件毛利 ¥'+margin+'，'+(Number.isFinite(needed)?'卖 '+needed+' 件可追平。':'无法追平原毛利。'))
   }
 }else if(kind==='ad'){
   for(const [channel,spend,revenue,roas] of rows.slice(0,3)){
     lines.push(channel+'投放 ¥'+spend+'，成交 ¥'+revenue+'，ROAS '+roas+'。')
   }
   if(rows.length>3)lines.push('这里只列出了回报率最高的 3 个渠道。')
 }else if(kind==='shoot'||kind==='video'){
   for(const [part,time,camera,line] of rows.slice(0,3))lines.push(part+' · '+camera+'\n“'+line+'”')
   const features=rows.slice(3,-1).map(r=>r[3]).filter(Boolean)
   if(features.length>1)lines.push('镜头顺序 · '+features.join(' → '))
 }
 if(note)lines.push(note)
 return lines.join('\n')
}
module.exports={draftFor}
