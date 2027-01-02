// Validate published commands against the actual desktop parser. No microphone,
// window permission or remote model is used by this test.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {command}=require('../app/live-drive.cjs')
const {harmless}=require('../app/live.cjs')
const site=path.resolve(__dirname,'../website')
const sandbox={window:{}}
require('node:vm').runInNewContext(fs.readFileSync(path.join(site,'assets/command-parser.js'),'utf8'),sandbox)
const expected=['数据','数据,筛选','下一页','预览,down','down,down,down','up','up,up','stop','搜索框=蓝色兔子','suggest','question','question']
for(const locale of ['','en/']){
 const page=fs.readFileSync(path.join(site,locale+'guides/voice-commands/index.html'),'utf8')
 const rows=[...page.matchAll(/<section data-voice="(\w+)"[^>]*>(.*?)<h3 lang="zh-CN">([^<]*)<\/h3>/gs)]
 assert.equal(rows.length,expected.length)
 let recordings=0
 rows.forEach(([,group,header,phrase],i)=>{
  const operation=command(phrase)
  assert.equal(JSON.stringify(sandbox.window.qingCommand(phrase)),JSON.stringify(operation),phrase)
  const effects=!operation?'question':operation.stop?'stop':operation.steps.map(s=>!s?'suggest':s.type?s.text+'='+s.type:s.scroll||s.text).join(',')
  assert.equal(effects,expected[i],phrase)
  if(group==='click'){
   for(const step of operation.steps.filter(s=>s.click)){
    const row={x:.3,y:.2,text:step.text},p={...row,local:true,label:row.text,action:'click'}
    assert(harmless(p,[row],true))
    assert(!harmless(p,[row,row],true))
   }
  }
  const link=header.match(/href="([^"]+)\?t=(\d+)#player"/)
  if(!link)return
  recordings++
  const dest=fs.readFileSync(path.join(site,link[1],'index.html'),'utf8')
  assert(dest.includes('data-seek="'+link[2]+'"'))
  const sub=dest.match(/\/assets\/(qing-\d+-\d+)-(?:en|zh)\.vtt/)[1]
  const cues=fs.readFileSync(path.join(site,'assets',sub+'-zh.vtt'),'utf8')
  assert(cues.includes(phrase))
 })
 assert.equal(recordings,5)
}
console.log('12 Mandarin phrases in both languages match the desktop parser, 5 timestamps and captions verified')
