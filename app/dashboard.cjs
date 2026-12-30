'use strict'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const number=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2})
const money=n=>(n<0?'−':'')+'¥'+number.format(Math.abs(n))
const css=`
 *{box-sizing:border-box}html{color-scheme:light}
 body{margin:0;background:#f5f7fc;color:#152b48;font:15px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
 main{max-width:1110px;margin:0 auto;padding:0 40px 42px;overflow-wrap:anywhere}
 nav,nav span,.row{display:flex;align-items:center;gap:9px}
 nav{height:76px;justify-content:space-between;color:#4f6480;font-size:13px}
 nav span:first-child{font-weight:700;color:#203458;font-size:17px}
 .mark{display:grid;place-items:center;background:linear-gradient(145deg,#3faaff,#4931da);border-radius:8px;width:28px;height:28px}
 h1,h2,p{margin:0}h1{font-size:clamp(25px,4vw,39px);letter-spacing:-.03em;line-height:1.35}
 header{position:relative;background:radial-gradient(circle at calc(100% - 125px) 30px,transparent 219px,#9bd6fb40 220px,transparent 221px),radial-gradient(circle at calc(100% - 65px) 90px,transparent 219px,#9bd6fb40 220px,transparent 221px),radial-gradient(ellipse at 100% 100%,#146784,transparent 52%),linear-gradient(115deg,#112749,#243f82);color:white;border-radius:23px;padding:32px 36px;overflow:hidden;isolation:isolate}
 header p{font-size:16px;color:#e0eafa;margin-top:8px;max-width:55ch}header .tag{display:inline-block;background:#ffffff1c;color:#e1fbff;padding:4px 12px;border:1px solid #ffffff26;border-radius:30px;margin:0 0 16px;font-size:13px}
 .metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:16px 0 32px}
 article,section{min-width:0;background:white;border-radius:16px;border:1px solid #e0e7f1;padding:18px 22px}
 article small,th,footer{font-size:13px;color:#516683}
 article b{display:block;font-size:clamp(20px,2.3vw,29px);letter-spacing:-.03em;line-height:1.35;margin-top:6px}
 article b.positive{color:#08755e}article b.negative{color:#ab431e}
 .hook span{display:block;color:#566987;font-size:13px;padding-top:8px;margin-top:10px;border-top:1px solid #e2eaf5}
 .hook{display:flex;flex-direction:column}
 .hook p{flex:1}
 h2{margin:27px 0 12px;font-size:18px}
 article p{font-size:15px;line-height:1.75;margin:10px 0 0;font-weight:550}
 article small em{font-style:normal;display:inline-block;margin-right:6px;color:#2351cb;font-weight:700}
 section{margin-top:16px;overflow:hidden;padding:0}
 table{width:100%;border-collapse:collapse;text-align:left;table-layout:fixed}
 td,th{padding:14px 17px;border-bottom:1px solid #e9eef7;vertical-align:middle}
 tr:last-child td{border-bottom:0}
 th{font-weight:560;background:#f9fbfe}
 .finance :is(td,th):not(:first-child){text-align:right}
 .story :is(td,th):nth-child(-n+2){width:13%}
 .story :is(td,th):nth-child(3){width:31%}
 td:first-child,td:last-child{font-weight:580}
 .threshold{background:#fff9ea}
 .selected{background:#ecf3ff;color:#153d92}
 .selected td:first-child{box-shadow:inset 3px 0 #3866ed}
 .threshold td:first-child:after,.selected td:first-child:after{display:inline-block;margin-left:6px;font-size:11px;border-radius:5px;background:#ffedc5;color:#835315;padding:1px 6px;content:"保本"}
 .selected td:first-child:after{content:"本次";background:#d4e3ff;color:#173e9a}
 .selected.threshold td:first-child:after{content:"本次 · 保本"}
 .bar{display:block;height:4px;background:#e9eef5;border-radius:5px;margin-top:5px}
 .bar i{display:block;height:4px;border-radius:5px;background:#338574;margin-left:auto}
 .bar i.minus{background:#cb633c}
 footer{padding:17px 2px;line-height:1.8}
 @media(max-width:780px){
  main{padding:0 18px 24px}header{padding:25px 21px}nav{height:64px}
  .metrics{gap:8px}article{padding:15px}
  table,tbody,tr,td{display:block}thead{position:absolute;height:1px;width:1px;overflow:hidden;clip-path:inset(50%)}
  td{position:relative;border:none;padding:4px 14px 4px 40%;text-align:right;min-height:30px}
  td:before{content:attr(data-label);position:absolute;left:14px;max-width:34%;text-align:left;color:#576b85;font-size:13px;font-weight:470}
  td:first-child{padding:12px 14px 9px 40%;border-bottom:1px solid #d5dfee77;margin-bottom:4px}
  tr:not(:last-child){border-bottom:1px solid #d5dfef}tr{padding-bottom:10px}
  .story :is(td,th):nth-child(n){width:auto;text-align:left;padding-left:25%}
  .story td:before{max-width:21%}
  .hooks{grid-template-columns:1fr}
 }
 @media(max-width:570px){
  .metrics{grid-template-columns:1fr}article:not(.hook){display:flex;align-items:center;justify-content:space-between;gap:10px}
  article b{margin:0;text-align:right}nav span:first-child{font-size:15px}header p{font-size:14px}
 }
 @media print{
   body{background:white;font-size:11pt}main{padding:0}nav{height:44px}
   header{color:#111;background:white;padding:8px 0}header p,header .tag{color:#193462}
   tr,article{break-inside:avoid}thead{display:table-header-group}section{overflow:visible}
 }
`
function facts(report){
 const {rows,volume,threshold}=report
 const row=rows.find(r=>r[0]===volume)
 const delta=volume-threshold
 const label=row[3]===0?'无需投流支出':delta===0?'达到保本单量':delta>0?'超过保本线 '+number.format(delta)+' 单':'还差 '+number.format(-delta)+' 单保本'
 const cards=[['保本单量',number.format(threshold)+' 单',''],['本次成交额',money(row[1]),''],['扣除商品成本及投流后',money(row[4]),row[4]<0?'negative':'positive']]
 const metrics=cards.map(([k,v,cls])=>`<article><small>${k}</small><b class="${cls}">${v}</b></article>`).join('')
 return {label,after:`<div class="metrics">${metrics}</div><h2>销量变化时，每档能留下多少钱？</h2>`}
}
function dashboard(report,stem){
 const {rows,cols,title,summary,note}=report
 const finance=Number.isInteger(report.volume)&&Number.isInteger(report.threshold)
 const story=cols[3]==='口播参考'
 const max=Math.max(1,...rows.map(row=>Math.abs(Number(row.at(-1)))||0))
 const {label,after}=finance?facts(report):story?{label:'拍摄手卡',after:'<h2>开场三选一 · 0–3 秒</h2><div class="metrics hooks">'+rows.slice(0,3).map((r,i)=>`<article class="hook"><small><em>0${i+1}</em>${esc(r[0])}</small><p>${esc(r[3])}</p><span>${esc(r[2])}</span></article>`).join('')+'</div><h2>分镜与口播</h2>'}:{label:'本机报告',after:''}
 const data=(story?rows.slice(3):rows).map(row=>{
   const selected=finance&&row[0]===report.volume
   const floor=finance&&row[0]===report.threshold
   const fields=row.map((cell,i)=>{
     const bar=finance&&i===row.length-1?`<span aria-hidden="true" class="bar"><i class="${cell<0?'minus':''}" style="width:${Math.round(Math.abs(cell/max)*100)}%"></i></span>`:''
     return `<td data-label="${esc(cols[i])}">${esc(cell)}${bar}</td>`
   }).join('')
   return `<tr class="${selected?'selected ':''}${floor?'threshold':''}" data-selected="${selected}" data-threshold="${floor}">${fields}</tr>`
 }).join('')
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(stem)} · ${esc(title)}</title><style>${css}</style></head><body>
 <main><nav><span><i class="mark"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="white" d="M2 9 22 2 15 22 11 13 18 6 9 12Z"/></svg></i>轻点 Qing</span><span>本机生成</span></nav>
 <header><span class="tag">${label}</span><h1>${esc(title)}</h1><p>${esc(story?summary.replace(/ · 三个开场任选其一$/,''):summary)}</p></header>
 ${after}<section><table class="${finance?'finance':story?'story':''}" aria-label="${esc(title)}"><thead><tr>${cols.map(c=>'<th scope="col">'+esc(c)+'</th>').join('')}</tr></thead><tbody>${data}</tbody></table></section>
 <footer>${esc(note)}</footer></main></body></html>`
}
module.exports=dashboard
