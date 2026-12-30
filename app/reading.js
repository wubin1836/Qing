'use strict'
// Keep plain source for history, copy and resuming a conversation. No HTML, links,
// external images, embedded commands or dynamic class names from the answer.
const Reading=(()=>{
 const original=new WeakMap()
 function get(node){return original.get(node)??node?.textContent??''}
 function node(name,value){
   const el=document.createElement(name)
   if(value!=null)el.textContent=value
   return el
 }
 function inline(parent,value){
   const token=/\*\*([^\n*]+)\*\*|`([^`\n]+)`/g
   let from=0
   for(const m of value.matchAll(token)){
     parent.append(value.slice(from,m.index),node(m[1]?'strong':'code',m[1]||m[2]))
     from=m.index+m[0].length
   }
   parent.append(value.slice(from))
   return parent
 }
 function format(el){
   const body=el.querySelector(':scope > .text')
   if(!body||original.has(body)||el.matches('.user,.pending,.interrupted'))return
   const value=body.textContent
   if(value.length>48000||!/(^|\n)(#{1,4} |[*+-] |\d{1,3}\. |>\s|```|\|)|\*\*|`/.test(value))return
   const lines=value.replace(/\r\n?/g,'\n').split('\n')
   if(lines.length>900)return
   const result=document.createDocumentFragment()
   let list=null,para=null,separator=false
   for(let i=0;i<lines.length;i++){
     const s=lines[i]
     const bullet=s.match(/^\s{0,4}([-*+]|\d{1,3}\.)\s+(.+)$/)
     if(bullet){
       const ordered=bullet[1].endsWith('.'),tag=ordered?'ol':'ul'
       if(!list||list.localName!==tag){
         list=node(tag)
         if(ordered)list.start=parseInt(bullet[1],10)
         result.append(list)
       }
       list.append(inline(node('li'),bullet[2]))
       para=null;separator=false;continue
     }
     list=null
     if(!s.trim()){para=null;separator=true;continue}
     const fence=s.match(/^```([\w#+.-]{0,24})\s*$/)
     const title=s.match(/^(#{1,4})\s+(.+)$/)
     if(fence){
       const content=[]
       while(++i<lines.length&&!/^```\s*$/.test(lines[i]))content.push(lines[i])
       const section=node('section'),pre=node('pre'),bar=node('div')
       section.className='snippet'
       const copy=node('button','复制代码')
       copy.type='button'
       copy.prepend(...iconNodes('copy'))
       copy.addEventListener('click',async()=>{
         try{await navigator.clipboard.writeText(content.join('\n'));notify('代码已复制')}
         catch{notify('无法访问剪贴板，请选中代码复制')}
       })
       bar.append(node('span',fence[1]||'代码'),copy)
       pre.append(node('code',content.join('\n')))
       section.append(bar,pre);result.append(section)
     }else if(title){
       result.append(inline(node(title[1].length<3?'h3':'h4'),title[2]))
     }else if(/^\|.+\|$/.test(s)&&/^\|(?:\s*:?-{3,}:?\s*\|)+$/.test(lines[i+1]||'')){
       const wrap=node('div'),table=node('table')
       wrap.className='answerTable';wrap.tabIndex=0
       const appendRow=(text,tag)=>{
         const row=node('tr')
         for(const v of text.slice(1,-1).split('|'))row.append(inline(node(tag),v.trim()))
         table.append(row)
       }
       appendRow(s,'th');i++
       while(i+1<lines.length&&/^\|.+\|$/.test(lines[i+1]))appendRow(lines[++i],'td')
       wrap.append(table);result.append(wrap)
     }else if(s.startsWith('> ')){
       result.append(inline(node('blockquote'),s.slice(2)))
     }else{
       if(!para||separator){para=node('p');result.append(para)}
       else para.append('\n')
       inline(para,s)
       separator=false;continue
     }
     separator=false;para=null
   }
   original.set(body,value)
   body.classList.add('richAnswer');body.replaceChildren(result)
 }
 function iconNodes(key){
   const temp=node('template');temp.innerHTML=icon(key)
   return Array.from(temp.content.childNodes)
 }
 function answerTools(el){
   if(el.classList.contains('user'))return
   format(el)
   const bar=node('div');bar.className='replyActions row'
   for(const [action,label,glyph] of [['copy','复制回复','copy'],['listen','朗读回复','volume-2']]){
     const button=node('button');button.className='icon';button.dataset.do=action
     button.title=label;button.setAttribute('aria-label',label)
     button.append(...iconNodes(glyph));bar.append(button)
   }
   el.append(bar)
 }
 function apply(key,id,remember=true){
   const choices=key==='typeSize'?['small','normal','large']:['normal','wide']
   if(!choices.includes(id))id='normal'
   document.documentElement.dataset[key]=id
   for(const button of $('typeMenu').querySelectorAll('[data-do="'+key+'"]')){
     button.setAttribute('aria-pressed',String(button.dataset.id===id))
   }
   if(remember)try{localStorage.setItem('qing.ui.'+key,id)}catch{}
 }
 for(const key of ['typeSize','typeWidth']){
   let id
   try{id=localStorage.getItem('qing.ui.'+key)}catch{}
   apply(key,id,false)
 }
 return {get,answerTools,apply}
})()
