'use strict'
const {pinned,destination}=require('./page-reader.cjs')
const formats={
 'image/jpeg':['jpg',b=>b[0]===255&&b[1]===216&&b[2]===255],
 'image/png':['png',b=>b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'],
 'image/webp':['webp',b=>b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'],
 'video/mp4':['mp4',b=>b.toString('ascii',4,8)==='ftyp'],
 'video/quicktime':['mov',b=>b.toString('ascii',4,8)==='ftyp']
}
function validate(model,refs){
 if(!Array.isArray(refs)||refs.length>8)throw Error('最多使用 8 个参考素材。')
 if(!refs.length&&model.reference)throw Error('请添加参考图片或视频。')
 let total=0
 const counts={}
 let totalDuration=0
 return refs.map(({mime,bytes,width,height,duration},i)=>{
  const field=mime?.startsWith('image/')?'imageMediaIds':'videoMediaIds'
  const spec=model.inputs?.find(x=>x.field===field)
  if(!Object.hasOwn(formats,mime)||!spec?.acceptedMimeTypes?.includes(mime))throw Error('该模型不接受此素材，请选择兼容的图片或参考生视频模型。')
  counts[field]=(counts[field]||0)+1
  if(counts[field]>(spec.maxCount||1))throw Error('素材数量超出模型限制。')
  if(!(bytes instanceof Uint8Array)||bytes.length<12||bytes.length>(spec.constraints?.maxFileSizeBytes||62914560)||(total+=bytes.length)>62914560)throw Error('素材大小超出限制。')
  const specLimits=spec.constraints||{}
  const prefix='第 '+(i+1)+' 个参考素材'
  const check=(value,key,unit)=>{
    const low=specLimits['min'+key],high=specLimits['max'+key]
    if(!(low>0||high>0))return
    if(!Number.isFinite(value)||value<=0)throw Error(prefix+'的尺寸或时长无法确认，请重新添加。')
    if(value<low)throw Error(prefix+unit+'至少需要 '+low+'，请更换素材。')
    if(value>high)throw Error(prefix+unit+'不能超过 '+high+'，请更换素材。')
  }
  check(width,'Width','宽度（像素）')
  check(height,'Height','高度（像素）')
  check(width*height,'PixelCount','总像素数')
  check(width/height,'AspectRatio','宽高比')
  if(field==='videoMediaIds'){
    check(duration,'DurationSeconds','时长（秒）')
    totalDuration+=duration
    check(totalDuration,'TotalDurationSeconds','及之前视频的累计时长（秒）')
  }
  const data=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  if(!formats[mime][1](data))throw Error('素材格式无法验证。')
  return {mime,field,data,filename:'qing-'+(i+1)+'.'+formats[mime][0]}
 })
}
async function upload(model,refs,get,guard,put=pinned){
 const ids={}
 for(const item of validate(model,refs)){
  guard()
  const {mime,field,filename,data}=item
  const {mediaId,upload:u}=await get('v1/media/upload-token',{filename,contentType:mime,sizeBytes:data.length})
  guard()
  const url=destination(u?.url)
  if(!/^[\w:-]{1,180}$/.test(mediaId||'')||u.method!=='PUT'||!/(^|\.)(ai-hive\.cn|aliyuncs\.com|myqcloud\.com|volces\.com|byteimg\.com|volccdn\.com)$/.test(url.hostname))throw Error('无法确认上传服务，已停止。')
  const headers=Object.fromEntries(Object.entries(u.headers||{}).map(([k,v])=>[k.toLowerCase(),v]))
  if(Object.keys(headers).some(k=>!/^content-(?:type|md5|length)$|^x-(?:tos|oss|cos|amz)-[\w-]+$/.test(k)))throw Error('上传参数不受支持。')
  headers['content-length']=String(data.length)
  headers['content-type']??=mime
  try{
    const r=await put(url.href,{method:'PUT',body:data,headers,signal:AbortSignal.timeout(60000),limit:50000})
    if(r.status<200||r.status>=300)throw Error()
  }catch{throw Error('上传未完成，未提交生成。')}
  guard()
  await get('v1/media/'+encodeURIComponent(mediaId)+'/complete',{})
  guard()
  ;(ids[field]??=[]).push(mediaId)
 }
 return ids
}
module.exports={upload,validate}
