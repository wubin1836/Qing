
'use strict'
const https=require('node:https'),dns=require('node:dns').promises
const tls=require('node:tls'),fs=require('node:fs')
let ca
function roots(){
 if(!ca){
   ca=[...tls.rootCertificates,...(tls.getCACertificates?.('system')||[])]
   if(process.platform==='darwin')try{ca.push(fs.readFileSync('/etc/ssl/cert.pem','utf8'))}catch{}
 }
 return ca
}
const {ip,parse}=require('./page-deps.cjs')
function destination(input){
 let url
 try{url=new URL(input)}catch{throw Error('请输入完整的 HTTPS 网址。')}
 if(url.href.length>2500||url.protocol!=='https:'||url.username||url.password||url.port||!url.hostname.includes('.')||url.hostname.endsWith('.')||/\.(?:home|local|internal|localhost|lan|onion)$/.test(url.hostname))throw Error('仅能读取公共 HTTPS 网页。')
 url.hash=''
 return url
}
async function resolvePublic(url,resolve=dns.lookup){
 const addresses=await resolve(url.hostname,{all:true,verbatim:true})
 if(!addresses.length||addresses.some(a=>{
   const p=ip.parse(a.address)
   return p.range()!=='unicast'||(p.kind()==='ipv6'&&!p.match(ip.parse('2000::'),3))
 }))throw Error('不能读取本机或内网地址。')
 return addresses.find(a=>a.family===4)||addresses[0]
}
async function pinned(input,{signal,method='GET',body,headers={},limit=1500000}={}){
 const url=destination(input)
 signal?.throwIfAborted()
 let rejectAbort
 const stopped=new Promise((_,reject)=>{rejectAbort=()=>reject(Error('网络解析已超时。'))})
 signal?.addEventListener('abort',rejectAbort,{once:true})
 const {address,family}=await Promise.race([resolvePublic(url),stopped]).finally(()=>signal?.removeEventListener('abort',rejectAbort))
 signal?.throwIfAborted()
 return new Promise((resolve,reject)=>{
   const req=https.request(url,{signal,method,headers,agent:false,ca:roots(),family,autoSelectFamily:false,lookup:(_,o,cb)=>cb(null,address,family)},res=>{
     let size=0
     const chunks=[]
     res.on('error',reject)
     res.on('data',chunk=>{
       size+=chunk.length
       if(size>limit)res.destroy(Error('网页太大，请复制需要分析的段落。'))
       else chunks.push(chunk)
     })
     res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}))
   })
   req.on('error',reject);req.end(body)
 })
}
function extractPage(html){
 const root=parse(html,{scriptingEnabled:false}),out=[],stack=[root]
 let title=''
 while(stack.length){
   const n=stack.pop()
   if(['script','style','nav','noscript','template','header','footer','svg','form','button','iframe','aside'].includes(n.tagName)||n.attrs?.some(a=>a.name==='hidden'||a.name==='aria-hidden'&&a.value==='true'))continue
   if(n.tagName==='title'){title=(n.childNodes[0]?.value||'').trim().slice(0,100);continue}
   if(n.nodeName==='#text')out.push(n.value)
   if(/^(p|div|li|article|section|h\d|br|tr)$/.test(n.tagName))out.push('\n')
   if(n.childNodes)for(let i=n.childNodes.length-1;i>=0;i--)stack.push(n.childNodes[i])
 }
 const text=out.join(' ').split('\n').map(s=>s.replace(/\s+/g,' ').trim()).filter(Boolean).join('\n')
 if(text.length<16)throw Error('未读到正文，动态网页可改用「选择窗口」。')
 return {title,text:text.slice(0,24000),partial:text.length>24000}
}
async function readPage(input,request=pinned){
 let url=destination(input)
 const signal=AbortSignal.timeout(14000)
 for(let n=0;n<4;n++){
   const r=await request(url.href,{signal,headers:{'User-Agent':'Qing/0.9 Reader',Accept:'text/html, text/plain','Accept-Encoding':'identity'}})
   if([301,302,303,307,308].includes(r.status)&&r.headers.location){url=destination(new URL(r.headers.location,url));continue}
   if(r.status!==200)throw Error('该网页暂时无法读取，可选择已打开的窗口。')
   const type=r.headers['content-type']||''
   if(!/^text\/(?:html|plain)\b/i.test(type))throw Error('仅支持网页和纯文本，请直接添加文档。')
   const source=new TextDecoder(/charset\s*=\s*["']?gb(?:k|2312|18030)/i.test(type+r.body.subarray(0,400).toString())?'gb18030':'utf8').decode(r.body)
   const data=type.includes('plain')?{text:source.slice(0,24000),partial:source.length>24000}:extractPage(source)
   return {...data,host:url.hostname}
 }
 throw Error('网页重定向次数过多。')
}
module.exports={readPage,pinned,resolvePublic,destination,extractPage}
