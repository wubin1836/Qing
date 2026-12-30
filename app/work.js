'use strict'
// Accept only unambiguous Chinese numbers. Check the normalized reading so
// colloquial amounts like 一百二 cannot silently turn into 102 or 120.
function spokenNumber(token){
 if(/^\d{1,9}(?:\.\d{1,4})?$/.test(token))return token
 const digits='零一二三四五六七八九'
 const match=token.replace(/^两(?=百|千|点|$)/,'二').match(/^([零一二三四五六七八九十百千]{1,8})(?:点([零一二三四五六七八九]{1,4}))?$/)
 if(!match)return
 const [,whole,decimal]=match
 let total=0,carry=0
 for(const c of whole){
   const unit={千:1000,百:100,十:10}[c]
   if(unit){total+=(carry||1)*unit;carry=0}
   else carry=digits.indexOf(c)
 }
 total+=carry
 if(total>9999)return
 let canonical='',gap=false
 for(const [unit,label] of [[1000,'千'],[100,'百'],[10,'十'],[1,'']]){
   const num=Math.floor(total/unit)%10
   if(!num){if(canonical)gap=true;continue}
   if(gap)canonical+='零'
   gap=false
   if(num!==1||unit!==10||canonical)canonical+=digits[num]
   canonical+=label
 }
 if((canonical||'零')!==whole)return
 return String(total)+(decimal?'.'+[...decimal].map(c=>digits.indexOf(c)).join(''):'')
}
function spokenCalculation(input){
 if(typeof input!=='string'||input.length>500||/[\x00-\x09\x0b-\x1f\x7f]/.test(input))return null
 const v=input.normalize('NFKC').trim().replace(/\s+/g,'').replace(/[。!]+$/,'')
  .replace(/^(?:请|麻烦)?你?(?:帮我|给我)?(?:先)?/,'')
  .replace(/^(?:(?:打开|用|使用|启动)?(?:系统)?计算[器机][,。]?)?(?:然后|并)?(?:帮我)?(?:算一下|计算一下|计算|算出|算)?/,'')
  .replace(/乘以?/g,'*').replace(/除以/g,'/').replace(/加上?/g,'+').replace(/减去?/g,'-')
 const m=v.match(/^([0-9.零一二三四五六七八九十百千两点]{1,16})([+*/xX×÷-])([0-9.零一二三四五六七八九十百千两点]{1,16})(?:等于多少)?(.+)$/)
 if(!m)return null
 const a=spokenNumber(m[1]),b=spokenNumber(m[3])
 if(a===undefined||b===undefined)return null
 return {expression:a+m[2].replace(/[xX×]/,'*').replace('÷','/')+b,tail:m[4]}
}
// Route only explicit, self-contained tasks. Never evaluate an expression as code.
function workRequest(input){
 if(typeof input!=='string'||input.length>4000||/[\x00-\x09\x0b-\x1f\x7f]/.test(input))return null
 const s=input.trim().replace(/^(?:请|麻烦)?你?(?:帮我|给我)?\s*/,'').replace(/[。！!]+$/,'')
 const doc=s.match(/^(?:打开\s*)?(WPS\s*(?:文字|文档)?|文本编辑|记事本)?\s*[,，]?\s*(?:新建|创建|打开)(?:一[份个篇])?\s*(WPS\s*)?(?:空白)?(?:文档|文本文件|文本|记事本)\s*[,，]?\s*(?:然后|并)?(?:写入|写下|输入|填写|写上|内容是)\s*[：:]?\s*(?:「([^」]+)」|“([^”]+)”|"([^"]+)"|([^「“"\n][^\n]*))$/i)
 if(doc){
  const text=(doc[3]||doc[4]||doc[5]||doc[6]||'').trim()
  if(!text||text.length>3000||doc[6]&&/然后|再发|并发|并且|再打|保存到|另存/.test(text))return null
  return {kind:/wps/i.test((doc[1]||'')+(doc[2]||''))?'doc':'text',text}
 }
 const spoken=spokenCalculation(input)
 if(!spoken)return null
 const v=spoken.expression+spoken.tail
 const m=v.match(/^(\d{1,9}(?:\.\d{1,4})?)([+*/xX×÷-])(\d{1,9}(?:\.\d{1,4})?)(?:等于多少)?[,]?(?:然后|接着|再|并)?(?:把|将)?(?:计算)?(?:的)?(?:结果|答案|数值)?(?:放入|放进|放到|写到|写进|写入|填到|填入|存到|复制到|粘贴到|保存到|保存在|导出到|整理到|放在)(?:一个|一份|新建的|新的)?WPS(?:的)?(?:表格|工作表|Excel|文档|文字)?(?:里面|中|里)?$/i)
 if(!m)return null
 const op=m[2].replace(/[xX×]/,'*').replace('÷','/')
 const a=String(+m[1]),b=String(+m[3])
 return {kind:/WPS的?(?:文档|文字)/i.test(v)?'doc':'sheet',expression:a+op+b,label:a+' '+({'*':'×','/':'÷'}[op]||op)+' '+b}
}
if(typeof module!=='undefined')module.exports={workRequest,spokenCalculation,spokenNumber}
