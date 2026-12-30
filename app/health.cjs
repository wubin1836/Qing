'use strict'
// Local rolling diagnostics. Only daily counts, never arguments or error strings.
const fs=require('node:fs'),path=require('node:path')
const tracked=new Set(['send','apply','routeRun','work','launch','transcribe','pageText','studioQuote','studioCommit'])
const fields=['ok','failed','cancelled','slow','interrupted']
const blank=()=>Object.fromEntries(fields.map(k=>[k,0]))
function health(dir,now=Date.now){
 const filename=path.join(dir,'operation-counts.json')
 let days={},stored=true,inFlight=0
 const day=()=>Math.floor(now()/86400000)
 try{
   if(fs.existsSync(filename)){
    const st=fs.lstatSync(filename)
    if(!st.isFile()||st.size>32768)throw Error()
    const data=JSON.parse(fs.readFileSync(filename,'utf8'))
    for(let n=day()-29;n<=day();n++)if(data?.days?.[n]){
      const row=data.days[n]
      if(fields.every(k=>Number.isSafeInteger(row[k])&&row[k]>=0))days[n]=row
    }
    if(Number.isSafeInteger(data?.active)&&data.active>0&&data.active<=1000&&days[data.day])days[data.day].interrupted+=data.active
   }
 }catch{stored=false}
 const persist=()=>{
   const tmp=filename+'.'+process.pid+'.new'
   try{
    for(const k of Object.keys(days))if(+k<day()-29||+k>day())delete days[k]
    fs.writeFileSync(tmp,JSON.stringify({days,active:inFlight,day:day()}),{flag:'wx',mode:0o600})
    fs.renameSync(tmp,filename);stored=true
   }catch{stored=false}
 }
 const current=()=>days[day()]??=blank()
 function status(){
   const sum=blank()
   for(const [d,row] of Object.entries(days))if(+d>=day()-29&&+d<=day())for(const k of fields)sum[k]+=row[k]
   const total=sum.ok+sum.failed+sum.interrupted
   return {...sum,total,active:inFlight,stored,rate:total?Math.floor(sum.ok*100000/total)/1000:null}
 }
 async function measure(name,fn){
   if(!tracked.has(name))return fn()
   const start=now()
   current();inFlight++;persist()
   try{const result=await fn();current().ok++;return result}
   catch(e){current()[e?.kind==='stop'||e?.name==='AbortError'||e?.message==='已停止'?'cancelled':'failed']++;throw e}
   finally{if(now()-start>=15000)current().slow++;inFlight--;persist()}
 }
 if(stored&&Object.keys(days).length)persist()
 return {measure,status}
}
module.exports={health}
