'use strict'
;(()=>{
 const shelf=$('shelf'),labels={folder:'目录',file:'文档',image:'图片',video:'视频',link:'网页'}
 let items=[],epoch=0,version=0,busy=0,pending,queue=Promise.resolve()
 function render(){
   version++;pending=null;window.artHint?.()
   shelf.hidden=!items.length&&!busy
   shelf.innerHTML=items.map((item,i)=>`<div class="material"><button data-do="inputPreview" data-id="${i}" title="${H(item.name)}">${item.images.length?'<img alt="" src="'+item.images[0]+'">':icon(item.kind==='folder'?'folder090':item.kind==='link'?'link-2':'clip090')}<span>${H(item.name)}<small>${labels[item.kind]} · ${item.images.length?item.images.length+' 张画面':item.files?item.files.length+' 项':item.text.length+' 字'}${item.partial?' · 部分':''}</small></span></button><button data-do="inputRemove" data-id="${i}" aria-label="移除 ${H(item.name)}">${icon('x')}</button></div>`).join('')+(busy?'<small role="status">正在读取…</small>':'')+(items.length||busy?btn('inputClear','清空','','link'):'')
 }
 function clear(){epoch++;busy=0;items=[];render()}
 function available(){
   if(phase||recording||attached||plan||liveRoute||$('desk').hidden){notify('请先结束当前操作，在「问一问」中添加附件。');return false}
   if(mode!=='ask'){mode='ask';sync();notify('已切换到问一问，附件仅用于分析和创作。')}
   return true
 }
 function append(item){
   if(item.text.length>24000){item.text=item.text.slice(0,24000);item.partial=true}
   if(items.length>=8)throw Error('每次最多添加 8 个附件。')
   const group=[...items,item],frames=group.flatMap(x=>x.images)
   if(frames.length>10||frames.reduce((n,s)=>n+s.length,0)>12582912)throw Error('附件画面过多，请分批发送。')
   if(group.reduce((n,x)=>n+x.text.length,0)>48000)throw Error('提取的文字超过 48,000 字，请分批发送。')
   items.push(item)
 }
 function add(files,folder=false){
   if(!available()||!files.length)return
   if(!folder&&files.length>8-items.length)return notify('每次最多 8 个附件，请分批添加。')
   const v=epoch
   if(busy>4)return notify('正在读取附件，请稍候。')
   busy++;render()
   queue=queue.catch(()=>{}).then(async()=>{
     try{
       if(v!==epoch)return
       if(folder)append(Readers.folder(files))
       else{
         const errors=[]
         for(const f of files.slice(0,8)){
           if(v!==epoch||items.length>=8)break
           try{const item=await Readers.read(f);if(v!==epoch)return;append(item)}
           catch(e){errors.push(f.name+' · '+e.message)}
         }
         if(v===epoch&&errors.length)notify(errors[0])
         else if(v===epoch&&files.length>8)notify('本次仅添加前 8 项。')
       }
     }catch(e){if(v===epoch)notify(e.message)}
     finally{if(v===epoch){busy--;render();if(!modal.open)task.focus()}}
   })
   return queue
 }
 function choose(kind){
   if(!available())return
   const input=document.createElement('input'),v=epoch
   input.type='file';input.multiple=true
   if(kind==='folder')input.webkitdirectory=true
   else input.accept=Readers.types[kind].map(k=>'.'+k).join(',')
   input.hidden=true
   document.body.append(input)
   input.oncancel=()=>input.remove()
   input.onchange=()=>{input.remove();if(v===epoch)add(Array.from(input.files),kind==='folder')}
   input.click()
 }
 function detail(item,open=false){
   return `<details class="inspect" ${open?'open':''}><summary>${H(item.name)}　·　${labels[item.kind]}${item.partial?' · 仅部分内容':''}</summary><pre>${H(item.text)}</pre>${item.images.map(x=>'<img alt="预览" src="'+x+'">').join('')}</details>`
 }
 function review(prompt,art=false){
   if(!available())return
   if(busy)return notify('请等待附件读取完成。')
   if(!art&&profile.provider==='mcp'&&items.some(x=>x.images.length))return notify('图片、视频和扫描件需要切换至 AI-HIVE API。')
   const note=art?'将向 AI-HIVE 上传下列原文件用于核价，包括原视频的声音。云端可能保留素材约 7 天，正式生成前会再次确认费用。':'将把问题和下列提取内容发送给 AI-HIVE。点击文件名可核对文字和画面，视频仅发送采样画面，文件夹仅发送清单。'
   pending={prompt,art,version,sequence}
   dialog(art?'确认上传参考素材':'确认发送给 AI-HIVE',`<p>${note}</p><p class="notice briefReview">${H(prompt)}</p>${items.map(x=>detail(x,items.length===1)).join('')}<div class="between reviewSend">${btn('dismiss','返回修改')}${btn('inputShare',art?'上传并核价':'确认发送','arrow-up','primary')}</div>`,true)
 }
 async function handle(name,id,el){
   if(name==='inputFiles')return choose(id)
   if(name==='inputSkill')return dialog('调用技能','<p>用快捷指令开始任务，或在软件与工具中管理 MCP 和 CLI。</p><div class="row">'+btn('skills','快捷指令','layout-grid','primary')+btn('directory','软件与工具','plug')+'</div>')
   if(name==='inputLink'){
     if(!available())return
     dialog('添加网址','<p>直接访问公开 HTTPS 页面，提取静态正文。不会携带浏览器中的登录信息。</p><input id="inputURL" type="url" maxlength="2048" autofocus placeholder="https://example.com"><div class="between reviewSend">'+btn('dismiss','取消')+btn('inputRead','读取网页','link-2','primary')+'</div>')
     $('inputURL').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();modal.querySelector('[data-do="inputRead"]').click()}}
     return
   }
   if(name==='inputRead'){
     const v=epoch;el.disabled=true;el.textContent='正在读取…'
     try{
       const d=await call('pageText',$('inputURL').value.trim())
       if(!el.isConnected||!modal.open||v!==epoch)return
       if(!d.text?.trim())throw Error('未找到静态正文，可选择浏览器窗口。')
       append({...d,kind:'link',name:d.host,images:[]});render();modal.close();task.focus()
     }catch(e){if(el.isConnected&&modal.open){el.disabled=false;el.textContent='读取网页';notify(e.message)}}
     return
   }
   if(name==='inputShare'){
     const q=pending
     if(!q||q.sequence!==sequence||q.version!==version||q.prompt!==task.value.trim()||q.art!==!!window.artActive?.())return notify('附件或问题已改变，请重新核对。')
     pending=null;modal.close()
     return q.art?window.quoteArt(version):send(false,false,version)
   }
   if(phase)return
   if(name==='inputClear')return clear()
   const item=items[Number(id)]
   if(!item)return
   if(name==='inputRemove'){items.splice(Number(id),1);render();return}
   if(name==='inputPreview')return dialog('本机预览',detail(item,true)+(item.files?'<p>按文档、图片、视频分类导出副本，原件保持不变。跳过隐藏、空白和不支持的文件，最多 300 项。</p>'+btn('inputPack','导出分类 ZIP','folder090','primary',id):''),true)
   if(name==='inputPack'){
     el.disabled=true
     try{
       const bytes=await Readers.archive(item)
       if(!el.isConnected||!modal.open||!items.includes(item))return
       if(await call('savePack',bytes))notify('已保存分类副本。')
     }finally{el.disabled=false}
   }
 }
 document.addEventListener('paste',e=>{
   if(modal.open||!e.clipboardData?.files.length||$('desk').hidden)return
   e.preventDefault();add(Array.from(e.clipboardData.files))
 })
 document.addEventListener('dragover',e=>{
   if(e.dataTransfer.types.includes('Files')){e.preventDefault();if(!modal.open&&!$('desk').hidden)document.body.classList.add('dropping')}
 })
 document.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('dropping')})
 document.addEventListener('drop',e=>{
   e.preventDefault();document.body.classList.remove('dropping')
   if(modal.open||$('desk').hidden)return
   if(Array.from(e.dataTransfer.items).some(i=>i.webkitGetAsEntry?.()?.isDirectory))return notify('文件夹请从「＋」中选择，以确认访问范围。')
   add(Array.from(e.dataTransfer.files))
 })
 window.light.on(k=>{if(k==='account'||k==='reset')clear()})
 window.Intake={handle,add,clear,review,has:()=>!!items.length||!!busy,version:()=>version,
   packet:v=>!busy&&v===version?items.map(({name,kind,text,images,partial})=>({name,kind,text,images,partial})):null,
   refs:async v=>{
     if(v!==version||busy||items.some(x=>!['video','image'].includes(x.kind)))throw Error('创作仅支持图片和视频附件。')
     if(items.reduce((n,x)=>n+x.file.size,0)>60*1024*1024)throw Error('参考素材总大小不能超过 60 MB。')
     const out=[]
     for(const x of items)out.push({width:x.width,height:x.height,duration:x.duration,mime:x.file.type,bytes:new Uint8Array(await x.file.arrayBuffer())})
     if(v!==version)throw Error('附件已变更，请再次确认。')
     return out
   }}
})()
