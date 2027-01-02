'use strict'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],en=document.documentElement.lang==='en'
const t=(zh,us)=>en?us:zh
$('#menu').onclick=()=>$('#menu').setAttribute('aria-expanded',$('#links').classList.toggle('open'))
function closeNav(){$('#menu').setAttribute('aria-expanded','false');$('#links').classList.remove('open')}
$('#links').onclick=closeNav
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&$('#links').classList.contains('open')){closeNav();$('#menu').focus()}
})
for(const event of ['pointerdown','focusin'])document.addEventListener(event,e=>{
 if($('#links').classList.contains('open')&&!e.target.closest('#menu,#links'))closeNav()
})
function onMobileDevice(){
 return navigator.userAgentData?.mobile===true||/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||
  (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
}
if($('#demo')){
 if(onMobileDevice()){
  for(const a of all('a[download][href^="/downloads/Qing-"]')){
   a.removeAttribute('download')
   a.href=t('/download/','/en/download/')
   if(a.querySelector('small'))a.querySelector('small').textContent=t('在电脑上下载','Get desktop link')
  }
 }
 const panels=all('[data-panel]')
 function showPanel(i){
  panels.forEach((el,j)=>el.setAttribute('aria-pressed',i===j))
  all('.shots a').forEach((el,j)=>el.hidden=j!==i)
  $('.gallery>div').dataset.text=panels[i].querySelector('small').textContent
 }
 panels.forEach((b,i)=>b.onclick=()=>showPanel(i));showPanel(0)
}
// Three real slides share the same grid cell. A temporary inert copy at the
// incoming edge completes the loop without moving the focused DOM node.
function carousel(root){
 const view=$('.viewport'),track=$('.track'),cards=all('[data-example]'),nav=all('[data-case]'),notes=all('[data-note]')
 const keys=cards.map(c=>c.dataset.example),n=keys.length
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let current=0,busy=false,drag=null,hover=false,visible=false,lastWheel=0,wheel=0,timer
 let automatic=!reduced.matches&&!keys.includes(location.hash.slice(1))
 const wrap=i=>(i+n)%n
 const stride=()=>track.clientWidth+parseFloat(getComputedStyle(track).getPropertyValue('--gap'))
 const move=x=>track.style.transform='translate3d('+x+'px,0,0)'
 function schedule(){
  clearTimeout(timer)
  const b=$('#rotate')
  b.setAttribute('aria-label',automatic?t('暂停轮播','Pause carousel'):t('播放轮播','Play carousel'))
  b.querySelector('path').setAttribute('d',automatic?'M8 5v14M16 5v14':'M6 4v16l14-8z')
  if(!automatic||hover||document.hidden||!visible||busy||drag||$('dialog[open]'))return
  timer=setTimeout(()=>go(1,false),8500)
 }
 function stop(){automatic=false;schedule()}
 function render(){
  const name=keys[current]
  cards.forEach((card,i)=>{
   card.dataset.pos=i===current?'0':i===wrap(current+1)?'1':'-1'
   card.inert=i!==current
   if(i===current)nav[i].setAttribute('aria-current','true')
   else nav[i].removeAttribute('aria-current')
   notes[i].classList.toggle('on',i===current)
  })
  root.dataset.current=name
  move(0)
  schedule()
 }
 function appendEdge(dir){
  const position=String(dir*2)
  if(track.querySelector('[data-pos="'+position+'"]'))return
  const copy=cards[wrap(current-dir)].cloneNode(true)
  copy.removeAttribute('data-example')
  copy.className='ghost';copy.inert=true;copy.setAttribute('aria-hidden','true')
  copy.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'))
  copy.dataset.pos=position
  track.append(copy)
 }
 function go(dir,user=true,offset=0){
  if(busy)return
  if(user)stop()
  busy=true;track.classList.add('busy');clearTimeout(timer)
  if(dir)appendEdge(dir)
  const dest=wrap(current+dir)
  const end=()=>{
   if(cards[current].contains(document.activeElement))view.focus({preventScroll:true})
   track.querySelectorAll('.ghost').forEach(e=>e.remove())
   current=dest;busy=false;track.classList.remove('busy')
   if(user&&dir)history.replaceState(history.state,'','#'+keys[current])
   render()
  }
  if(reduced.matches||(!dir&&!offset))return end()
  const anim=track.animate([{transform:'translate3d('+offset+'px,0,0)'},{transform:'translate3d('+(-dir*stride())+'px,0,0)'}],
    {duration:dir?475:220,easing:'cubic-bezier(.22,.76,.22,1)'})
  // A background tab can suspend animation events. Always settle the track.
  const finish=()=>{
   clearTimeout(deadline)
   anim.onfinish=null;anim.oncancel=null
   anim.cancel()
   end()
  }
  const deadline=setTimeout(finish,dir?530:265)
  anim.onfinish=finish;anim.oncancel=finish
 }
 function jump(){
  const id=keys.indexOf(location.hash.slice(1))
  if(id<0)return
  stop()
  current=id;render()
  root.scrollIntoView({behavior:'instant',block:'start'})
 }
 nav.forEach((a,i)=>a.onclick=e=>{
  if(e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return
  e.preventDefault();go(i===current?0:i===wrap(current+1)?1:-1)
 })
 $('.prev').onclick=()=>go(-1)
 $('.next').onclick=()=>go(1)
 $('#rotate').onclick=()=>{automatic=!automatic;schedule()}
 root.onkeydown=e=>{
  if(e.target.closest('dialog')||!['ArrowLeft','ArrowRight'].includes(e.key))return
  e.preventDefault();go(e.key==='ArrowRight'?1:-1)
 }
 root.addEventListener('focusin',e=>{if(e.target!==$('#rotate')&&e.target.matches(':focus-visible'))stop()})
 view.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;schedule()}})
 view.addEventListener('pointerleave',()=>{hover=false;schedule()})
 view.addEventListener('wheel',e=>{
  if(e.ctrlKey||Math.abs(e.deltaX)<=Math.abs(e.deltaY)||Math.abs(e.deltaX)<1)return
  e.preventDefault()
  const time=performance.now()
  if(time-lastWheel>230)wheel=0
  lastWheel=time
  if(busy||!Number.isFinite(wheel))return
  wheel+=e.deltaX*(e.deltaMode===1?16:1)
  if(Math.abs(wheel)>34){go(Math.sign(wheel));wheel=NaN}
 },{passive:false})
 view.addEventListener('dragstart',e=>e.preventDefault())
 let suppress=false
 view.addEventListener('pointerdown',e=>{
  if(busy||!e.isPrimary||e.button!==0||e.target.closest('.result')||e.pointerType==='mouse'&&e.target.closest('.prompt'))return
  suppress=false
  drag={x:e.clientX,y:e.clientY,time:performance.now(),id:e.pointerId,dx:0}
  schedule()
 })
 view.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id||busy)return
  const x=e.clientX-drag.x,y=e.clientY-drag.y
  if(!suppress){
   if(Math.max(Math.abs(x),Math.abs(y))<8)return
   if(Math.abs(y)>Math.abs(x)){drag=null;schedule();return}
   view.setPointerCapture(e.pointerId);suppress=true
  }
  drag.dx=Math.max(-stride(),Math.min(stride(),x))
  if(x)appendEdge(-Math.sign(x))
  move(drag.dx)
 })
 function release(e){
  // Touch implicitly captures on the child. Its loss bubbles when the
  // viewport takes over the swipe. Only a loss on the viewport ends it.
  if(e.type==='lostpointercapture'&&e.target!==view)return
  if(!drag||e.pointerId!==drag.id)return
  const {dx,time}=drag;drag=null
  if(!suppress){schedule();return}
  const long=Math.abs(dx)>Math.min(85,stride()*.18),quick=performance.now()-time<270&&Math.abs(dx)>30
  go(e.type==='pointerup'&&(long||quick)?-Math.sign(dx):0,true,dx)
  setTimeout(()=>suppress=false,0)
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(type,release)
 view.addEventListener('click',e=>{
  if(suppress){e.preventDefault();e.stopPropagation();return}
  if(e.target.closest('button,a'))stop()
 },true)
 view.addEventListener('pointerleave',e=>{if(drag&&!suppress){drag=null;schedule()}})
 new IntersectionObserver(entries=>{visible=entries[0].isIntersecting&&entries[0].intersectionRatio>=.42;schedule()},{threshold:.42}).observe(view)
 document.addEventListener('visibilitychange',schedule)
 reduced.addEventListener('change',()=>{if(reduced.matches)stop()})
 window.addEventListener('hashchange',jump)
 current=Math.max(0,keys.indexOf(location.hash.slice(1)))
 root.classList.add('enabled');render()
 if(keys.includes(location.hash.slice(1)))requestAnimationFrame(jump)
}

