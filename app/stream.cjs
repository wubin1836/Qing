'use strict'
// A compatible gateway may return a business error in a successful HTTP envelope.
function serviceError(data){
 if(!data||typeof data!=='object')return false
 if(data.error||data.success===false||data.ok===false)return true
 if(data.choices||data.content||data.model||data.wallet||data.data)return false
 const code=String(data.code||data.status||'').toUpperCase()
 return /^(?:4\d\d|5\d\d|RATE_LIMIT(?:ED|_EXCEEDED)?|TOO_MANY_REQUESTS|INSUFFICIENT_(?:BALANCE|QUOTA|FUNDS)|CREDIT_BALANCE_EXHAUSTED|BALANCE_INSUFFICIENT)$/.test(code)||
   /请求过于频繁|余额不足|rate limit|too many requests|insufficient balance/i.test(String(data.message||''))
}
// Decode complete SSE frames. Never execute partial actions or replay a charged request.
async function readChat(response,onDelta,signal,fail) {
 if(!/^text\/event-stream/i.test(response.headers?.get('content-type')||'')){
  let r
  try{r=await response.json()}catch{throw Error('蜂巢返回内容不完整，未重发。')}
  if(serviceError(r))throw fail(r)
  return r.choices?.[0]?.message?.content
 }
 const reader=response.body.getReader(),decoder=new TextDecoder()
 let pending='',content='',finished=false,ended=false
 const cancel=()=>reader.cancel().catch(()=>{})
 signal?.addEventListener('abort',cancel,{once:true})
 function frame(block){
  const json=block.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n').trim()
  if(!json)return
  if(json==='[DONE]'){ended=true;return}
  let body
  try{body=JSON.parse(json)}catch{throw Error('回复格式不完整，已停止接收。')}
  if(serviceError(body))throw fail(body)
  const choice=body.choices?.[0]
  if(choice?.finish_reason==='length')throw Error('回复达到模型长度上限，请缩小问题范围。')
  if(choice?.finish_reason)finished=true
  const piece=choice?.delta?.content??choice?.message?.content
  if(typeof piece==='string'&&piece){
   content+=piece
   if(content.length>20000)throw Error('回复超过 2 万字，请分段提问。')
   onDelta(piece)
  }
 }
 try{
   while(!ended){
    if(signal?.aborted)throw Error('已停止')
    const {done,value}=await reader.read()
    if(signal?.aborted)throw Error('已停止')
    pending+=decoder.decode(value,{stream:!done})
    if(pending.length>1048576)throw Error('回复太长，请分段提问。')
    const parts=pending.split(/\r?\n\r?\n/)
    pending=parts.pop()
    for(const block of parts){frame(block);if(ended)break}
    if(done){if(pending.trim()&&!ended)frame(pending);break}
   }
   if(!ended&&!finished)throw Error('未收到结束标记')
   return content
 }catch(e){
   if(e.hive)throw e
   throw Error(signal?.aborted?'已停止':'回复中断，已保留输入，未自动重发。')
 }finally{signal?.removeEventListener('abort',cancel);cancel()}
}
// Responses SSE is a distinct protocol. Only committed response.completed
// messages can finish a turn. A partial delta is for display only.
async function readResponses(response,onDelta,signal,fail){
 if(!/^text\/event-stream/i.test(response.headers?.get('content-type')||'')){
  const body=await response.json()
  if(serviceError(body))throw fail(body)
  return body
 }
 const reader=response.body.getReader(),decoder=new TextDecoder()
 const cancel=()=>reader.cancel().catch(()=>{})
 signal?.addEventListener('abort',cancel,{once:true})
 let buf='',text='',size=0,last=-1
 try{
  for(;;){
   if(signal?.aborted)throw Error('已停止')
   const {value,done}=await reader.read()
   if(signal?.aborted)throw Error('已停止')
   size+=value?.length||0
   if(size>4000000)throw Error('响应过长，已停止。')
   buf+=decoder.decode(value,{stream:!done})
   const events=buf.split(/\r?\n\r?\n/)
   buf=events.pop()
   if(done&&buf.trim())events.push(buf)
   for(const event of events){
    const raw=event.split(/\r?\n/).filter(s=>s.startsWith('data:')).map(s=>s.slice(5).trim()).join('\n')
    if(!raw||raw==='[DONE]')continue
    const item=JSON.parse(raw)
    if(item.type==='error'||item.type==='response.failed'||item.error)throw fail(item.response||item)
    if(item.type==='response.incomplete')throw Error('分析未完成，没有执行操作。')
    if(Number.isSafeInteger(item.sequence_number)){
     if(item.sequence_number<=last)throw Error('实况回复顺序异常。')
     last=item.sequence_number
    }
    if(item.type==='response.output_text.delta'&&typeof item.delta==='string'){
     text+=item.delta
     if(text.length>20000)throw Error('回复过长。')
     onDelta(item.delta)
    }
    if(item.type==='response.completed'&&item.response?.status==='completed'){
     const final=item.response.output?.filter(x=>x.type==='message'&&x.role==='assistant').flatMap(x=>x.content||[]).map(x=>x.text).join('')
     if(text&&final!==text)throw Error('最终回复与预览不同，已停止。')
     return item.response
    }
   }
   if(done)throw Error('实况回复中断，未自动重发。')
  }
 }finally{signal?.removeEventListener('abort',cancel);cancel()}
}
module.exports={readChat,readResponses,serviceError}
