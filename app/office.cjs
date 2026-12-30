'use strict'
const {crc32}=require('node:zlib')
// Small uncompressed OPC containers. All entry names and relationships are fixed.
// User text exists only as escaped XML text, never as a formula, link or macro.
function archive(parts){
 const data=[],entries=[]
 let pos=0,total=0
 for(const [path,content] of Object.entries(parts)){
  const name=Buffer.from(path),body=Buffer.from('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+content)
  const h=Buffer.alloc(30)
  h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(33,12)
  h.writeUInt32LE(crc32(body),14);h.writeUInt32LE(body.length,18);h.writeUInt32LE(body.length,22);h.writeUInt16LE(name.length,26)
  const c=Buffer.alloc(46)
  c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);h.copy(c,6,4,30);c.writeUInt32LE(pos,42)
  data.push(h,name,body);entries.push(c,name)
  pos+=h.length+name.length+body.length;total+=c.length+name.length
 }
 const end=Buffer.alloc(22)
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length/2,8);end.writeUInt16LE(entries.length/2,10)
 end.writeUInt32LE(total,12);end.writeUInt32LE(pos,16)
 return Buffer.concat([...data,...entries,end])
}
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
function links(...refs){
 return `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${refs.map(([kind,path],i)=>`<Relationship Id="rId${i+1}" Type="${rel}/${kind}" Target="${path}"/>`).join('')}</Relationships>`
}
function types(pairs){
 return `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${Object.entries(pairs).map(([p,t])=>`<Override PartName="/${p}" ContentType="application/vnd.openxmlformats-officedocument.${t}+xml"/>`).join('')}</Types>`
}
function documentBytes(req){
 if(req.kind==='text')return Buffer.from(req.text+'\n')
 if(req.kind==='board')return Buffer.from(require('./insights.cjs').dashboard(req.report,req.stem))
 if(req.kind==='doc')return archive({
  '[Content_Types].xml':types({'word/document.xml':'wordprocessingml.document.main'}),
  '_rels/.rels':links(['officeDocument','word/document.xml']),
  'word/document.xml':`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${req.text.split('\n').map((line,i)=>`<w:p><w:r><w:rPr><w:b w:val="${i===0?1:0}"/><w:color w:val="${i===0?'1947AD':'23304B'}"/><w:sz w:val="${i===0?34:24}"/></w:rPr><w:t xml:space="preserve">${esc(line)}</w:t></w:r></w:p>`).join('')}<w:sectPr/></w:body></w:document>`
 })
 if(req.kind!=='sheet'||!req.report&&!Number.isFinite(Number(req.value)))throw Error('计算结果无效')
 const text=(ref,v,s=0)=>`<c r="${ref}" t="inlineStr" s="${s}"><is><t>${esc(v)}</t></is></c>`
 return archive({
  '[Content_Types].xml':types({'xl/workbook.xml':'spreadsheetml.sheet.main','xl/worksheets/sheet1.xml':'spreadsheetml.worksheet','xl/styles.xml':'spreadsheetml.styles'}),
  '_rels/.rels':links(['officeDocument','xl/workbook.xml']),
  'xl/workbook.xml':`<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="计算结果" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  'xl/_rels/workbook.xml.rels':links(['worksheet','worksheets/sheet1.xml'],['styles','styles.xml']),
  'xl/styles.xml':`<styleSheet xmlns="${ns}"><fonts count="3"><font><sz val="12"/><color rgb="FF23304B"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/></font><font><b/><sz val="17"/><color rgb="FF2350CA"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF203056"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3">${[0,1,2].map(i=>`<xf numFmtId="0" fontId="${i}" fillId="${i===1?2:0}" borderId="0" xfId="0" applyAlignment="1" applyFill="1" applyFont="1"><alignment vertical="center" horizontal="center"/></xf>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  'xl/worksheets/sheet1.xml':req.report?grid(req.report,text):`<worksheet xmlns="${ns}"><cols><col min="1" max="1" width="36" customWidth="1"/><col min="2" max="2" width="25" customWidth="1"/></cols><sheetData><row r="1" ht="28" customHeight="1">${text('A1','算式',1)}${text('B1','计算结果',1)}</row><row r="2" ht="36" customHeight="1">${text('A2',req.label)}<c r="B2" s="2"><v>${Number(req.value)}</v></c></row></sheetData></worksheet>`
 })
}
function grid(report,text){
 const rows=[report.cols,...report.rows]
 const cols=report.cols.map((_,i)=>{
   const max=Math.max(...rows.map(row=>String(row[i]).replace(/[^\x00-\x7f]/g,'aa').length))
   return '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.min(70,Math.max(21,max+6))+'" customWidth="1"/>'
 }).join('')
 const body=rows.map((row,i)=>'<row r="'+(i+1)+'" ht="'+(i?30:34)+'" customHeight="1">'+row.map((v,j)=>{
  const ref=String.fromCharCode(65+j)+(i+1)
  return typeof v==='number'&&Number.isFinite(v)?'<c r="'+ref+'" s="'+(j===row.length-1?2:0)+'"><v>'+v+'</v></c>':text(ref,v,i?0:1)
 }).join('')+'</row>').join('')
 return '<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+cols+'</cols><sheetData>'+body+'</sheetData><autoFilter ref="A1:'+String.fromCharCode(64+report.cols.length)+rows.length+'"/></worksheet>'
}
module.exports={documentBytes}
