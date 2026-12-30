
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'../../../app'),vendor=path.join(root,'readers')
fs.mkdirSync(vendor,{recursive:true})
for(const [src,t] of [['fflate/umd/index.js','zip.js'],['pdfjs-dist/build/pdf.min.mjs','pdf.js'],['pdfjs-dist/build/pdf.worker.min.mjs','pdf.worker.js']])fs.copyFileSync(path.join(__dirname,'node_modules',src),path.join(vendor,t))
for(const p of ['pdfjs-dist','fflate','parse5','entities','ipaddr.js'])fs.copyFileSync(path.join(__dirname,'node_modules',p,'LICENSE'),path.join(root,'licenses',p+'.txt'))
require('esbuild').buildSync({stdin:{contents:"export {parse} from 'parse5';export {default as ip} from 'ipaddr.js'",resolveDir:__dirname},bundle:true,minify:true,format:'cjs',platform:'node',target:'node22',outfile:path.join(root,'page-deps.cjs')})
