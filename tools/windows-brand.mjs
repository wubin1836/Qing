// Packaging only. Install the pinned build dependencies with npm ci in tools/.
import {NtExecutable,NtExecutableResource} from 'pe-library'
import {Resource,Data} from 'resedit'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [, ,file,version]=process.argv
const exe=NtExecutable.from(readFileSync(file),{ignoreCert:true})
const resources=NtExecutableResource.from(exe)
const groups=Resource.IconGroupEntry.fromEntries(resources.entries)
assert.ok(groups.length)
const icons=[16,32,64,128,256].map(n=>new Data.RawIconItem(readFileSync('build/light.iconset/icon_'+(n===64?'32x32@2x':n+'x'+n)+'.png'),n,n,32))
for(const {id,lang} of groups) Resource.IconGroupEntry.replaceIconsForResource(resources.entries,id,lang,icons)
for(const vi of Resource.VersionInfo.fromEntries(resources.entries)){
 vi.setFileVersion(...version.split('.').map(Number),0,1033)
 vi.setProductVersion(...version.split('.').map(Number),0,1033)
 vi.setStringValues({lang:1033,codepage:1200},{FileDescription:'轻点 Qing',ProductName:'Qing',InternalName:'Qing',OriginalFilename:'Qing.exe',CompanyName:'Qing'})
 vi.outputToResourceEntries(resources.entries)
}
resources.outputResource(exe)
const out=Buffer.from(exe.generate())
for(const icon of icons)assert.ok(out.includes(Buffer.from(icon.bin)))
writeFileSync(file,out)
