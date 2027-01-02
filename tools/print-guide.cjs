// Requires Playwright, Chrome and a Chinese system font.
const {chromium}=require('playwright')
const {execFileSync}=require('node:child_process')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const page=await browser.newPage()
  await page.emulateMedia({media:'print'})
  await page.setContent(execFileSync('python3',[path.join(__dirname,'print-guide.py')],{encoding:'utf8',maxBuffer:5e6}))
  const spaces=await page.evaluate(async()=>{
   await document.fonts.ready
   return [...document.querySelectorAll('section')].map(s=>{
    const box=x=>s.querySelector(x).getBoundingClientRect()
    return Math.round(s.getBoundingClientRect().bottom-45-box('footer').height-box('main').bottom)
   })
  })
  console.log('Vertical clearance in CSS pixels',spaces)
  if(spaces.some(n=>n<-1))throw Error('Page overflow')
  await page.pdf({path:path.resolve(__dirname,'../website/assets/Qing-1.2.3-Guide-zh-CN.pdf'),printBackground:true,preferCSSPageSize:true,tagged:true,outline:true})
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
