"""Generate the website's full ZIP and 4 MiB block digests from the checked packages."""
from pathlib import Path
from hashlib import sha256
import sys,json
root=Path(__file__).resolve().parents[1]
version=json.loads((root/'app/package.json').read_text())['version']
stage=Path(sys.argv[1])
sums={name:checksum for checksum,name in (line.split('  ',1) for line in (stage/'SHA256SUMS.txt').read_text().splitlines())}
data={}
size=4*1024*1024
for arch in ['darwin-arm64','darwin-x64','win32-x64']:
    f=stage/f'Qing-{version}-{arch}.zip'
    blocks=[]
    full=sha256()
    with f.open('rb') as source:
        while block:=source.read(size):
            full.update(block)
            blocks.append(sha256(block).hexdigest())
    assert full.hexdigest()==sums[f.name]
    data[arch]=dict(bytes=f.stat().st_size,sha256=full.hexdigest(),blockSize=size,blocks=blocks)
(root/f'tools/releases/{version}.json').write_text(json.dumps(data,indent=2)+'\n')
