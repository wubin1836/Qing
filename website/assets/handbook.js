'use strict'
;(()=>{
 const search=document.querySelector('.h-search')
 if(search){
  search.hidden=false
  const cards=[...document.querySelectorAll('.h-grid>a')]
  search.querySelector('input').oninput=e=>{
   const term=e.target.value.trim().toLowerCase()
   for(const card of cards)card.hidden=!(card.textContent+' '+card.dataset.search).toLowerCase().includes(term)
   document.getElementById('nohelp').hidden=cards.some(card=>!card.hidden)
  }
 }
 const rows=document.getElementById('lab-rows')
 if(!rows)return
 const en=document.documentElement.lang==='en',text=(cn,us)=>en?us:cn
 const out=document.querySelector('.lab-tools output'),filter=document.getElementById('lab-filter')
 function draw(filtered){
  rows.replaceChildren()
  for(let i=0;i<35;i++){
   const progress=(13*i+7)%100
   if(filtered&&progress<=50)continue
   const row=document.createElement('div')
   row.textContent=text('项目进度 ','Project ')+(i+1)
   const bar=document.createElement('progress')
   bar.max=100;bar.value=progress;bar.setAttribute('aria-label',row.textContent)
   row.append(bar,progress+'%');rows.append(row)
  }
 }
 document.getElementById('lab-data').onclick=()=>{
  filter.hidden=false;draw(false);out.textContent=text('项目列表已展开','Panel open')
 }
 filter.onclick=()=>{
  draw(true);out.textContent=text('仅显示进度超过 50% 的项目','Only projects over 50% remain')
 }
 document.getElementById('lab-detail').onclick=()=>{
  out.textContent=text('项目负责人林青，周五完成复核','Lin Qing will review the project on Friday')
 }
 draw(false)
})()
