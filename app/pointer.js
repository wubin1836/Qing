const marks=JSON.parse(new URLSearchParams(location.search).get('marks')||'[]')
document.body.replaceChildren()
marks.forEach(({x,y,label},index)=>{
 const dot=document.createElement('div'),note=document.createElement('aside')
 document.body.append(dot,note)
 dot.style.left=x+'px';dot.style.top=y+'px'
 note.textContent=(marks.length>1?(index+1)+' · ':'')+label+'   ·   Esc 停止'
 note.style.left=Math.max(8,Math.min(x-45,innerWidth-note.offsetWidth-12))+'px'
 note.style.top=(y+note.offsetHeight+52<innerHeight?y+38:y-note.offsetHeight-38)+'px'
})
