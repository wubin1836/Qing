
'use strict'
;(()=>{
 const {n,choose,line,fresh}=Five
 const $=id=>document.getElementById(id),side=p=>p===1?'黑方':'白方'
 const coord=i=>String.fromCharCode(65+i%n)+(n-Math.floor(i/n))
 let b,turn,manual,timer,ended,paused,steps,last,pace=0,focus=Math.floor(n*n/2)
 const speeds=[1,2,4,.5]
 const cells=Array.from({length:n*n},(_,i)=>{
   const cell=document.createElement('button')
   cell.className='cell'+([24,30,60,90,96].includes(i)?' star':'')
   cell.tabIndex=i===focus?0:-1
   cell.onclick=()=>{if(!ended&&!paused&&turn===manual&&!b[i])place(i,'你选择了这里')}
   cell.onfocus=()=>{cells[focus].tabIndex=-1;focus=i;cell.tabIndex=0}
   $('board').append(cell)
   return cell
 })
 function render(){
   clearTimeout(timer)
   const taking=manual===turn
   $('state').textContent=ended?'对局结束':paused?'已暂停':manual?'人机对弈':'AI 对弈中'
   $('state').classList.toggle('still',ended||paused)
   if(!ended)$('turn').textContent=paused?'棋局已暂停':taking?'轮到你了':steps?side(turn)+'思考中':'黑方先手'
   $('take').textContent=ended?'我执黑，再下一局':manual?'交还给 AI':'接手下一手'
   $('black').lastElementChild.textContent=manual===1?'黑方 · 你':'黑方 AI'
   $('white').lastElementChild.textContent=manual===2?'白方 · 你':'白方 AI'
   $('board').classList.toggle('manual',taking&&!ended&&!paused)
   $('pause').disabled=ended
   $('pause').textContent=paused?'继续':'暂停'
   $('speed').textContent=speeds[pace]+'× 速度'
   $('speed').disabled=ended
   if(ended||paused||taking)return
   timer=setTimeout(()=>{
     const move=choose(b,turn)
     if(move)place(move.i,steps?move.why:'争取棋盘中心')
   },880/speeds[pace])
 }
 function place(i,why){
   const p=turn
   b[i]=p;steps++
   if(last!=null)cells[last].classList.remove('last')
   last=i
   cells[i].classList.remove('empty')
   cells[i].classList.add(p===1?'b':'w','last')
   cells[i].setAttribute('aria-label',coord(i)+' '+side(p))
   $('count').textContent='第 '+steps+' 手 · '+side(p)+' '+coord(i)
   $('move').textContent=why
   const win=line(b,i)
   ended=!!win.length||steps===b.length
   if(ended){
     $('turn').textContent=win.length?side(p)+'获胜':'平局'
     win.forEach(j=>cells[j].classList.add('win'))
     $('note').textContent=win.length?'绿色圈出了决定胜负的连线。':'棋盘已满，双方都没有五子连线。'
   }else{
     turn=3-p
     $('note').textContent='蓝圈标记最后一步。先连成五子的一方获胜。'
   }
   render()
 }
 function restart(human=0){
   b=fresh();steps=0;turn=1;ended=paused=false;manual=human;last=null
   cells.forEach((cell,i)=>{
     cell.classList.remove('b','w','last','win');cell.classList.add('empty')
     cell.setAttribute('aria-label',coord(i)+' 空位')
   })
   $('count').textContent='即将开始'
   $('move').textContent=manual?'请落下第一子':'从天元开始'
   $('note').textContent='横、竖或斜向先连成五子的一方获胜。'
   render()
 }
 $('pause').onclick=()=>{paused=!paused;render()}
 $('take').onclick=()=>{if(ended)return restart(1);manual=manual?0:turn;paused=false;render()}
 $('restart').onclick=()=>restart()
 $('speed').onclick=()=>{pace=(pace+1)%speeds.length;render()}
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!ended){paused=true;render();return}
   if(e.code==='Space'){e.preventDefault();if(!e.repeat&&!ended)$('pause').click();return}
   if(!e.target.classList.contains('cell'))return
   const delta={ArrowDown:n,ArrowUp:-n,ArrowLeft:-1,ArrowRight:1}[e.key]
   if(delta){e.preventDefault();cells[focus+delta]?.focus()}
 })
 restart()
})()
