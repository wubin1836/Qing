'use strict'
;(()=>{
 let studioEpoch=0,settingsRevision=0
 const label=k=>k==='image'?'生成图片':'生成视频'
 window.paintStudio=()=>{
  window.renderArt?.()
  $('creative').hidden=mode!=='ask'||!!window.artActive?.()
  $('record').setAttribute('aria-label',$('record').title)
  $('record').classList.toggle('decoding',!recording&&/转写/.test(phase))
  if(recording)$('record').innerHTML='<span class="waves">'+Array(5).fill('<i></i>').join('')+'</span>'
 }
 async function memory(p){
  const epoch=++settingsRevision
  const v=await call('memory',p)
  if(epoch!==settingsRevision)return
  const data=v.recent.slice(-4).reverse().map(e=>H(e[1])).join(' · ')||'还没有记录'
  dialog('我的记忆',`<p>我是轻点 Qing，默认用中文回答。问一问给答案，指给我由你逐步确认，帮我做按授权操作。记忆不会赋予我额外权限。</p>
   <div class="memo"><h4>长期偏好</h4><div class="memoFields"><label>称呼<input id="nickname" value="${H(v.name)}" maxlength="14" placeholder="怎么称呼你？"></label><label>回答风格<select id="writing"><option value="">跟随当前问题</option>${v.styles.map(s=>'<option '+(s===v.style?'selected':'')+'>'+H(s)+'</option>').join('')}</select></label></div>
   <label class="memoMore">你的工作<input id="myRole" value="${H(v.role)}" maxlength="80" placeholder="例如，独立设计师"></label>
   <label class="memoMore">希望我记住<input id="myPreference" value="${H(v.preference)}" maxlength="80" placeholder="例如，方案里要有时间预估"></label>
   <small>按账户保存在本机 Markdown。也可以直接说「请记住我是设计师」。请勿输入敏感信息。</small>
   <p>${v.habits.slice(0,5).map(([k,n])=>H(k)+' × '+n).join('　')||'说「以后叫我小林，回答风格先给结论」试试。'}</p>
   ${v.suggestion&&v.style!==v.suggestion?btn('useStyle','经常精简草稿，试试简明扼要','sparkles','link'):''}
   <h4>短期记忆 · ${v.recent.length} / 32</h4><p>${data}</p><small>只使用近七天的摘要。压缩会清空明细，保留偏好与累计次数。</small>
   <label class="toggle"><input id="collect" type="checkbox" ${v.enabled?'checked':''}>记录偏好和编辑反馈</label>
   <label class="toggle"><input id="personal" type="checkbox" ${v.share?'checked':''}>问一问时将以上四项偏好发送给 AI-HIVE</label></div>
   <div class="row memoActions">${btn('folderMemory','查看文件','','link')}${btn('compressMemory','压缩','','link')}${btn('clearMemory','清空','','link')}<div class="spacer"></div>${btn('saveMemory','保存偏好','check','primary')}</div>`)
  $('collect').onchange=()=>{if(!$('collect').checked)$('personal').checked=false;$('personal').disabled=!$('collect').checked}
  $('collect').onchange()
 }
 async function check(token,box,epoch){
  if(epoch!==studioEpoch||!box.isConnected)return
  try{
   const r=await call('studioCheck',token)
   if(epoch!==studioEpoch||!box.isConnected)return
   if(r.done){box.innerHTML=r.failed?'生成未完成，请在 AI-HIVE 查看原因和结算。':btn('openMedia','在浏览器查看作品','external-link','primary',token);return}
   box.textContent='正在生成，切换任务后可在 AI-HIVE 查看。'
   if(Date.now()-Number(box.dataset.born)<1200000){setTimeout(()=>check(token,box,epoch),Math.max(5000,r.wait||0));return}
  }catch(e){box.textContent=e.message}
  box.insertAdjacentHTML('beforeend',btn('checkMedia','查询原任务','refresh-cw','secondary',token))
 }
 window.studioAction=async(k,id,b)=>{
  if(phase&&!['checkMedia','openMedia'].includes(k))return notify('请等当前任务完成。')
  if(k==='memory')return memory()
  if(k==='saveMemory'){
   await memory({action:'save',name:$('nickname').value,role:$('myRole').value,preference:$('myPreference').value,style:$('writing').value,enabled:$('collect').checked,share:$('personal').checked})
   modal.close();notify('已更新当前账户的偏好。');return
  }
  if(k==='useStyle'){$('writing').value='简明扼要';return}
  if(k==='folderMemory')return call('memory',{action:'folder'})
  if(k==='clearMemory'||k==='compressMemory')return dialog(k==='clearMemory'?'清空本账户的记忆？':'压缩短期记忆？','<p>'+(k==='clearMemory'?'会移除个人偏好及使用记录，并关闭云端个性化。':'清空短期明细，保留长期偏好和各项累计次数。')+' 已保存的任务记录单独管理。</p>'+btn('memory','返回')+' '+btn('doMemory','确认','','danger',k==='clearMemory'?'clear':'compress'))
  if(k==='doMemory')return memory({action:id})
  if(k==='models'||k==='createKind')return window.openArt(k==='createKind'?id:null)
  if(k==='exitArt')return window.exitArt()
  if(k==='reviseMedia'){modal.close();task.focus();return}
  if(k==='commitMedia'){
   const epoch=studioEpoch,seq=sequence,data=modal._brief
   if(!data||data.id!==id||!window.matchesArt(data))return notify('描述或参数已改变，请重新核价。')
   modal._brief=null
   b.disabled=true;b.textContent='提交中…'
   let r
   try{r=await call('studioCommit',id)}
   catch(e){
     if(epoch!==studioEpoch)return
     if(b.isConnected&&modal.open)b.textContent='未再次提交'
     return notify(e.message)
   }
   if(epoch!==studioEpoch)return
   if(b.isConnected&&modal.open)modal.close()
   if(seq!==sequence)return notify('创作任务已受理，请在 AI-HIVE 查看。')
   if(window.matchesArt(data)){task.value='';window.Intake?.clear();window.exitArt()}
   message(data.prompt,true)
   const result=r.name+' · '+label(r.kind)+' · 任务号 '+r.ref
   const msg=message(result);record(data.prompt,result)
   const box=document.createElement('div');box.className='mediaJob';box.dataset.born=Date.now();msg.appendChild(box)
   return check(r.token,box,epoch)
  }
  if(k==='openMedia')return call('studioOpen',id)
  if(k==='checkMedia'){b.disabled=true;return check(id,b.parentElement,studioEpoch)}
 }
 window.light.on((k,hasHistory)=>{
  if(k==='account'){
   clearTimeout(chatSave);activeThread=null;thread.replaceChildren();resetLocal()
   resetSaveState();studioEpoch++;settingsRevision++;historyEpoch++;history=[];historyReading=false;historyPending=!!hasHistory
   modal._brief=modal._payload=null
   if(historyPending)restoreHistory()
  }
  if(k==='memoryError')notify('未能更新记忆，请检查本机文件权限。')
 })
 document.addEventListener('change',e=>{
  if(!e.target.matches('.draftPane textarea'))return
  const el=e.target,n=el.value.length,old=el.defaultValue.length
  if(el.value!==el.defaultValue)call('edited',n<old*.85?'shorter':n>old*1.15?'longer':'edit').catch(()=>{})
 })
})()
