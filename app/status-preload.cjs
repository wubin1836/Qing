const {ipcRenderer}=require('electron')
let end=false
ipcRenderer.on('step',(_,data)=>{
 end=data.end
 document.querySelector('#pause').hidden=!data.canPause
 document.querySelector('b').textContent=data.text
 const line=document.querySelector('aside')
 line.replaceChildren()
 for(let i=0;i<data.total;i++){
  const bar=document.createElement('i')
  bar.className=i<data.index?'done':i===data.index&&!end?'on':''
  line.appendChild(bar)
 }
 document.querySelector('#stop').textContent=end?'查看结果':'停止 Esc'
})
window.addEventListener('DOMContentLoaded',()=>document.querySelector('#stop').addEventListener('click',()=>ipcRenderer.send('status-action',end)))

window.addEventListener('DOMContentLoaded',()=>document.querySelector('#pause').addEventListener('click',()=>ipcRenderer.send('status-action','pause')))
