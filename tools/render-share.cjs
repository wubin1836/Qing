// Optional art build on macOS. Run with Playwright and Chrome available.
// Both previews use the project's existing mascot at its original proportions.
'use strict'
const {chromium}=require('playwright')
const path=require('node:path')
const fs=require('node:fs')
const root=path.join(__dirname,'../website/assets')
const mascot=fs.readFileSync(path.join(root,'qing.png')).toString('base64')
const html=en=>{
 const t=(a,b)=>en?b:a
 const bars=[9,19,32,22,38,27,14,31,24,10].map(h=>'<i style="height:'+h+'px"></i>').join('')
 return `<!doctype html><html lang="${t('zh-CN','en')}"><meta charset="utf-8"><style>
 *{box-sizing:border-box}body{margin:0;color:#101f40;font-family:"Helvetica Neue","PingFang SC",sans-serif;-webkit-font-smoothing:antialiased;background:radial-gradient(ellipse 55% 105% at 80% 93%,#a6c4ff 0%,#dce9ff99 56%,transparent 89%),linear-gradient(115deg,#fff 10%,#f1f6ff 58%,#dceaff);width:1280px;height:640px;overflow:hidden}
 .stage{position:relative;width:100%;height:100%;overflow:hidden}
 .orbit{position:absolute;border:1.5px solid #ffffffbe;border-radius:50%;width:710px;height:710px;right:-65px;top:-2px;box-shadow:0 0 0 75px #ffffff16,0 0 0 76px #ffffff7a,0 0 0 146px #ffffff12,0 0 0 147px #ffffff6b}
 .halo{position:absolute;top:474px;right:130px;width:320px;height:62px;background:#3457b12e;filter:blur(17px);border-radius:100%}
 img{position:absolute;right:53px;top:39px;width:475px;height:475px;filter:drop-shadow(0 16px 12px #4b68a11c)}
 .voice{position:absolute;right:70px;bottom:66px;width:432px;background:#ffffffed;padding:22px 20px;display:flex;align-items:center;gap:17px;border-radius:27px;box-shadow:0 18px 43px #33559921,0 2px 5px #33559912}
 .wave{display:flex;align-items:center;gap:3px;background:#2158f5;border-radius:42px;flex:none;width:64px;height:64px;justify-content:center}.wave i{display:block;width:2px;border-radius:5px;background:white}
 .voice span{display:block;font-size:18px;font-weight:550;color:#536990}.voice b{display:block;font-size:${t(24,21)}px;line-height:1.34;margin-top:4px;letter-spacing:-.02em}
 main{position:absolute;top:78px;left:77px}
 .label{display:flex;gap:13px;color:#1d54d6;font-size:24px;letter-spacing:.015em;font-weight:620;align-items:center}
 .label:before{content:'';background:#255df1;width:14px;height:14px;border-radius:50%;box-shadow:0 0 0 6px #e1ecff}
 h1{font-weight:740;letter-spacing:-.06em;margin:52px 0 26px -5px;font-size:112px;line-height:1.07}h1 em{font-style:normal;color:#2158ed;font-weight:680;letter-spacing:-.055em}
 h2{font-size:${t(54,53)}px;font-weight:630;letter-spacing:-.037em;line-height:1.27;margin:0}
 p{font-size:${t(27,26)}px;letter-spacing:-.012em;color:#4d6281;margin:20px 0 0;line-height:1.4}
 .foot{position:absolute;bottom:72px;left:77px;font-size:23px;color:#294361;font-weight:520;letter-spacing:.005em}
 .foot span{height:18px;width:1px;display:inline-block;vertical-align:-1px;background:#7891b8;margin:0 16px}
 </style><div class="stage"><div class="orbit"></div><div class="halo"></div>
 <img src="data:image/png;base64,${mascot}" alt="">
 <main><div class="label">${t('开源中文桌面助手','OPEN SOURCE DESKTOP AGENT')}</div>
 <h1>${t('轻点 <em>Qing</em>','Qing <em>轻点</em>')}</h1>
 <h2>${t('边聊边做，随时改口。','Talk. Act. Interrupt.')}</h2>
 <p>${t('轻轻一点，让工作生活轻松一点。','Control one window with your voice in Mandarin.')}</p></main>
 <div class="voice"><div class="wave">${bars}</div><div><span>${t('实时对话','Live voice · Mandarin')}</span><b>${t('停一下，改成向上滚动。','Wait, scroll up instead.')}</b></div></div>
 <div class="foot">macOS + Windows<span></span>MCP · CLI · Computer Use</div></div></html>`
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const page=await browser.newPage({viewport:{width:1280,height:640}})
  for(const lang of ['zh','en']){
   await page.setContent(html(lang==='en'))
   await page.evaluate(async()=>{await document.fonts.ready;await document.images[0].decode()})
   const data=await page.screenshot({path:path.join(root,'qing-share-'+lang+'.png')})
   if(data.length>=1000000)throw Error('Preview exceeds the size limit')
  }
 }finally{await browser.close()}
})()
