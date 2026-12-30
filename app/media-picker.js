
'use strict'
;(()=>{
 const anchor=$('model'),exit=$('exitArt'),opts=$('mediaOptions')
 const artIcon=kind=>kind==='video'?'clapperboard':'picture-art'
 const text=kind=>kind==='video'?'视频':'图片'
 const clean=name=>name.replace(/\s*文生视频(?:模型)?$/u,'')
 const prettyPrice=n=>(n/1000000).toFixed(6).replace(/\.?0+$/,'')||'0'
 const quotes=new Map()
 let current=null,revision=0
 const params=()=>Object.fromEntries((current?.fields||[]).map((f,i)=>[f.key,f.options[Number($('artField'+i).value)].value]))
 function clear(){
   revision++;current=null
   opts.replaceChildren();opts.hidden=true
   modal._brief=null
 }
 window.exitArt=(redraw=true)=>{
   clear()
   if(redraw){sync();task.focus()}
 }
 window.artActive=()=>!!current
 window.artHint=()=>{
   if(!current||phase)return
   $('hint').dataset.intent='media'
   $('hint').textContent=window.Intake?.has()?'确认上传素材后核价 · 提交前核对蜂蜜用量':'只发送创作描述和参数 · 确认蜂蜜用量后才生成'
   $('send').title='先核价'
   $('send').setAttribute('aria-label','先核价')
 }
 window.renderArt=()=>{
   if(current&&mode!=='ask')clear()
   anchor.hidden=mode!=='ask'
   anchor.disabled=!!phase||!!recording
   anchor.title=current?'切换创作模型':'选择图片或视频模型'
   anchor.innerHTML=icon(artIcon(current?.kind))+'<span>'+H(current?clean(current.name):'图片 / 视频')+'</span>'+icon('chevron-down')
   anchor.classList.toggle('selected',!!current)
   exit.hidden=!current
   exit.innerHTML=icon('x')+'退出创作'
   $('inputWrap').classList.toggle('inArt',!!current)
   if(current&&!recording&&!phase){
     task.placeholder=current.kind==='image'?'描述你想画的场景、风格和细节…':'描述主体、动作和镜头运动…'
     $('send').innerHTML=icon('arrow-right')
   }
   window.artHint()
 }
 function select(model){
   current=model;revision++
   opts.hidden=!model.fields.length
   opts.innerHTML=model.fields.map((f,i)=>{
     const options=f.options.map((o,k)=>`<option value="${k}" ${o.value===f.value?'selected':''}>${H(o.label)}</option>`).join('')
     return `<label><span>${H(f.label)}</span><select id="artField${i}" aria-label="${H(f.label)}">${options}</select>${icon('chevron-down')}</label>`
   }).join('')
   sync();task.focus()
 }
 function fitMenu(){
   if(!modal.open||!$('mediaCatalog'))return
   const pos=anchor.getBoundingClientRect()
   const w=Math.min(378,innerWidth-24)
   const up=pos.top-22,down=innerHeight-pos.bottom-22
   const above=up>=Math.min(380,down)
   const h=Math.max(190,Math.min(406,above?up:down,innerHeight-24))
   const top=above?pos.top-8-h:pos.bottom+8
   modal.style.setProperty('--catalog-left',Math.max(12,Math.min(pos.left-3,innerWidth-w-12))+'px')
   modal.style.setProperty('--catalog-top',Math.max(12,Math.min(top,innerHeight-h-12))+'px')
   modal.style.setProperty('--catalog-height',h+'px')
 }
 addEventListener('resize',fitMenu)
 modal.addEventListener('pointerdown',e=>{
   if(e.target!==modal||!$('mediaCatalog'))return
   const r=modal.getBoundingClientRect()
   if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)modal.close()
 })
 modal.addEventListener('close',()=>{
   if(!modal.open)anchor.setAttribute('aria-expanded','false')
 })
 const norm=v=>v.normalize('NFKC').toLowerCase().replace(/[\s_.-]/gu,'')
 function glyph(m){
   const family=/seedance|seedream/i.test(m.name)?'seed':/gpt/i.test(m.name)?'gpt':/banana|gemini/i.test(m.name)?'nano':/wan/i.test(m.name)?'wan':m.kind
   const ic=({seed:'petal-art',gpt:'sparkles',nano:'star-art',wan:'waves-art'})[family]||artIcon(m.kind)
   return '<i class="artLogo '+family+'">'+icon(ic)+'</i>'
 }
 window.openArt=async preferred=>{
   if(isCompact)await call('compact',false)
   if(!profile.connected.api||profile.provider!=='api')return dialog('连接 AI-HIVE API','<p>图片和视频创作需要绑定 AI-HIVE 的 API 密钥。选择模型免费，提交前会先显示预计蜂蜜用量。</p>'+btn('settings','前往绑定','link-2','primary'))
   if(attached||plan||liveRoute)return notify('先移除已选择的窗口或结束当前操作，再开始创作。')
   if(mode!=='ask'||phase||recording)return
   const version=revision
   const items={},errors={},loading=new Set()
   let tab=preferred||current?.kind||'image',choosing=false
   dialog('图片和视频模型',`<div id="mediaCatalog">
    <label class="mediaFind">${icon('search')}<input id="artSearch" type="search" autofocus autocomplete="off" placeholder="搜索图片或视频模型" aria-label="搜索图片或视频模型"></label>
    <div id="artTabs"><button data-tab="image">${icon(artIcon('image'))}图片</button><button data-tab="video">${icon(artIcon('video'))}视频</button><span>AI-HIVE</span></div>
    <div id="artChoices" aria-label="可选模型"></div>
    <div id="artStatus" role="status"></div></div>`)
   const box=$('mediaCatalog'),search=$('artSearch'),list=$('artChoices'),status=$('artStatus')
   const valid=()=>modal.open&&box.isConnected&&version===revision
   anchor.setAttribute('aria-expanded','true')
   fitMenu();search.focus()
   const active=()=>norm(search.value)?[tab,tab==='video'?'image':'video']:[tab]
   function paint(){
     if(!valid()||choosing)return
     const needle=norm(search.value),groups=active()
     for(const b of box.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(!needle&&b.dataset.tab===tab))
     const found=groups.flatMap(k=>items[k]||[]).filter(m=>norm(m.name+' '+m.id+' '+text(m.kind)).includes(needle))
     const busy=groups.some(k=>loading.has(k))
     const failed=groups.find(k=>errors[k])
     list.innerHTML=found.map(m=>{
       const isCurrent=current?.id===m.id
       const q=quotes.get(m.id)
       const subtitle=q?.expires>Date.now()?'上次核价 '+prettyPrice(q.micros)+' 蜂蜜':m.reference?'参考图片或视频':window.Intake?.has()?'选择后检查素材兼容性':'文字生成'+text(m.kind)
       return `<button class="artChoice" data-pick="${H(m.id)}" aria-pressed="${isCurrent}">
       ${glyph(m)}<span><b>${H(clean(m.name))}</b><small>${H(subtitle)}</small></span>
       ${isCurrent?icon('check'):'<i class="artType">'+text(m.kind)+'</i>'}</button>`
     }).join('')||'<p>'+(busy?'正在读取模型…':failed?H(errors[failed]):needle?'没有找到匹配的图片或视频模型。':'当前账号没有匹配的'+text(tab)+'模型。')+'</p>'
     status.innerHTML=failed?btn('','重新读取'+text(failed),'refresh-cw','link',failed).replace('data-do=""','data-retry="1"'):
       busy?'正在从 AI-HIVE 获取模型…':'共 '+found.length+' 个模型 · 生成前先核价'
   }
   async function load(kind){
     if(loading.has(kind)||items[kind]||errors[kind])return
     loading.add(kind);paint()
     try{items[kind]=await call('studioCatalog',kind==='video'&&window.Intake?.has()?'reference':kind)}
     catch(e){errors[kind]=e.message}
     finally{loading.delete(kind);paint()}
   }
   function update(){for(const k of active())load(k);paint();list.scrollTop=0}
   search.oninput=update
   box.onclick=async e=>{
     const b=e.target.closest('button')
     if(!b||!valid()||choosing)return
     if(b.dataset.tab){tab=b.dataset.tab;search.value='';update();search.focus();return}
     if(b.dataset.retry){delete errors[b.dataset.id];update();return}
     if(!b.dataset.pick)return
     const row=active().flatMap(k=>items[k]||[]).find(x=>x.id===b.dataset.pick)
     if(!row)return
     if(current?.id===row.id){modal.close();task.focus();return}
     choosing=true;box.classList.add('readingModel');status.textContent='正在读取 '+clean(row.name)+' 的可用参数…'
     try{
       const model=await call('studioDetail',{id:row.id,kind:row.kind})
       if(!valid())return
       modal.close();select(model)
     }catch(e){if(valid()){choosing=false;box.classList.remove('readingModel');status.textContent=e.message}}
   }
   box.onkeydown=e=>{
     if(e.isComposing||choosing)return
     const rows=Array.from(list.querySelectorAll('button')),n=rows.indexOf(document.activeElement)
     if(e.key==='Enter'&&e.target===search){e.preventDefault();rows[0]?.click();return}
     if(!['ArrowDown','ArrowUp'].includes(e.key)||!rows.length)return
     e.preventDefault()
     if(n===0&&e.key==='ArrowUp')search.focus()
     else rows[n<0?(e.key==='ArrowDown'?0:rows.length-1):(n+(e.key==='ArrowDown'?1:-1))%rows.length].focus()
   }
   update()
 }
 window.matchesArt=q=>current&&q.batch===window.Intake?.version()&&q.rev===revision&&q.idModel===current.id&&task.value.trim()===q.prompt&&JSON.stringify(q.params)===JSON.stringify(params())
 window.quoteArt=async approved=>{
   if(!current||phase||recording||modal.open)return
   if(attached||mode!=='ask')return notify('请先结束窗口操作，再开始创作。')
   const prompt=task.value.trim()
   if(!prompt||prompt.length>3000){notify('请输入 1 到 3000 字的创作描述。');task.focus();return}
   if(Intake.has()){
     if(current.kind==='video'&&!current.reference)return notify('请重新打开图片 / 视频菜单，选择参考生视频模型。')
     if(approved!==Intake.version())return Intake.review(prompt,true)
   }else if(current.reference)return notify('请先添加参考素材，或选择文生视频模型。')
   const data={prompt,batch:Intake.version(),idModel:current.id,kind:current.kind,params:params(),rev:revision}
   const name=current.name
   dialog('核对生成费用','<p id="quoteWait">正在向 AI-HIVE 核价，尚未提交生成…</p>')
   const node=$('quoteWait')
   try{
     const references=Intake.has()?await Intake.refs(approved):[]
     if(!node.isConnected||!modal.open||!window.matchesArt(data))return
     const r=await call('studioQuote',{prompt,references,id:current.id,kind:current.kind,params:data.params})
     if(!node.isConnected||!modal.open||!window.matchesArt(data))return
     if(r.modelId!==data.idModel||r.kind!==data.kind)throw Error('型号已变化，请重新核价。')
     quotes.set(current.id,{micros:r.micros,expires:r.expires})
     dialog('确认生成'+text(r.kind),`<p class="artReview">${H(name)}　${H(r.settings.join(' · '))}</p><p class="notice briefReview">${H(prompt)}</p><h3>预计预留 ${prettyPrice(r.micros)} 蜂蜜</h3>
       <p>本次报价 5 分钟内有效，最终费用以 AI-HIVE 结算为准。关闭窗口不会取消已提交的云端任务。</p>
       <div class="between">${btn('reviseMedia','返回修改')}${btn('commitMedia','确认并提交','check','primary',r.id)}</div>`)
     modal._brief={...data,id:r.id}
   }catch(e){if(node.isConnected&&modal.open){node.textContent=e.message;node.insertAdjacentHTML('afterend',btn('reviseMedia','返回修改'))}}
 }
 window.light.on(name=>{
   if(name==='account'||name==='reset'){if(modal.open&&$('mediaCatalog'))modal.close();clear()}
   if(name==='account')quotes.clear()
   if(name==='compact'&&current)window.exitArt()
 })
})()
