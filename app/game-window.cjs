
'use strict'
const path=require('node:path')
let board
module.exports=async function play({BrowserWindow,test,signal}){
 if(board&&!board.isDestroyed()){
   if(!test){board.restore();board.show();board.focus()}
   return true
 }
 const w=new BrowserWindow({
   title:'五子棋 · 轻点 Qing',show:false,width:935,height:686,minWidth:708,minHeight:568,
   backgroundColor:'#f4f7fc',autoHideMenuBar:true,
   webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,partition:'qing-local-play',backgroundThrottling:!test}
 })
 board=w
 const close=()=>{if(!w.isDestroyed())w.destroy()}
 signal.addEventListener('abort',close,{once:true})
 w.once('closed',()=>{if(board===w)board=null})
 w.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 w.webContents.on('will-navigate',e=>e.preventDefault())
 w.webContents.session.setPermissionRequestHandler((_wc,_perm,cb)=>cb(false))
 try{
   await w.loadFile(path.join(__dirname,'play.html'))
   signal.throwIfAborted()
   if(!test)w.show()
   return false
 }catch(e){close();throw e}
 finally{signal.removeEventListener('abort',close)}
}
