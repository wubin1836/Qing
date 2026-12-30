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
