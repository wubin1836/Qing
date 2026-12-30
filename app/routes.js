'use strict'
// A route is made exclusively from the user's instruction. Window text and web results are data.
const Routes=(()=>{
 const outputs={sheet:'WPS 表格',doc:'WPS 文档',board:'Chrome 看板',text:'文本备忘',wechat:'微信草稿',lark:'飞书草稿'}
 const samples=[
 ['file-spreadsheet','这场直播能不能赚？','算保本单量，做看板和群汇报','act','直播保本：售价 129，成本 58，投流 6800，销量 260 → WPS 表格 → Chrome 看板 → 微信草稿','电商'],
 ['list-todo','把会议变成作战表','提取负责人、交期和跟进稿','act','会议拆解：小林｜周四｜交第一版脚本；小吴｜周五｜确定场地；阿泽｜下周一｜提交样片 → WPS 表格 → WPS 文档 → 飞书草稿','办公'],
 ['clapperboard','给这条视频开个选题会','搜 B 站，写三版开场和分镜','act','B站选题：好看的篮球 → WPS 文档 → Chrome 看板 → 飞书草稿','创作'],
 ['megaphone','下一笔预算投给谁？','按每元广告带来的成交额给渠道排位','act','投放复盘：抖音 3000 12600；小红书 1800 9900；视频号 900 3600 → WPS 表格 → Chrome 看板 → 飞书草稿','电商'],
 ['shopping-bag','到底该打几折？','比较六档售价，算出保本和追平销量','act','折扣推演：售价 299，成本 132，销量 100 → WPS 表格 → Chrome 看板 → 微信草稿','电商'],
 ['scan-text','聊天记录变跟进清单','选微信或飞书窗口，从可见文字提取任务','act','读取所选窗口，整理待办 → WPS 表格 → 文本备忘 → 飞书草稿','办公'],
 ['pen-line','一件商品，三支短片','从卖点到三种开场、分镜和拍摄提词卡','act','拍摄提案：通勤双肩包｜独立电脑隔层｜侧面快取袋｜可挂行李箱 → WPS 文档 → Chrome 看板 → 微信草稿','创作'],
 ['file-spreadsheet','报价单和老板版一起出','核对订单乘法，同时出表、简报和看板','act','打开计算器，计算 128 × 36 → WPS 表格 → Chrome 看板 → 文本备忘','办公'],
 ['scan-text','网页变成拍摄提词卡','选中商品页，提取可见信息生成分镜','act','读取所选窗口，整理拍摄提案 → WPS 文档 → Chrome 看板 → 飞书草稿','创作']
 ]
 function output(raw){
  const a=raw.normalize('NFKC').replace(/[\s。！!]/g,'').replace(/^(?:然后|接着|最后|同时|并且|再|并)?(?:把结果|将结果)?(?:存到|写进|放入|放到|填进|写入|导出到|导出|用|建一份|做一份|做成|生成|新建|打开|做个|给我|改成|改为|换成|换到|只要|加个|加上|加一份|加)?/,'').toLowerCase()
  if(/^(?:wps|excel)?(?:表格|表|工作表|清单|xlsx)(?:里|中)?$/.test(a)||a==='wps')return 'sheet'
  if(/^(?:wps|word)?(?:文字|文档|简报|docx)(?:里|中)?$/.test(a))return 'doc'
  if(/^(?:chrome|浏览器|网页)?(?:打开|生成|做个|做|显示)?(?:图表|看板|大屏|仪表盘|战报)$/.test(a))return 'board'
  if(/^(?:文本备忘|文本编辑|文本文件|备忘|记事本|txt)$/.test(a))return 'text'
  if(/^(?:微信|wechat)(?:草稿|汇报稿|汇报|文案)$/.test(a))return 'wechat'
  if(/^(?:飞书|lark)(?:草稿|汇报稿|汇报|文案)$/.test(a))return 'lark'
 }
 const destinations=raw=>raw.split(/\s*(?:→|->|、|[，,]|然后|接着|再(?=用|打开|生成|做|写|加)|以及|和)\s*/u).filter(Boolean).map(output)
 // Both sides of the IPC boundary evaluate the same bounded edits. A correction
 // can only select local outputs. Completed items never move or run again.
 function revise(text,remaining,completed=[]){
  const invalid='试试“把微信换成飞书”“跳过看板”或“先做表格”。'
  if(typeof text!=='string'||text.length>120||!remaining.length)throw Error(invalid)
  const raw=text.normalize('NFKC').replace(/\s+/gu,'').replace(/[。!,]+$/u,'')
   .replace(/^(?:请|帮我|接下来|后面|剩下的)+/u,'').replace(/^那就/,'')
  if(!raw)throw Error(invalid)
  function key(value){
   if(/^(?:微信|wechat)$/i.test(value))return 'wechat'
   if(/^(?:飞书|lark)$/i.test(value))return 'lark'
   return output(value)
  }
  function existing(label){
   const k=label==='下一步'?remaining[0]:/^(?:最后一步|最后那一步)$/.test(label)?remaining.at(-1):key(label)
   if(!k||!remaining.includes(k))throw Error('只能调整还没开始的步骤，请核对上方计划。')
   return k
  }
  function checked(next){
   if(next.some(k=>!Object.hasOwn(outputs,k)))throw Error(invalid)
   if(next.some(k=>completed.includes(k)))throw Error('已有同类结果，已完成的步骤不会重做。')
   if(new Set(next).size!==next.length)throw Error('剩余计划中已有这个步骤，请勿重复添加。')
   return next
  }
  if(/^(?:继续|继续执行|恢复|接着做)$/.test(raw))return remaining.slice()
  const remove=raw.match(/^(?:不要|不用|别|跳过|去掉|取消)(?:再)?(?:做|生成|打开)?(.+?)(?:了)?$/)||
    raw.match(/^(?:把|将)?(.+?)(?:跳过|去掉|取消|先别做|不用做|不要做|不做)(?:了)?$/)
  if(remove){
   const k=existing(remove[1])
   return remaining.filter(v=>v!==k)
  }
  const first=raw.match(/^先(?:做|生成|打开)(.+)$/)||
    raw.match(/^(?:把|将)?(.+?)(?:放|移|调)(?:到|在)?(?:最前面|第一位|最前)$/)
  const last=raw.match(/^(?:把|将)?(.+?)(?:放|移|调)(?:到|在)?(?:最后面|最后一位|最后)$/)
  if(first||last){
    const k=existing((first||last)[1])
    const rest=remaining.filter(v=>v!==k)
    return first?[k,...rest]:[...rest,k]
  }
  const swap=raw.match(/^(?:把|将)?(.+?)(?:换成|换到|改成|改为|改做|替换为|换个|换)(.+)$/)
  if(swap){
   const k=existing(swap[1]),replacement=key(swap[2])
   return checked(remaining.map(v=>v===k?replacement:v))
  }
  const add=/^(?:再)?(?:加上|增加|加|做一份|做个)|^再做/
  const append=add.test(raw)
  const request=append?raw.replace(add,'').replace(/^(?:一份|一张|一个|个)/,''):
    raw.replace(/^(?:改成|改为|换成|换到|改做|只做|只要|只保留)/,'')
  const next=destinations(request)
  if(!next.length)throw Error(invalid)
  if(next.length===1&&!next[0])next[0]=key(request)
  return checked(append?[...remaining,...next]:next)
 }
 const outputKeys=new Map(Object.entries(outputs).map(([key,value])=>[value,key]))
 function previewRevision(text,{steps,index}){
  const remaining=steps.slice(index).map(v=>outputKeys.get(v))
  const completed=steps.slice(1,index).map(v=>outputKeys.get(v))
  if(remaining.includes(undefined)||completed.includes(undefined))throw Error('请核对剩余步骤。')
  const changed=revise(text,remaining,completed)
  return {next:changed.map(k=>outputs[k]),removed:remaining.filter(k=>!changed.includes(k)).map(k=>outputs[k])}
 }
 function spokenPlan(raw){
  const read=typeof module!=='undefined'?require('./work.js').spokenCalculation:spokenCalculation
  const calc=read(raw)
  if(!calc)return null
  const dest=spokenDestinations(calc.tail)
  return dest?{kind:'calc',title:'计算核对',value:calc.expression,dest}:null
 }
 function spokenDestinations(tail){
  const outputsText=tail.replace(/^(?:,|。|、|→|->)/,'')
  if(!outputsText||/(?:,|。|、|→|->|和|以及|接着|然后|再|最后)$/.test(outputsText))return null
  const chunks=outputsText.split(/(?:→|->|、|,|。|以及|和|然后|接着|再(?=用|打开|生成|做|写|整理)|最后)+/)
  if(chunks.length>6||chunks.length<2&&!/→|->/.test(tail))return null
  const dest=chunks.map(chunk=>{
    const item=chunk.replace(/^(?:请)?(?:帮我)?(?:先)?(?:并且|并)?(?:把|将)?(?:计算的|计算)?(?:答案|结果|数值)?/,'')
     .replace(/^(?:用|在)(WPS)?表格(?:中|里)?记录(?:计算)?(?:结果|答案)$/i,'表格')
     .replace(/^(?:复制到|粘贴到|保存到|保存在|放入|放进|放到|放在|写到|写进|写入|填到|填入|存到|导出到|整理成|生成|做成|做|写|给我|起草)(?:一个|一份|一张|个|张|份|新的|新建的)?/,'')
     .replace(/^(?:用|在)?(?:谷歌浏览器|Chrome)(?:里)?(?:生成|做|打开)(?:一个|一份|个)?(?=看板|图表)/i,'Chrome')
     .replace(/^(?:用)?WPS(?:里)?(?:生成|做|写)(?:一个|一份|个)?(?=文档|表格|简报)/i,'WPS')
     .replace(/^WPS(?:的)?(?:表格|工作表|Excel)?(?:里面|中|里)$/i,'WPS表格')
    return output(item)
  })
  if(dest.some(k=>!k)||new Set(dest).size!==dest.length)return null
  return dest
 }
 // Consume every field and every destination. Never infer a missing amount or
 // silently drop a clause such as refunds, a different currency or a send action.
 function spokenSales(text){
  if(!/直播/.test(text)||!/保本/.test(text))return null
  const read=typeof module!=='undefined'?require('./work.js').spokenNumber:spokenNumber
  const tags={售价:'p',单价:'p',每件售价:'p',成本:'c',单件成本:'c',每件成本:'c',货品成本:'c',投流:'a',投流费:'a',广告费:'a',推广费:'a',销量:'n',卖出:'n',卖了:'n',售出:'n'}
  const goal=/^(?:请|帮我|请帮我|给我)?(?:算一下|计算一下|算算|计算|算)?(?:直播)?保本(?:单量|线|量|点)?/
  let rest=text.replace(/\s+/g,'').replace(/^(?:请|帮我|请帮我)?(?:(?:今天|这场|本场)?直播)(?=[,。卖售]|单价|成本|投流)[,。]?/,'')
  const take=m=>{rest=rest.slice(m[0].length).replace(/^[,。:、]/,'')}
  let asked=false
  const data={}
  for(let i=0;i<5;i++){
    const intent=rest.match(goal)
    if(intent&&!asked){asked=true;take(intent);continue}
    const field=rest.match(/^(每件售价|单件成本|每件成本|货品成本|投流费|广告费|推广费|售价|单价|成本|投流|销量|卖了|卖出|售出)(?:是|为|:)?([0-9.零一二三四五六七八九十百千两点]{1,16})(元|件|单)?/)
    if(!field)return null
    const k=tags[field[1]],v=read(field[2])
    if(Object.hasOwn(data,k)||!v)return null
    if(k==='n'){
      if(!/^\d{1,6}$/.test(v)||!+v||field[3]==='元')return null
    }else if((field[3]&&field[3]!=='元')||!(k==='a'?/^\d{1,7}(\.\d{1,2})?$/:/^\d{1,6}(\.\d{1,2})?$/).test(v))return null
    data[k]=v
    take(field)
  }
  const dest=spokenDestinations(rest)
  if(!asked||!dest)return null
  return {kind:'live',title:'直播保本',value:'售价 '+data.p+'，成本 '+data.c+'，投流 '+data.a+'，销量 '+data.n,dest}
 }
 function spokenVideo(text){
  if(!/(?:B\s*站|哔哩哔哩|bilibili)/i.test(text))return null
  // Split after an explicit video request, keeping every output instruction out of the public query.
  const parts=text.match(/^(.{1,200}?视频)\s*[,。]\s*(.+)$/u)
  if(!parts)return null
  const search=typeof module!=='undefined'?require('./search.js').browserRequest:browserRequest
  const r=search(parts[1])
  if(!r||r.browser&&r.browser!=='chrome')return null
  const dest=spokenDestinations(parts[2].replace(/\s+/g,''))
  if(!dest)return null
  const value=(r.query===r.key?'':'好看的')+r.key
  const again=search('用 Chrome 在 B 站找一个'+value+'视频')
  if(again?.query!==r.query||again.key!==r.key)return null
  return {kind:'video',title:'B站选题',value,dest}
 }
 function parse(raw){
  if(typeof raw!=='string'||raw.length>3000)return null
  const spoken=spokenPlan(raw)
  if(spoken)return spoken
  if(raw.length<=500&&!/[\x00-\x1f\x7f]/.test(raw)&&!/→|->/.test(raw)){
    const text=raw.normalize('NFKC').trim().replace(/[。!]+$/,'')
    const business=spokenSales(text)||spokenVideo(text)
    if(business)return business
  }
  let t=raw.trim().replace(/^(?:请)?(?:帮我|给我)?(?:先)?/,'').replace(/[。！!]+$/,'')
  let cut=t.search(/→|->/)
  if(cut<0)cut=t.search(/[,，]?\s*(?:(?:然后|接着|再)?(?:把|将)?(?:计算)?结果(?:放到|放入|写入|写进|填进|存到)|(?:然后|再)(?:用|打开|生成|做成|写入))\s*(?:WPS|表格|Chrome|看板|飞书|微信|文档)/i)
  if(cut<1)return null
  const head=t.slice(0,cut).trim(),tail=t.slice(cut).replace(/^(?:→|->)/,'')
  const dest=destinations(tail)
  if(!dest.length||dest.length>6||dest.some(x=>!x)||new Set(dest).size!==dest.length)return null
  if(dest.length===1&&!/→|->/.test(t))return null
  const calc=head.normalize('NFKC').replace(/\s+/g,'').match(/^(?:(?:打开|用)?(?:系统)?计算器,?)?(?:算一下|计算一下|计算|算)?(\d{1,9}(?:\.\d{1,4})?)([×xX+*/÷-])(\d{1,9}(?:\.\d{1,4})?)$/)
  if(calc)return {kind:'calc',title:'计算核对',value:calc[1]+calc[2].replace(/[×xX]/,'*').replace('÷','/')+calc[3],dest}
  if(/^读取所选窗口[，,]?\s*整理(?:待办|拍摄提案)$/.test(head))return {kind:head.endsWith('待办')?'tasks':'shoot',title:'窗口摘录',window:true,dest}
  const match=head.match(/^(直播保本|折扣推演|投放复盘|会议拆解|拍摄提案|B\s*站选题|整理待办)\s*[：:]\s*([\s\S]+)$/i)
  if(!match)return null
  const title=match[1].replace(/\s/g,'').replace(/^b/,'B')
  const kind=({'直播保本':'live','折扣推演':'sale','投放复盘':'ad','会议拆解':'tasks','拍摄提案':'shoot','B站选题':'video','整理待办':'tasks'})[title]
  return {kind,title,value:match[2].trim(),dest}
 }
 return {parse,outputs,samples,destinations,revise,previewRevision}
})()
if(typeof module!=='undefined')module.exports=Routes
