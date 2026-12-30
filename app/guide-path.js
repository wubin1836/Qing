'use strict'
// Both processes recognize the same explicit, ordered request. The main
// process always parses it again and only accepts literal control names.
function guidePath(task){
 if(typeof task!=='string'||task.length>5000)return null
 const line=task.trim().replace(/[。！!]+$/u,'').replace(/^(?:请|麻烦)?(?:你)?(?:帮我|带我|给我)?(?:按顺序|依次)?(?:先)?/u,'')
 const verb=/^(?:点击|点一下|单击|点开|点|找到|找出|标出|圈出|指出|定位到)\s*/u
 if(!verb.test(line))return null
 const items=line.split(/\s*(?:[，,；;]\s*(?:然后|之后|接着|最后|再)?|然后|之后|接着|最后|再(?=点击|点|单击|找|标出|圈出|指出|定位到))\s*/u)
 if(items.length<2||!items.every(t=>verb.test(t)))return null
 if(items.length>6)return {error:'每次最多带你走 6 步。请把后面的步骤放到下一条指令。'}
 const labels=items.map(t=>{
  let raw=t.replace(verb,'').trim()
  const literal=raw.match(/^(?:「([^」]+)」|“([^”]+)”|"([^"]+)")$/u)
  if(literal)raw=literal.slice(1).find(Boolean).trim()
  else raw=raw.replace(/(?:这个|那个|的)?(?:按钮|入口|选项)$/u,'').trim()
  return raw
 })
 if(labels.some(t=>!t||t.length>24||/[\x00-\x1f"“”「」]|[。？！!?]|不要|别点|并且|取消操作|输入「|https?:|→|->/u.test(t)))return {error:'请按界面上的文字逐个说出按钮名，例如“先点文本，再点识别字幕”。'}
 return {labels}
}
if(typeof module!=='undefined')module.exports={guidePath}
