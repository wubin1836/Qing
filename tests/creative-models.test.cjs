
'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const {directory,controls,entry,resolve}=require('../app/media-models.cjs')
const {createStudio}=require('../app/creative.cjs')
const make=(kind,id,name)=>({modelType:kind,publicModelId:id,displayName:name})
const film=make('VIDEO','seedance_2_6_t2v','Seedance 2.6 文生视频'),pic=make('IMAGE','image_3','Nano Banana 3')
const video={...film,routingModes:['STABLE_FIRST'],paramsSchema:{properties:{ratio:{enum:['16:9','9:16'],default:'16:9'},duration:{enum:['4','5','15'],default:'4'},generateAudio:{type:'boolean',default:true},resolution:{enum:['720p','1080p'],default:'720p'},webSearch:{type:'boolean',default:false}}}}
const selection={kind:'video',id:film.publicModelId}
test('media directory excludes chat, edit, reference and certified entries',()=>{
 for(const m of [make('TEXT','text','LLM'),make('VIDEO','xy','首尾帧'),make('VIDEO','r','参考生视频'),make('IMAGE','edit','图片编辑'),{...film,materialMode:'certified'},make('VIDEO','../x','文生视频')]){
   assert.equal(entry(m,m.modelType==='IMAGE'?'image':'video'),undefined)
 }
 assert.equal(entry(film,'video').id,selection.id)
 assert.equal(entry(pic,'image').name,pic.displayName)
})
test('safe pagination, cache, reset, coalescing and separation between tabs',async()=>{
 const calls=[]
 const menu=directory(async url=>{
   calls.push(url)
   if(url.includes('IMAGE'))return {models:[pic]}
   if(url.includes('cursor='))return {models:[film,{...film,publicModelId:'another'}]}
   return {models:[film],nextCursor:'page+2/module#'}
 },Date.now)
 const [a,b]=await Promise.all([menu.catalog('video'),menu.catalog('video')])
 assert.deepEqual(a,b);assert.equal(a.length,2);assert.equal(calls.length,2)
 assert.match(calls[1],/cursor=page%2B2%2Fmodule%23/)
 assert.equal((await menu.catalog('image')).length,1)
 menu.clear();await menu.catalog('image');assert.equal(calls.length,4)
})
test('stop repeated cursor and allow clean retry',async()=>{
 let n=0
 const menu=directory(async()=>({models:[film],nextCursor:++n<3?'loop':''}),Date.now)
 await assert.rejects(menu.catalog('video'));assert.equal((await menu.catalog('video')).length,1)
})
test('unsupported material and unknown required controls fail before a quote',()=>{
 assert.throws(()=>controls({...video,mediaRequirements:[{required:true}]}))
 assert.throws(()=>controls({...video,paramsSchema:{properties:{},required:['imageMediaIds']}}))
})
test('per-model options preserve value types and keep audio opt-in',()=>{
 const fields=controls(video)
 assert.deepEqual(resolve(fields),{ratio:'16:9',duration:'4',resolution:'720p',generateAudio:false})
 assert.ok(resolve(fields,{generateAudio:true}).generateAudio)
 for(const invalid of [{duration:4},{resolution:'720P'},{webSearch:true},{duration:'8'},{ratio:'bad'},{generateAudio:'true'},{clientRequestId:'no'}])assert.throws(()=>resolve(fields,invalid))
})
test('Kling long image cannot pick ecommerce without an upload',()=>{
 const fields=controls({...pic,publicModelId:'public_model_kling_image_v4_long_image',paramsSchema:{properties:{skill:{enum:['ecommerce','webpage'],default:'ecommerce'}}}})
 assert.deepEqual(resolve(fields),{skill:'webpage'})
 assert.throws(()=>resolve(fields,{skill:'ecommerce'}))
})
function setup(overrides={}){
 const calls=[]
 const studio=createStudio({config:async()=>({provider:'api',key:'synthetic'}),transport:async(url,opts)=>{
   const body=opts.body&&JSON.parse(opts.body)
   calls.push({url,body})
   const result=!body?url.includes('?')?{models:[film]}:{model:video}:body.dryRun?
     {wouldCreateTask:false,readyToGenerate:true,pricingSnapshot:{stamp:'frozen'},resolvedParams:{...body.params,outputFormat:'mp4'},estimatedReservationMicros:'123456',...overrides}:{taskId:'synthetic'}
   return {ok:true,json:async()=>result}
 }})
 return {studio,calls}
}
test('creative cannot become a chat model and a media ID must match the live account',async()=>{
 const {studio,calls}=setup()
 await assert.rejects(studio.quote({...selection,id:'llm',prompt:'test'}))
 await assert.rejects(studio.quote({...selection,kind:'image',prompt:'test'}))
 assert.ok(calls.every(c=>!c.body))
 assert.ok(!studio.pick&&!studio.model)
})
test('a confirmation binds the prompt, model, route, server params and price only once',async()=>{
 const {studio,calls}=setup()
 const q=await studio.quote({...selection,params:{duration:'5'},prompt:'test'})
 assert.equal(q.micros,123456)
 assert.equal(calls.at(-1).body.dryRun,true)
 assert.equal(calls.at(-1).body.routingMode,'STABLE_FIRST')
 assert.equal(calls.at(-1).body.publicModelId,film.publicModelId)
 const submitting=studio.commit(q.id)
 await assert.rejects(studio.commit(q.id))
 await submitting
 const live=calls.at(-1).body
 assert.equal(live.dryRun,undefined);assert.equal(live.publicModelId,film.publicModelId)
 assert.equal(live.params.duration,'5');assert.equal(live.params.outputFormat,'mp4')
 assert.deepEqual(live.pricingSnapshot,{stamp:'frozen'})
 assert.equal(calls.filter(x=>x.body&&!x.body.dryRun).length,1)
})
test('a stale or inconsistent price cannot be submitted',async()=>{
 const {studio}=setup(),a=await studio.quote({...selection,prompt:'one'}),b=await studio.quote({...selection,prompt:'two'})
 await assert.rejects(studio.commit(a.id))
 studio.reset();await assert.rejects(studio.commit(b.id))
 for(const overrides of [{publicModelId:'different'},{wouldCreateTask:true},{readyToGenerate:false},{pricingSnapshot:[]},{estimatedReservationMicros:'-2'}]){
  const {studio, calls}=setup(overrides)
  await assert.rejects(studio.quote({...selection,prompt:'test'}))
  assert.equal(calls.at(-1).body.dryRun,true)
 }
})
test('an account switch while reading models cannot populate the next account',async()=>{
 let send
 const studio=createStudio({config:async()=>({provider:'api',key:'example'}),transport:()=>new Promise(resolve=>{send=resolve})})
 const p=studio.catalog('video')
 await new Promise(resolve=>setImmediate(resolve));studio.reset()
 send({ok:true,json:async()=>({models:[film]})});await assert.rejects(p)
})
