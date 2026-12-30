'use strict'
const {randomUUID}=require('node:crypto')
const {request}=require('./core.cjs')
const {directory,resolve,safeId,optionName}=require('./media-models.cjs')
function createStudio({config,transport,put,now=Date.now}){
 let epoch=0,pending,quoteId=0
 const tasks=new Map()
 function reset(){epoch++;quoteId++;pending=null;menu.clear();tasks.clear()}
 function guard(v){if(epoch!==v)throw Error('账户已切换，请重新选择。')}
 async function api(){
  const v=epoch,c=await config(true);guard(v)
  if(!c.key||c.provider!=='api')throw Error('请先在偏好设置绑定 AI-HIVE API。')
  return c
 }
 async function get(path,body){
  const v=epoch,c=await api();guard(v)
  try{
    const data=await request('/openapi/'+path,c.key,body,null,transport)
    guard(v);return data
  }catch(e){
    guard(v)
    if(['server','network','timeout','limit'].includes(e.kind)){
      const stage=path.endsWith('/complete')?'确认素材上传':path.endsWith('/upload-token')?'申请上传':body?.dryRun?'生成核价':path.startsWith('v2/models')?'获取模型':''
      if(stage)throw Error(stage+'未完成。'+e.message+' 未提交生成，请稍后手动重试。')
    }
    throw e
  }
 }
 const menu=directory(get,now)
 async function catalog(kind){const v=epoch,list=await menu.catalog(kind);guard(v);return list}
 async function detail(q){const v=epoch,item=await menu.detail(q);guard(v);return item}
 async function quote({kind,id:modelId,prompt,params:input,references=[]}){
  if(typeof prompt!=='string'||!prompt.trim()||prompt.length>3000)throw Error('请输入不超过 3000 字的创作描述。')
  const v=epoch,ticket=++quoteId;pending=null
  const model=await detail({kind,id:modelId})
  guard(v)
  if(ticket!==quoteId)throw Error('已更新报价。')
  const params=resolve(model.fields,input)
  const payload={publicModelId:model.id,prompt:prompt.trim(),params,routingMode:model.route}
  if(references.length||model.reference){
    const check=()=>{guard(v);if(ticket!==quoteId)throw Error('已更新报价。')}
    Object.assign(payload,await require('./reference.cjs').upload(model,references,get,check,put))
    check()
  }
  const path='v1/generation/'+kind
  let q
  try{q=await get(path,{...payload,dryRun:true})}
  catch(e){
   if(/模型没有接受参数/.test(e.message))throw Error('模型不接受这个参数组合，请调整画幅、时长或清晰度后重试。')
   throw e
  }
  guard(v)
  if(ticket!==quoteId)throw Error('已更新报价。')
  const micros=Number(q.estimatedReservationMicros)
  if(q.wouldCreateTask!==false||q.readyToGenerate!==true||!q.pricingSnapshot||typeof q.pricingSnapshot!=='object'||Array.isArray(q.pricingSnapshot)||
    q.publicModelId&&q.publicModelId!==modelId||!/^\d+$/.test(String(q.estimatedReservationMicros))||!Number.isSafeInteger(micros))
    throw Error('没有拿到有效报价，未提交生成。')
  const id=randomUUID(),expires=now()+300000
  Object.assign(payload,{clientRequestId:'qing-'+id,pricingSnapshot:q.pricingSnapshot,params:q.resolvedParams||params})
  if(q.materialQuoteId)payload.materialQuoteId=q.materialQuoteId
  pending={path,payload,id,expires,kind,name:model.name}
  const settings=model.fields.filter(f=>payload.params[f.key]!=null).map(f=>optionName(f.key,payload.params[f.key]))
  return {id,micros,kind,expires,name:model.name,modelId,settings}
 }
 async function commit(id){
  const v=epoch,q=pending
  if(!q||q.id!==id||now()>=q.expires)throw Error('报价已过期或已经确认，请在蜂巢核对原任务。')
  pending=null
  let r
  try{r=await get(q.path,q.payload)}catch{throw Error('提交状态待核对，请在 AI-HIVE 查询业务号 '+q.payload.clientRequestId+'。请勿重复付款。')}
  guard(v)
  const ref=String(r.taskId||r.task?.id||r.data?.taskId||'')
  if(!safeId(ref))throw Error('请在蜂巢核对 '+q.payload.clientRequestId+'，不要重复提交。')
  const token=randomUUID()
  tasks.set(token,{ref,kind:q.kind,after:now()+Math.max(5000,Number(r.retryAfterMs)||0)})
  return {token,kind:q.kind,ref,name:q.name}
 }
 async function status(token){
  const t=tasks.get(token),v=epoch
  if(!t)throw Error('请在 AI-HIVE 中查询原任务。')
  if(t.url||t.failed)return {done:true,failed:!!t.failed}
  if(t.after>now())return {wait:t.after-now()}
  t.after=now()+5000
  const r=await get('v1/generation/tasks/'+encodeURIComponent(t.ref))
  guard(v)
  const d=r.task||r.data||r,item=d.items?.[0]||{}
  const code=String(item.status||d.status||'').toUpperCase()
  if(/^CANCEL(L)?ED$|^(FAILED|REJECTED)$/.test(code))t.failed=true
  else if(/^(SUCCESS|SUCCEEDED|COMPLETED)$/.test(code)){
   const url=new URL(item.resultUrl||d.resultUrl||d.videoUrl||d.imageUrl)
   if(url.protocol!=='https:'||url.username||url.password||url.port||!/(^|\.)(ai-hive\.cn|aliyuncs\.com|myqcloud\.com|volces\.com|byteimg\.com|volccdn\.com|tos-cn-beijing\.volces\.com)$/i.test(url.hostname))throw Error('请在 AI-HIVE 打开原任务，未自动打开未识别的链接。')
   t.url=url.href
  }
  return {done:!!(t.url||t.failed),failed:!!t.failed,wait:Math.max(5000,Number(r.retryAfterMs)||0)}
 }
 function result(id){const url=tasks.get(id)?.url;if(!url)throw Error('作品还未就绪。');return url}
 return {catalog,detail,quote,commit,status,result,reset}
}
module.exports={createStudio}
