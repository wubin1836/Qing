'use strict'
const path=require('node:path')
// A visible title is only evidence for a matching viewer. Never claim that Explorer,
// a browser tab about a spreadsheet or a copy of the document is the requested app.
const wps=['wps','wpsoffice','wps表格','wps文字','kingsoftoffice']
const standard={
 sheet:[...wps,'et','excel','microsoftexcel','soffice','soffice.bin','libreoffice','numbers'],
 doc:[...wps,'winword','microsoftword','soffice','soffice.bin','libreoffice','pages'],
 text:['textedit','文本编辑','notepad','notepad++','记事本'],
 board:['chrome','googlechrome']
}
const ext={sheet:'.xlsx',doc:'.docx',text:'.txt',board:'.html'}
function expectedWindow(row,kind,stem,platform,alternate=false){
 if(!stem||!standard[kind]||typeof row?.name!=='string')return false
 const app=String(row.app||'').toLowerCase().replace(/\s+/g,'').replace(/\.exe$/,'')
 if(!standard[kind].includes(app))return false
 if(platform==='darwin'&&!alternate&&['doc','sheet'].includes(kind)&&!wps.includes(app))return false
 const name=row.name.trim(),at=name.indexOf(stem)
 if(at===-1)return false
 const before=name.slice(0,at),after=name.slice(at+stem.length)
 if(before&&!/(?:\s[-–—·|]\s|\[|【)$/.test(before))return false
 const suffix=after.startsWith(ext[kind])?after.slice(ext[kind].length):after
 return !suffix||/^(?:\s+[-–—·|]\s+|\s*[\]】]|\s+\[|\s+【)/.test(suffix)
}
function guard(s){if(s.aborted)throw Error('已停止')}
// Read only live window metadata. No focus, application launch, screen capture,
// network request or file creation. Verify the original file again after the OS reply.
async function checkWindow({item,platform,native,verify},s){
 guard(s)
 if(platform==='darwin'){
   const access=await native('check',{},s)
   guard(s)
   if(access?.screen===false)throw Error('尚无录屏权限。文件已保存，授权后再核对窗口。')
 }
 const rows=await native('list',{},s)
 guard(s)
 const kind=item.kind||item.data.kind
 const stem=path.parse(item.file).name
 if(!Array.isArray(rows)||!rows.some(r=>expectedWindow(r,kind,stem,platform,item.usedDefault)))return false
 await verify()
 guard(s)
 return true
}
module.exports={expectedWindow,checkWindow}
