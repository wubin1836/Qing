'use strict'
const {parsePlan}=require('./core.cjs')
const clean=v=>v.normalize('NFKC').trim().replace(/[\s“”"'「」『』。，、！!？?：:]/gu,'').toLowerCase()
function intent(task,mode){
 if(mode==='ask'||typeof task!=='string'||task.length>52)return null
 const typing=task.trim().match(/^(?:(?:请)?(?:帮我)?)?(?:在|往|向)(.{1,22}?)(?:输入框|文本框|里|中)?(?:输入|填入|填写)[「“](.{1,400})[」”]$/u)
 if(typing&&mode==='act')return {text:clean(typing[1]),type:typing[2]}
 const command=clean(task).replace(/^(?:麻烦|请)?(?:你)?(?:帮我|给我)?/,'')
 if(mode==='act'&&/^(?:往|向)?[上下](?:滚动?|翻|滑动?)(?:一下|一点|一页)?$/.test(command)){
   return {scroll:command.includes('上')?'up':'down'}
 }
 if(mode==='guide'&&/^(?:圈出|标出|标记|找到)/u.test(task.trim())){
   const labels=task.trim().replace(/^(?:圈出|标出|标记|找到)/u,'').split(/[、，,和]/u).map(clean).filter(Boolean)
   if(labels.length>1&&labels.length<=5)return {labels}
 }
 const m=/^(标出|圈出|找到|找一下|找出|找|定位到|定位|指出|指一下|点击|点一下|单击|点开|点)(.{1,24}?)$/.exec(command)
 let text=m?.[2]||(/^(.{1,18}?)(?:在哪里|在哪儿|在哪)$/.exec(command)||[])[1]
 if(!text)return null
 text=text.replace(/(?:这个|那个|的)?(?:按钮|选项|入口)$/,'')
 if(!text||/然后|并且|之后|再点|接着|不要|别点|并填|并输/.test(text))return null
 return {text,click:mode==='act'&&m&&/^点|^单击/.test(m[1])}
}
function workspaceTarget(data,rows,screen){
 const h=screen.workspaceHeight
 if(!Number.isFinite(h)||h<400||!['click','point'].includes(data.action)||data.x/screen.width<.18)return false
 const tabs=/^(Layout|Modeling|Sculpting|UV Editing|Texture Paint|Shading|Animation|Rendering|Compositing|布局|建模|雕刻|着色|动画|渲染|合成)$/
 const y=data.y*h/screen.height
 if(!tabs.test(data.label)||y<38||y>58)return false
 const siblings=rows.filter(r=>tabs.test(r.text)&&Math.abs(r.y*h-y)<5&&r.x>=.18)
 return new Set(siblings.map(r=>r.text)).size>=3
}
function localPlan(command,rows,screen,mode){
 if(!command)return null
 let data
 if(command.scroll){
   data={action:'scroll',direction:command.scroll,label:command.scroll==='up'?'向上滚动':'向下滚动',x:Math.floor(screen.width*.5),y:Math.floor(screen.height*.52),reason:'将在所选窗口内滚动一小段。'}
 }else{
   if(command.labels){
    const marks=command.labels.map(text=>localPlan({text},rows,screen,'guide'))
    if(marks.every(p=>p?.action==='point'))return {...marks[0],marks,reason:'已按顺序标出 '+marks.map(p=>p.label).join('、')+'。'}
    return {action:'answer',reason:'有位置无法唯一确定，请分开指定按钮原文。',local:true}
   }
   let found=rows.filter(r=>clean(r.text)===command.text)
   if(!found.length)return null
   if(found.length!==1)return {action:'answer',reason:'窗口里有多个同名目标，请补充所在位置。',local:true}
   const target=found[0]
   data={action:command.type?'type':command.click?'click':'point',label:target.text,text:command.type,reason:'已在窗口中找到「'+target.text+'」。',x:Math.round(target.x*screen.width),y:Math.round(target.y*screen.height)}
 }
 return {...parsePlan(JSON.stringify(data),mode,screen,undefined,workspaceTarget(data,rows,screen)),local:true}
}
module.exports={intent,localPlan,clean}