if($(".showcases")){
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
 zoom.onclose=()=>{zoom.querySelector('img').removeAttribute('src');$('.full-report').replaceChildren()}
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
    const big=zoom.querySelector('img');big.hidden=false
    big.referrerPolicy='no-referrer'
    big.alt=src.alt;big.src=src.src;zoom.showModal()
   }
  })
  const btn=set.querySelector('.read-all')
  if(btn)btn.onclick=()=>{
   zoom.querySelector('img').hidden=true
   $('.full-report').replaceChildren(set.querySelector('.report').cloneNode(true))
   zoom.showModal()
  }
  preview(0)
 })
}

if($('.showcases'))carousel($('.showcases'))

$('#print')?.addEventListener('click',()=>window.print())
if($('.manuscript')){
 const chapters=all('.manuscript h2'),toc=all('.paperbody aside a')
 let active=-1
 function currentChapter(){
  const i=innerHeight+scrollY>=document.documentElement.scrollHeight-3?chapters.length-1:
    Math.max(0,chapters.filter(el=>el.getBoundingClientRect().top<135).length-1)
  if(i===active)return
  toc[active]?.removeAttribute('aria-current')
  toc[i].setAttribute('aria-current','location')
  active=i
 }
 addEventListener('scroll',currentChapter,{passive:true})
 addEventListener('resize',currentChapter)
 currentChapter()
}

const demo=$('#interrupt-demo')
if(demo){
 const dock=demo.closest('.dock-face')
 demo.onclick=()=>{
  const cut=dock.dataset.state==='0'
  dock.dataset.state=cut?'1':'0'
  $('#dock-label').textContent=cut?t('已切换到周五','Friday only'):t('正在回答','Speaking')
  $('.dock-caption').textContent=cut?t('周五卖了 86 件，比周四多 12 件。','86 units on Friday, up 12 from Thursday.'):t('这周的销量从周一开始回升。周二…','Sales began to rise on Monday. On Tuesday…')
  $('.dock-choice span').textContent=cut?t('你说「只看周五」','You said “Just Friday”'):t('试着打断轻点','Try interrupting')
  demo.textContent=cut?t('再试一次','Replay'):t('打断，问周五','Ask about Friday')
 }
}
