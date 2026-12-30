'use strict'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],en=document.documentElement.lang==='en'
const t=(zh,us)=>en?us:zh
$('#menu').onclick=()=>$('#menu').setAttribute('aria-expanded',$('#links').classList.toggle('open'))
$('#links').onclick=()=>{$('#menu').setAttribute('aria-expanded','false');$('#links').classList.remove('open')}
if($('#demo')){
 const panels=all('[data-panel]')
 function showPanel(i){
  panels.forEach((el,j)=>el.setAttribute('aria-pressed',i===j))
  all('.shots a').forEach((el,j)=>el.hidden=j!==i)
  $('.gallery>div').dataset.text=panels[i].querySelector('small').textContent
 }
 panels.forEach((b,i)=>b.onclick=()=>showPanel(i));showPanel(0)
 const shots=all('.still'),tabs=all('[data-shot]')
 function showShot(i){
  tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
  shots.forEach((el,j)=>{el.hidden=i!==j;if(i===j)el.loading='eager'})
  $('.fail').hidden=!shots[i].complete||shots[i].naturalWidth>0
 }
 shots.forEach((s,i)=>{s.onerror=()=>{if(!s.hidden)$('.fail').hidden=false};s.onload=()=>{if(!s.hidden)$('.fail').hidden=true}})
 tabs.forEach((b,i)=>b.onclick=()=>showShot(i))
 showShot(0)
}

if($('.showcases')){
 const links=all('[data-case]'), cards=all('[data-example]')
 function activate(key){
  if(!links.some(link=>link.dataset.case===key))key='shop'
  links.forEach(link=>{
   if(link.dataset.case===key)link.setAttribute('aria-current','true')
   else link.removeAttribute('aria-current')
  })
  cards.forEach(card=>card.hidden=card.dataset.example!==key)
 }
 function align(){
  const key=location.hash.slice(1)
  if(!links.some(link=>link.dataset.case===key))return
  activate(key)
  $('#demo').scrollIntoView({block:'start',behavior:'instant'})
 }
 activate(location.hash.slice(1))
 window.addEventListener('load',align,{once:true})
 window.addEventListener('hashchange',align)
 links.forEach(link=>link.addEventListener('click',e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
  e.preventDefault()
  const hash=link.getAttribute('href')
  if(hash!==location.hash)history.pushState(null,'',hash)
  activate(link.dataset.case)
  const y=$('.switches').getBoundingClientRect().top
  if(y>140||y<55)$('#demo').scrollIntoView({block:'start'})
 }))
 all('.copycmd').forEach(b=>{
  const prompt=b.closest('.case-text').querySelector('.prompt'),label=b.querySelector('span')
  b.onclick=async()=>{
   try{await navigator.clipboard.writeText(prompt.textContent);label.textContent=t('已复制','Copied')}
   catch{const range=document.createRange();range.selectNodeContents(prompt);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);label.textContent=t('已选中，请复制','Selected · copy now')}
   clearTimeout(b.restore)
   b.restore=setTimeout(()=>label.textContent=t('复制指令','Copy prompt'),2400)
  }
 })
}
const zoom=$('dialog.zoom')
if(zoom){
 const close=()=>zoom.close()
 zoom.querySelector('button').onclick=e=>{e.preventDefault();close()}
 zoom.onclick=e=>{if(e.target===zoom)close()}
 zoom.onclose=()=>zoom.querySelector('img').removeAttribute('src')
 all('.photo-set').forEach(set=>{
  const views=[...set.querySelectorAll('[data-view]')],buttons=[...set.querySelectorAll('[data-snap]')]
  function preview(i){
   views.forEach((v,j)=>v.hidden=j!==i)
   buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j))
  }
  buttons.forEach((b,i)=>b.onclick=()=>preview(i))
  set.querySelectorAll('.expand').forEach(b=>{
   const src=b.querySelector('img')
   const fallback=()=>{b.hidden=true;b.nextElementSibling.querySelector('strong').textContent=t('图片暂不可用','Image unavailable')}
   src.addEventListener('error',fallback)
   if(src.complete&&!src.naturalWidth)fallback()
   b.onclick=()=>{
    const big=zoom.querySelector('img')
    big.referrerPolicy='no-referrer'
    big.alt=src.alt;big.src=src.src;zoom.showModal()
   }
  })
  preview(0)
 })
}
