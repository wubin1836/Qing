const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('light',{
  invoke:async(name,arg)=>{const r=await ipcRenderer.invoke('app',name,arg);if(r.error)throw Error(r.error);return r.value},
  on:cb=>ipcRenderer.on('event',(_,name,value)=>cb(name,value))
})
