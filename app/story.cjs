'use strict'
// Public titles stay in the source caption. The shot list is an original proposal,
// never a description of frames we have not seen.
function basketball(){
 return [
  ['手里只留一颗球，球场先不入镜','这球进没进，先别告诉我。看防守人脚下。'],
  ['俯拍半场，鞋尖朝两个方向摆','只剩三秒，你会自己投，还是传到底角？'],
  ['同一机位跳切两次起步','同一条突破路线，慢半拍会怎样？'],
  ['边线固定广角，找两人演一次挡拆','先看拿球的人，记住他从哪边走。'],
  ['重拍同一回合，低机位跟防守脚步','再看一次，这回只盯防守人的第一步。'],
  ['把两次起步并排，停在脚跟离地的一帧','停在这里。现在你会往哪边传？'],
  ['定格在出手前，保留球场环境声','你选的那条路线，空当在哪里？']
 ]
}
function publicOutline(topic){
 if(/篮球|灌篮|三分球|扣篮|\b(?:nba|cba)\b/i.test(topic))return basketball()
 if(/入门|教程|教学|技巧|实操|怎么|指南/.test(topic))return [
  ['先展示成品，再切回空白工作区','把这个结果拆开，第一步比想象中小。'],
  ['在第一处选择前停住','到这里，你会先改哪个选项？'],
  ['录屏从初始状态完整做一次','不跳步，看看从零开始要点几次。'],
  ['展示准备好的最小样例，隐藏私人信息','只留一个例子，先看看起点。'],
  ['放大关键操作，做完停两秒','这一步做完，先看哪里发生了变化。'],
  ['把结果和初始状态并排，标出差异','对比这两边，你能找到刚才改动的地方吗？'],
  ['切回成品，保留关键选项','换一份自己的样例，你会从哪一步开始？']
 ]
 return [
  ['先拍结果的局部，再拉远揭开全貌','把画面拉远，你刚才猜对了吗？'],
  ['给两种选择编号，停一秒','两个版本，你的第一眼投给哪一个？'],
  ['锁住机位，只改一个条件','我们只改一处，看看有多大区别。'],
  ['实拍主题对象，固定机位记录初始状态','先记住这个画面，尤其是最靠近你的地方。'],
  ['同一机位拍第二种状态，保留过程','现在只换一个条件，其他都保留。'],
  ['分屏回放，画圈标出实际差别','再看一次，哪一处最明显？'],
  ['定格两种状态，同步亮出编号','如果只能选一个，你会留下哪个？']
 ]
}
function camera(feature){
 if(/电脑|笔记本/.test(feature))return '从包口俯拍，放入电脑再取出'
 if(/侧|快取/.test(feature))return '侧面近拍，一只手取出常用物品'
 if(/行李|拉杆/.test(feature))return '从背面拍套上行李箱拉杆，再拉动一步'
 if(/防水|防泼/.test(feature))return '近拍面料和标签，使用条件按标注说明'
 if(/轻|重量/.test(feature))return '全景拍秤归零，再拍放上实物后的读数'
 if(/容量|收纳/.test(feature))return '俯拍摊开的物品，逐件装入并合上'
 if(/材质|面料|纹理/.test(feature))return '侧光近拍，转动实物展示表面纹理'
 return '先拍使用动作，再切到对应细节'
}
function productOutline(name,features){
 if(!features.length)return publicOutline(name)
 const first=features[0],last=features.at(-1)
 return [
  ['先拍日常使用的麻烦，再切到实物','挑'+name+'，我会先试「'+first+'」这一项。'],
  ['只露出使用动作，暂时不展示全貌','如果每天都要用，「'+last+'」对你重要吗？'],
  ['固定镜头，完整拍一次操作','「'+first+'」实际用起来怎样？这一遍不快进。'],
  ...features.map(f=>[camera(f),f]),
  ['拉远到完整使用场景，停两秒','换成你的使用习惯，最想先试哪一项？']
 ]
}
function storyboard(q,value){
 const video=q.kind==='video'
 const parts=video?[value.replace(/\s+/gu,' ').trim().slice(0,150)]:value.split(/[|｜\n]/).map(s=>s.trim().slice(0,98)).filter(Boolean)
 if(!parts[0])throw Error('没有找到可以整理的文字。')
 const name=parts[0],features=parts.slice(1,5)
 const items=video?publicOutline(q.value):productOutline(name,features)
 const labels=['反差开场','问题开场','实测开场']
 const rows=items.map(([scene,line],i)=>{
  const close=i===items.length-1,start=3+(i-3)*5
  return [labels[i]||(close?'收尾':'镜头 '+(i-2)),i<3?'0–3 秒':start+'–'+(start+(close?3:5))+' 秒',scene,line]
 })
 return {title:video?'B 站选题手卡':'拍摄提案',summary:name+' · 三个开场任选其一',
  cols:['段落','时长','镜头','口播参考'],rows,
  note:video?'依据公开搜索标题拟稿，未观看视频。'+(q.source||''):('请实拍核对卖点，不确定的内容不要用于发布。'+(parts.length>5?'只选用了前 4 个卖点。':''))}
}
module.exports={storyboard}
