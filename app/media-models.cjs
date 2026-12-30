
'use strict'
const safeId=v=>typeof v==='string'&&/^[a-zA-Z0-9_][a-zA-Z0-9_:.-]{0,119}$/.test(v)&&!v.includes('..')
const kinds={image:'IMAGE',video:'VIDEO',reference:'VIDEO'}
const labels={skill:'类型',aspectRatio:'画幅',ratio:'画幅',aspect_ratio:'画幅',duration:'时长',resolution:'清晰度',quality:'质量',outputFormat:'格式',generateAudio:'声音',audio:'声音',generate_audio:'声音'}
function optionName(key,value){
 const v=String(value)
 if(v==='-1'||/^(auto|adaptive)$/i.test(v))return '自动'
 if(key==='skill'&&value==='webpage')return '网页长图'
 if(key==='duration')return v+' 秒'
 if(typeof value==='boolean')return value?'有声':'无声'
 if(key==='quality')return ({low:'标准',medium:'中等',high:'高',standard:'标准',hd:'高清'})[v]||v
 return /^(outputFormat|resolution)$/.test(key)?v.toUpperCase():v
}
function kindOf(kind){
 if(!Object.hasOwn(kinds,kind))throw Error('请选择图片或视频。')
 return kinds[kind]
}
function entry(m,kind){
 if(m?.modelType!==kindOf(kind)||!safeId(m.publicModelId)||typeof m.displayName!=='string')return
 const name=m.displayName.trim().slice(0,100)
 if(kind==='reference'){
   if(name&&/^public_model_seedance_[\w]+_r2v$/.test(m.publicModelId)&&m.materialMode!=='certified')return {id:m.publicModelId,name,kind:'video',reference:true}
   return
 }
 if(!name||/编辑|图生视频|延长|首尾帧|参考生|数字人|换脸|口型|认证版|修复/.test(name)||m.materialMode==='certified')return
 if(kind==='video'&&!/文生视频|text[- _]?to[- _]?video|(?:^|_)t2v(?:_|$)/i.test(name+' '+m.publicModelId))return
 return {id:m.publicModelId,name,kind}
}
function controls(m){
 if(m.mediaRequirements?.some(x=>x.required===true||x.required!==false&&x.minCount>0))throw Error('该模型需要参考素材，请选择支持文字描述的型号。')
 const schema=m.paramsSchema,fields=[]
 if(!schema?.properties||typeof schema.properties!=='object')throw Error('未取得创作参数，请换一个型号。')
 for(const [key,label] of Object.entries(labels)){
   const p=schema.properties[key]
   if(!p)continue
   const audio=label==='声音'
   let values=Array.isArray(p.enum)?p.enum:audio&&p.type==='boolean'?[false,true]:[]
   // The ecommerce layout requires a product upload. The text composer only offers webpage.
   if(key==='skill'){
     if(m.publicModelId!=='public_model_kling_image_v4_long_image'||!values.includes('webpage'))continue
     values=['webpage']
   }
   if(!values.length&&key==='duration'&&p.type==='integer'&&Number.isInteger(p.minimum)&&Number.isInteger(p.maximum)&&p.maximum-p.minimum<=120&&p.maximum>=p.minimum){
     values=Array.from({length:p.maximum-p.minimum+1},(_,i)=>p.minimum+i)
   }
   if(!values.length&&p.default!=null)values=[p.default]
   const opts=values.filter(v=>typeof v==='string'&&v.length<=60||Number.isFinite(v)||typeof v==='boolean')
   if(!opts.length)continue
   const optional=key!=='skill'&&!schema.required?.includes(key)&&p.default==null
   const selected=audio&&opts.includes(false)?false:opts.includes(p.default)?p.default:optional?null:opts[0]
   const options=opts.map(value=>({value,label:optionName(key,value)}))
   if(optional&&!options.some(o=>o.label==='自动'))options.unshift({value:null,label:'自动'})
   fields.push({key,label,options,value:options.some(o=>o.value===selected)?selected:options[0].value})
 }
 if((schema.required||[]).some(k=>k!=='prompt'&&!fields.some(f=>f.key===k)))throw Error('此型号有额外的必填参数，请选择其他型号。')
 return fields
}
function resolve(fields,values={}){
 if(!values||typeof values!=='object'||Array.isArray(values)||Object.keys(values).some(k=>!fields.some(f=>f.key===k)))throw Error('创作参数已变化，请重新选择。')
 const params={}
 for(const f of fields){
   const v=Object.hasOwn(values,f.key)?values[f.key]:f.value
   if(!f.options.some(o=>o.value===v))throw Error('请重新选择'+f.label+'。')
   if(v!==null)params[f.key]=v
 }
 return params
}
function directory(get,now){
 const cache=new Map()
 function memo(key,load){
   const prev=cache.get(key)
   if(prev&&prev.expires>now())return prev.value
   const val={expires:now()+5*60000}
   val.value=load().catch(e=>{if(cache.get(key)===val)cache.delete(key);throw e})
   cache.set(key,val)
   return val.value
 }
 function catalog(kind){
   const type=kindOf(kind)
   return memo(kind,async()=>{
     const list=new Map(),seen=new Set()
     let cursor=''
     for(let page=0;page<20;page++){
       const d=await get('v2/models?modelType='+type+'&limit=20'+(cursor?'&cursor='+encodeURIComponent(cursor):''))
       if(!Array.isArray(d?.models))throw Error('未取得 AI-HIVE 模型列表。')
       for(const m of d.models){
         const row=entry(m,kind)
         if(row)list.set(row.id,row)
       }
       cursor=d.nextCursor
       if(!cursor)break
       if(typeof cursor!=='string'||cursor.length>4096||seen.has(cursor))throw Error('模型列表更新中，请稍后重试。')
       seen.add(cursor)
     }
     return [...list.values()]
   })
 }
 async function detail({id,kind}){
   const tab=kind==='video'&&safeId(id)&&id.endsWith('_r2v')?'reference':kind
   if(!safeId(id)||!(await catalog(tab)).some(x=>x.id===id))throw Error('当前账户未提供这个创作模型。')
   return memo(kind+':'+id,async()=>{
     const {model}=await get('v2/models/'+encodeURIComponent(id))
     const item=entry(model,tab)
     if(!item||item.id!==id)throw Error('模型详情已变化，请重新选择。')
     const routes=Array.isArray(model.routingModes)?model.routingModes.filter(safeId):[]
     const route=routes.includes('COST_FIRST')?'COST_FIRST':routes[0]
     if(!route)throw Error('该模型当前没有可用线路。')
     return {...item,route,fields:controls(model),inputs:Array.isArray(model.mediaRequirements)?model.mediaRequirements:[]}
   })
 }
 return {catalog,detail,clear:()=>cache.clear()}
}
module.exports={safeId,directory,resolve,entry,controls,optionName}
