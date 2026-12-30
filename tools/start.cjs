// Start a development checkout on macOS. This uses the standard local profile.
const path=require('node:path'),fs=require('node:fs'),cp=require('node:child_process')
process.chdir(path.resolve(__dirname,'..'))
if(process.platform!=='darwin')throw Error('Use a Windows release ZIP or package the Windows target from a Mac.')
const arch='darwin-'+process.arch
const target='build/raw/'+arch
const exe=target+'/Electron.app/Contents/MacOS/Electron'
if(!fs.existsSync(exe)){
 fs.mkdirSync(target,{recursive:true})
 cp.execFileSync('ditto',['-xk','build/vendor/electron-v45.8.2-'+arch+'.zip',target])
}
const d='build/runtime'
fs.mkdirSync(d,{recursive:true})
const links={'Window':'../native/Agent-'+process.arch,speech:'../asr',installer:'../installer','sherpa-onnx-node':'../vendor/sherpa-onnx-node'}
links['sherpa-onnx-'+arch]='../vendor/sherpa-onnx-'+arch
for(const [name,src] of Object.entries(links))if(!fs.existsSync(d+'/'+name))fs.symlinkSync(src,d+'/'+name)
cp.spawn(exe,['app'],{stdio:'inherit'}).on('exit',code=>process.exit(code??1))
