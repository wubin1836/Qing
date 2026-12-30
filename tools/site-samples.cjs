// Generate the example workbooks with the same exporter used by Qing.
const {documentBytes}=require('../app/office.cjs')
const fs=require('node:fs'),path=require('node:path')
const json=JSON.parse(fs.readFileSync(path.join(__dirname,'store-example.json'),'utf8'))
for(const [idx,locale] of ['zh','en'].entries()){
 const cols=json.headers[idx]
 const rows=json.metrics.map(({platform,name,previous,current,notes})=>[
  platform[idx],name[idx],previous,current,Number(((current/previous-1)*100).toFixed(2)),notes[idx]
 ])
 const artifact=documentBytes({kind:'sheet',report:{cols,rows}})
 fs.writeFileSync(path.join(__dirname,'../website/assets/shop-'+locale+'.xlsx'),artifact)
}
