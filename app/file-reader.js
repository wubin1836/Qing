
'use strict'
const Readers=(()=>{
 const MB=1024*1024
 const types={
   file:['pdf','docx','pptx','xlsx','csv','txt','md','json','tsv','srt','vtt','log'],
   image:['png','jpg','jpeg','webp'],video:['mp4','mov','webm','m4v']
 }
 const ext=name=>name.split('.').at(-1).toLowerCase()
 const kind=name=>Object.keys(types).find(k=>types[k].includes(ext(name)))
 const safePath=name=>!name.split(/[/\\]/).some(p=>p.startsWith('.')||/^(node_modules|__MACOSX|credentials|private[-_]key|secrets?|passwords?|id_rsa)(\.|$)/i.test(p))
 const decode=bytes=>{try{return new TextDecoder('utf8',{fatal:true}).decode(bytes)}catch{return new TextDecoder('gb18030').decode(bytes)}}
 function job(data,pack=false){
   return new Promise((resolve,reject)=>{
     const w=new Worker('office-reader-worker.js')
     const stop=()=>{w.terminate();clearTimeout(t)}
     const fail=()=>{stop();reject(Error('本机读取超时或文件已损坏。'))}
     const t=setTimeout(fail,12000)
     w.onerror=fail
     w.onmessage=({data:d})=>{stop();if(d.error)reject(Error(d.error));else resolve(pack?d.archive:d.files)}
     w.postMessage({data,pack})
   })
 }
 function parseXML(data){
   const xml=decode(data)
   if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('不支持含外部声明的 Office 文件。')
   const doc=new DOMParser().parseFromString(xml,'application/xml')
   if(doc.querySelector('parsererror'))throw Error('文档内的 XML 格式无效。')
   return doc
 }
 const elements=(n,tag)=>Array.from(n.getElementsByTagNameNS('*',tag))
 const runs=n=>elements(n,'t').map(e=>e.textContent).join('')
 async function office(file){
   const archive=await job(new Uint8Array(await file.arrayBuffer()))
   const format=ext(file.name),sections=[]
   const shared=format==='xlsx'&&archive['xl/sharedStrings.xml']?elements(parseXML(archive['xl/sharedStrings.xml']),'si').map(runs):[]
   for(const name of Object.keys(archive).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))){
     if(format==='docx'&&name==='word/document.xml'||format==='pptx'&&name.startsWith('ppt/')){
       const doc=parseXML(archive[name])
       sections.push((format==='pptx'?'第 '+name.match(/\d+/)[0]+' 页\n':'')+elements(doc,'p').map(runs).join('\n'))
     }else if(format==='xlsx'&&name.startsWith('xl/worksheets/')){
       const rows=elements(parseXML(archive[name]),'row')
       sections.push('工作表 '+name.match(/\d+/)[0]+'\n'+rows.map(r=>elements(r,'c').map(c=>{
         const type=c.getAttribute('t'),v=elements(c,'v')[0]?.textContent
         const text=type==='s'?shared[Number(v)]:type==='inlineStr'?runs(c):v??elements(c,'f')[0]?.textContent
         return (c.getAttribute('r')||'')+' '+(text??'')
       }).join('\t')).join('\n'))
     }
   }
   return sections.join('\n\n')
 }
 function raster(w,h,limit=1400){
   if(!w||!h||w*h>50000000)throw Error('图像尺寸超出上限。')
   const scale=Math.min(1,limit/Math.max(w,h))
   const c=document.createElement('canvas')
   c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale))
   const ctx=c.getContext('2d',{alpha:false})
   ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height)
   return {c,ctx,scale}
 }
 async function pdf(file){
   const pdfjs=await import('./readers/pdf.js')
   pdfjs.GlobalWorkerOptions.workerSrc=new URL('./readers/pdf.worker.js',location.href).href
   const loader=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,disableFontFace:true,useWasm:false,enableXfa:false,stopAtErrors:true,maxImageSize:16000000})
   let expired=false,rejectLoad
   const cancel=new Promise((_,reject)=>{rejectLoad=reject})
   const t=setTimeout(()=>{expired=true;rejectLoad(Error());loader.destroy().catch(()=>{})},20000)
   try{
     loader.onPassword=()=>{rejectLoad(Error());loader.destroy().catch(()=>{})}
     const doc=await Promise.race([loader.promise,cancel]),text=[],images=[]
     let partial=doc.numPages>45,total=0
     for(let i=1;i<=Math.min(45,doc.numPages);i++){
       const p=await doc.getPage(i)
       const page=(await p.getTextContent()).items.map(x=>(x.str||'')+(x.hasEOL?'\n':' ')).join('').trim()
       if(page){text.push('第 '+i+' 页\n'+page);total+=page.length}
       else if(images.length<3){
         const vp=p.getViewport({scale:1.7})
         const {c,ctx,scale}=raster(vp.width,vp.height,1300)
         await p.render({canvasContext:ctx,viewport:p.getViewport({scale:1.7*scale})}).promise
         images.push(c.toDataURL('image/jpeg',.83));text.push('第 '+i+' 页见附图 '+images.length)
       }else partial=true
       p.cleanup()
       if(total>=24000){partial=true;break}
     }
     return {text:text.join('\n'),images,partial}
   }catch{throw Error(expired?'PDF 读取超时，请先拆分。':'无法读取 PDF，请确认文件未加密且格式完整。')}
   finally{clearTimeout(t);loader.destroy().catch(()=>{})}
 }
 function grab(source,w,h,max){
   const {c,ctx}=raster(w,h,max)
   ctx.drawImage(source,0,0,c.width,c.height)
   return c.toDataURL('image/jpeg',.83)
 }
 function wait(v,event,run){
   return new Promise((resolve,reject)=>{
     const cleanup=()=>{clearTimeout(t);v.removeEventListener(event,ok);v.removeEventListener('error',fail)}
     const ok=()=>{cleanup();resolve()}
     const fail=()=>{cleanup();reject(Error('视频读取失败，请使用可解码的 MP4 或 WebM。'))}
     const t=setTimeout(fail,8000)
     v.addEventListener(event,ok);v.addEventListener('error',fail)
     try{run()}catch{fail()}
   })
 }
 async function video(file){
   const v=document.createElement('video'),url=URL.createObjectURL(file)
   v.muted=true;v.preload='auto';v.playsInline=true
   try{
     await wait(v,'loadeddata',()=>{v.src=url})
     const d=v.duration
     if(!Number.isFinite(d)||d<=0)throw Error('视频时长无效。')
     const times=[],images=[]
     for(const fraction of [.04,.33,.66,.94]){
       const ts=d*fraction
       await wait(v,'seeked',()=>{v.currentTime=ts})
       times.push(ts.toFixed(2));images.push(grab(v,v.videoWidth,v.videoHeight,960))
     }
     return {images,width:v.videoWidth,height:v.videoHeight,duration:d,text:'视频 '+d.toFixed(2)+' 秒 · '+v.videoWidth+' × '+v.videoHeight+'。仅采样 '+times.join('、')+' 秒处画面，无声音，不能据此推断完整视频。'}
   }finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}
 }
 async function read(file){
   const type=kind(file.name),suffix=ext(file.name)
   if(!safePath(file.name))throw Error('已跳过隐藏文件或凭据文件。')
   if(!type)throw Error('格式不支持。旧版 Office 请另存为 DOCX、XLSX 或 PPTX。')
   if(!file.size||file.size>({file:16,image:20,video:60})[type]*MB)throw Error('文件为空或过大。文档上限 16 MB，图片 20 MB，视频 60 MB。')
   let result={text:'',images:[]}
   if(type==='image'){
     const b=await createImageBitmap(file)
     try{result.width=b.width;result.height=b.height;result.images.push(grab(b,b.width,b.height,1500));result.text=b.width+' × '+b.height+' 图片'}finally{b.close()}
   }else if(type==='video')result=await video(file)
   else if(suffix==='pdf')result=await pdf(file)
   else if(['docx','pptx','xlsx'].includes(suffix))result.text=await office(file)
   else result.text=decode(await file.slice(0,128000).arrayBuffer()).replace(/\0/g,'')
   result.text=result.text.trim()
   if(!result.text)throw Error('没有可读取的文字，请检查文件内容。')
   return {kind:type,name:file.name,file,width:result.width,height:result.height,duration:result.duration,text:result.text.slice(0,24000),partial:!!result.partial||result.text.length>24000,images:result.images}
 }
 function folder(files,name){
   const list=[],tally={}
   for(const f of files){
     if(!kind(f.name)||!safePath(f.webkitRelativePath||f.name)||!f.size)continue
     if(list.length>=300)break
     list.push(f);tally[ext(f.name)]=(tally[ext(f.name)]||0)+1
   }
   if(!list.length)throw Error('文件夹内未找到可整理的文档、图片或视频。')
   return {kind:'folder',name:name||files[0]?.webkitRelativePath?.split('/')[0]||'文件夹',files:list,images:[],partial:list.length<files.length,
     text:'目录清单，仅包含文件名、格式与大小，不包含文件内容。\n'+JSON.stringify(tally)+'\n'+list.map(f=>f.name+' · '+Math.ceil(f.size/1024)+' KB').join('\n')}
 }
 async function archive(item){
   if(item.files.reduce((n,f)=>n+f.size,0)>80*MB)throw Error('副本总大小超过 80 MB，请分批整理。')
   const contents={}
   for(const [i,f] of item.files.entries()){
     const dir={file:'文档',video:'视频',image:'图片'}[kind(f.name)]
     const name=(i+1)+'-'+f.name.replace(/[\\/<>:"|?*\x00-\x1f]/g,'_')
     contents[dir+'/'+name]=new Uint8Array(await f.arrayBuffer())
   }
   return job(contents,true)
 }
 return {read,types,kind,folder,archive,safePath}
})()
