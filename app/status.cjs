const {BrowserWindow,screen,ipcMain}=require('electron'),path=require('node:path')
function progressPanel({show,cancel,pause}){
 let window,ready=false,latest,timer
 function close(){
   clearTimeout(timer)
   const previous=window
   window=null;ready=false;latest=null
   if(previous&&!previous.isDestroyed())previous.destroy()
 }
 ipcMain.on('status-action',(event,end)=>{
   if(!window||window.webContents!==event.sender)return
   if(end==='pause'&&latest?.canPause){pause();show();return}
   if(!!end!==latest?.end)return
   close()
   if(!end)cancel()
   show()
 })
 function refresh(){
   if(!window||!ready||window.isDestroyed())return
   window.webContents.send('step',latest)
   if(!window.isVisible())window.showInactive()
 }
 function update(text,index,total,end=false,canPause=false){
   clearTimeout(timer)
   latest={text,index,total,end,canPause}
   if(!window){
    const b=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
    const w=window=new BrowserWindow({width:436,height:72,x:Math.round(b.x+(b.width-436)/2),y:b.y+b.height-95,
      frame:false,transparent:true,hasShadow:false,skipTaskbar:true,show:false,resizable:false,focusable:false,
      alwaysOnTop:true,webPreferences:{nodeIntegration:false,sandbox:true,contextIsolation:true,preload:path.join(__dirname,'status-preload.cjs')}})
    w.setMenu(null)
    w.webContents.setWindowOpenHandler(()=>({action:'deny'}))
    w.webContents.on('will-navigate',e=>e.preventDefault())
    w.loadFile(path.join(__dirname,'status.html')).then(()=>{if(window===w){ready=true;refresh()}}).catch(()=>{if(window===w)close()})
   }else refresh()
   if(end)timer=setTimeout(close,5500)
 }
 return {update,close}
}
module.exports={progressPanel}
