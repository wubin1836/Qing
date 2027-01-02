"""Create a bounded data-only delta for official Qing archives. Never extract or execute a ZIP."""
from pathlib import Path
from hashlib import sha256
import argparse,gzip,json,struct,zipfile
ROOT=Path(__file__).resolve().parents[1]
PLATFORMS=('darwin-arm64','darwin-x64','win32-x64')

def payload(raw,info):
    i=info.header_offset
    n,e=struct.unpack_from('<HH',raw,i+26)
    return i+30+n+e

def delta(source,target,existing,current):
    old,new=source.read_bytes(),target.read_bytes()
    assert sha256(old).hexdigest()==existing['sha256']
    assert sha256(new).hexdigest()==current['sha256']
    stream=bytearray(b'QDP1')
    cursor=0
    with zipfile.ZipFile(source) as a,zipfile.ZipFile(target) as b:
        for item in sorted(b.infolist(),key=lambda f:f.header_offset):
            n=item.compress_size
            other=a.NameToInfo.get(item.filename)
            if not other or n<256:continue
            src=payload(old,other)
            pos=payload(new,item)
            # Version resources can change near the end of a large executable.
            # Reuse only the identical prefix of the actual compressed bytes.
            cap=min(n,other.compress_size)
            n=0
            while n<cap:
                end=min(n+65536,cap)
                if old[src+n:src+end]!=new[pos+n:pos+end]:break
                n=end
            if n<256:continue
            assert pos>=cursor and src+n<=len(old)
            stream.extend(struct.pack('<III',pos-cursor,src,n))
            stream.extend(new[cursor:pos])
            cursor=pos+n
    stream.extend(struct.pack('<III',len(new)-cursor,0,0))
    stream.extend(new[cursor:])
    # Decode independently and compare every emitted byte before release.
    p=4
    checksum=sha256()
    while True:
        literal,offset,n=struct.unpack_from('<III',stream,p)
        p+=12
        checksum.update(stream[p:p+literal])
        p+=literal
        if not n:break
        checksum.update(old[offset:offset+n])
    assert p==len(stream) and checksum.hexdigest()==current['sha256']
    return gzip.compress(stream,compresslevel=7,mtime=0),len(stream)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('previous')
    ap.add_argument('base',type=Path)
    ap.add_argument('new',type=Path)
    ap.add_argument('--extra',action='store_true',help='also support an older release')
    args=ap.parse_args()
    ver=json.loads((ROOT/'app/package.json').read_text())['version']
    assert all(v.isdigit() for v in args.previous.split('.')) and args.previous!=ver
    releases=ROOT/'tools/releases'
    prior=json.loads((releases/(args.previous+'.json')).read_text())
    targets=json.loads((releases/(ver+'.json')).read_text())
    summary={}
    for arch in PLATFORMS:
        src=args.base/f'Qing-{args.previous}-{arch}.zip'
        dst=args.new/f'Qing-{ver}-{arch}.zip'
        data,expanded=delta(src,dst,prior[arch],targets[arch])
        assert 16<=expanded<=32*1024*1024
        name=f'Qing-{args.previous}-to-{ver}-{arch}.qpatch'
        (args.new/name).write_bytes(data)
        summary[arch]=dict(name=name,bytes=len(data),expanded=expanded,sha256=sha256(data).hexdigest())
        print(arch,src.stat().st_size,dst.stat().st_size,len(data),expanded,round(dst.stat().st_size/len(data),1),flush=True)
    name=ver+('.from-'+args.previous if args.extra else '')+'.upgrade.json'
    (releases/name).write_text(json.dumps(dict(previous=args.previous,updates=summary),indent=2)+'\n')
if __name__=='__main__':main()
