'use strict'
;(()=>{
 const box=document.querySelector('.voice-filter')
 if(!box)return
 const en=document.documentElement.lang==='en'
 const input=box.querySelector('input'), tabs=[...box.querySelectorAll('button')], status=box.querySelector('output')
 const cards=[...document.querySelectorAll('[data-voice]')]
 const normalized=v=>v.normalize('NFKC').toLowerCase().replace(/[\s，,。?？]/g,'')
 const terms=cards.map(c=>normalized(c.textContent))
 let group='all'
 function filter(){
  let count=0
  const keyword=normalized(input.value)
  cards.forEach((c,i)=>{
   c.hidden=(group!=='all'&&group!==c.dataset.voice)||!terms[i].includes(keyword)
   if(!c.hidden)count++
  })
  status.textContent=count?(en?count+' of '+cards.length:count+' / '+cards.length+' 条'):(en?'No matches. Clear the search or switch to All.':'没找到，试试清空输入或切换到「全部」。')
 }
 for(const tab of tabs)tab.onclick=()=>{
  group=tab.dataset.match
  for(const item of tabs)item.setAttribute('aria-pressed',String(item===tab))
  filter()
 }
 for(const c of cards){
  const b=c.querySelector('button'), title=c.querySelector('h3'), initial=b.textContent
  b.hidden=false
  b.onclick=async()=>{
   try{
    await navigator.clipboard.writeText(title.textContent)
    b.textContent=en?'Copied':'已复制'
   }catch{
    const r=document.createRange()
    r.selectNodeContents(title)
    const s=window.getSelection()
    s.removeAllRanges();s.addRange(r)
    b.textContent=en?'Selected. Copy now.':'已选中，请复制'
   }
   status.textContent=b.textContent
   clearTimeout(b.timer)
   b.timer=setTimeout(()=>{b.textContent=initial;filter()},2000)
  }
 }
 input.addEventListener('input',filter)
 box.hidden=false
 filter()
})()
