'use strict'
;(()=>{
 const el=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
 const t=(cn,en)=>document.documentElement.lang==='en'?en:cn
 const input=el('#findguide')
 if(input){
  input.hidden=false
  const text=v=>v.normalize('NFKC').toLowerCase().replace(/[\s_·.‐‑–—-]+/g,'')
  function filter(){
   let total=0
   for(const group of all('[data-topic]')){
    let visible=0
    for(const card of group.querySelectorAll('a')){
     card.hidden=!text(card.textContent).includes(text(input.value))
     if(!card.hidden)visible++
    }
    total+=visible
    group.hidden=!visible
    el('.topics a[href="#'+group.id+'"]').hidden=!visible
   }
   el('#found').hidden=!!total
   el('#found').textContent=t('没有匹配的教程，试试更短的关键词。','No matches. Try a shorter term.')
  }
  input.addEventListener('input',filter)
  input.addEventListener('search',filter)
  filter()
 }
 const copy=el('#copysample'),prompt=el('#tasktext')
 if(copy)copy.onclick=async()=>{
  try{
   await navigator.clipboard.writeText(prompt.textContent)
   copy.textContent=t('已复制','Copied')
  }catch{
   const range=new Range()
   range.selectNodeContents(prompt)
   getSelection().removeAllRanges();getSelection().addRange(range)
   copy.textContent=t('已选中，请复制','Selected. Copy now.')
  }
  clearTimeout(copy.timer)
  copy.timer=setTimeout(()=>copy.textContent=t('复制指令','Copy prompt'),1900)
 }
 const trial=el('.trial')
 if(!trial)return
 const fields=all('.fields input'),kind=trial.dataset.math,out=el('output')
 const money=x=>(Math.round(x)/100).toLocaleString('en-US',{maximumFractionDigits:2})
 const round=x=>Math.round(x*100)/100
 const initial=prompt.textContent
 function error(reason){
  out.textContent=reason
  el('.taskcode').hidden=true
  prompt.textContent=''
 }
 function calculate(){
  if(fields.some(f=>!f.validity.valid))return error(t('请检查数值范围。金额最多两位小数，销量为正整数，计算投产比时消耗须大于零。','Check the range. Enter amounts with up to two decimals, whole units and positive ROAS spend.'))
  const raw=fields.map(f=>f.valueAsNumber)
  const cents=raw.map(x=>Math.round(x*100))
  const values=cents.map(x=>x/100)
  const blocks=[]
  let cmd=''
  if(kind==='ad'){
   const rows=['抖音','小红书','视频号'].map((k,i)=>[k,values[2*i],values[2*i+1]])
   const ratio=(a,b)=>round(b/a)
   blocks.push(t('整体投产比 ','Combined ROAS ')+ratio(cents[0]+cents[2]+cents[4],cents[1]+cents[3]+cents[5]))
   rows.forEach(([k,a,b],i)=>blocks.push(t(k,['Douyin','RedNote','Channels'][i])+'　'+ratio(a,b)))
   cmd='投放复盘：'+rows.map(r=>r.join(' ')).join('；')
  }else{
   const [p,c,b]=cents,n=raw.at(-1)
   if(p<=c)return error(t('售价需高于单件成本，才能用销量覆盖支出。','Enter a price above unit cost.'))
   if(kind==='live'){
    blocks.push(t('覆盖投流需 ','Break-even units ')+Math.ceil(b/(p-c))+t(' 件',''))
    blocks.push(t('扣除商品成本及投流后 ','Contribution after ads ')+'¥'+money(n*(p-c)-b))
    cmd='直播保本：售价 '+values[0]+'，成本 '+values[1]+'，投流 '+values[2]+'，销量 '+n
   }else{
    for(const percent of [100,95,90,85,80,70]){
     const price=Math.round(p*percent/100),m=price-c
     blocks.push(percent+'%　¥'+money(price)+'　'+t('毛利 ','Margin ')+'¥'+money(m)+'　'+(m>0?Math.ceil(n*(p-c)/m)+t(' 件',' units'):t('无法追平','Not attainable')))
    }
    cmd='折扣推演：售价 '+values[0]+'，成本 '+values[1]+'，销量 '+n
   }
  }
  el('.taskcode').hidden=false
  out.textContent=blocks.join('\n')
  prompt.textContent=cmd+initial.slice(initial.indexOf(' →'))
 }
 trial.hidden=false
 fields.forEach(f=>f.oninput=calculate)
 el('[data-reset]').onclick=()=>{for(const f of fields)f.value=f.defaultValue;calculate()}
 calculate()
})()
