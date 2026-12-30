'use strict'
const {spawn}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path')
const {blockedWindow}=require('./core.cjs')
const browsers={
 chrome:['Chrome','com.google.Chrome','Google/Chrome/Application/chrome.exe'],
 edge:['Edge','com.microsoft.edgemac','Microsoft/Edge/Application/msedge.exe'],
 firefox:['Firefox','org.mozilla.firefox','Mozilla Firefox/firefox.exe'],
 safari:['Safari','com.apple.Safari']
}
function resultLink(id){
 if(typeof id!=='string'||!/^BV[A-Za-z0-9]{10}$/.test(id))throw Error('未识别到有效的视频链接')
 return 'https://www.bilibili.com/video/'+id+'/'
}
function candidate(rows,key){
 const clean=v=>v.toLowerCase().replace(/[\s《》【】「」\-_]/gu,'')
 const term=clean(key)
 if(!term)return null
 return rows.filter(v=>typeof v?.title==='string'&&v.title.length>=4&&v.title.length<=150&&
   /^BV[A-Za-z0-9]{10}$/.test(v.bv)&&!blockedWindow.test(v.title)&&!/[<>]|广告|推广|直播中|赞助|加群|引流/.test(v.title)&&
   clean(v.title).includes(term))
   .map((v,index)=>({title:v.title.replace(/\s+[\d.]+[万亿]?\s+[\d.]+[万亿]?\s+(?:\d+:)?\d+:\d+$/,'').trim(),bv:v.bv,score:(/集锦|精彩|十佳|高光|名场面|经典/.test(v.title)?3:0)-index}))
   .sort((a,b)=>b.score-a.score)[0]||null
}
async function openBrowser({native,platform,external},browser,url,signal){
 if(signal.aborted)throw Error('已停止')
 if(!browser){await external(url);return {name:'默认浏览器'}}
 if(!Object.hasOwn(browsers,browser))throw Error('请选择受支持的浏览器')
 const [name,bundle,rel]=browsers[browser]
 if(platform==='darwin'){
   const {pid}=await native('launch',{bundle,url},signal)
   return {name,pid}
 }
 if(platform!=='win32'||!rel)throw Error('当前系统不支持指定的浏览器')
 const exe=[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA]
   .filter(dir=>dir&&path.isAbsolute(dir)).map(dir=>path.join(dir,rel)).find(file=>fs.existsSync(file))
 if(!exe)throw Error('没有找到「'+name+'」。请去掉浏览器名称后重试。')
 await new Promise((resolve,reject)=>{
   const child=spawn(exe,[url],{detached:true,stdio:'ignore',shell:false})
   child.once('error',()=>reject(Error('系统未能打开浏览器')))
   child.once('spawn',()=>{child.unref();resolve()})
 })
 return {name}
}
function chooseTitle(rows,key,query){
 const norm=s=>s.toLowerCase().replace(/[\s【】|《》「」“”]/gu,'')
 const term=norm(key)
 if(!term)return null
 const scores=rows.filter(r=>r.y>.32&&r.y<.97&&r.x>.04&&r.x<.96&&r.text.length<=100&&
  norm(r.text).includes(term)&&norm(r.text)!==norm(query)&&norm(r.text).length>term.length+2&&
  !blockedWindow.test(r.text)&&!/广告|直播中|推广|加群|下载|登录|哔哩哔哩|bilibili|验证码|搜一下|大家都在搜|粉丝|投稿|搜索/i.test(r.text))
  .map(r=>({...r,score:(/高光|集锦|名场面|精彩|十佳|神仙|经典|绝杀/.test(r.text)?3:0)+Math.min(20,r.text.length)/10-r.y}))
 return scores.sort((a,b)=>b.score-a.score)[0]||null
}
module.exports={candidate,openBrowser,resultLink,chooseTitle}
