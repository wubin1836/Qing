
'use strict'
importScripts('./readers/zip.js')
onmessage=event=>{
 try{
   const {data,pack}=event.data
   if(pack){
     const archive=fflate.zipSync(data,{level:0})
     postMessage({archive},[archive.buffer])
     return
   }
   let count=0,total=0
   const files=fflate.unzipSync(data,{filter:f=>{
     if(++count>2300)throw Error('文档包含过多部件。')
     if(!/^(word\/document|xl\/(?:sharedStrings|worksheets\/sheet\d+)|ppt\/slides\/slide\d+)\.xml$/.test(f.name))return false
     if((total+=f.originalSize)>12000000||f.originalSize>7000000)throw Error('文档解压后过大，请先拆分。')
     return f.originalSize>0
   }})
   postMessage({files})
 }catch{postMessage({error:'无法读取此文件，可能已损坏、加密或过大。'})}
}
