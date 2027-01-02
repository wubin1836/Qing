from pathlib import Path
from zipfile import ZipFile
from hashlib import sha256
import sys,os,tempfile,subprocess,re,concurrent.futures,json,plistlib
os.chdir(Path(__file__).resolve().parents[1])
secrets=[b'sk-api-',b'sk-mcp-',b'sk-ws-']
stage=Path(os.environ.get('QING_STAGE','dist-121'))
version=json.loads(Path('app/package.json').read_text())['version']
assert version=='1.2.1'
for key in ['AI_HIVE_API_KEY','AI_HIVE_MCP_KEY']:
    if len(os.getenv(key,''))>7:secrets.append(os.environ[key].encode())
def one(platform):
    mac=platform.startswith('darwin')
    folder='轻点-Intel.app' if platform=='darwin-x64' else ('轻点-Apple芯片.app' if mac else 'Qing-Windows-x64')
    archive=stage/('Qing-1.2.1-'+platform+'.zip')
    root=folder+('/Contents/Resources/' if mac else '/resources/')
    with ZipFile(archive) as z:
        names=z.namelist()
        assert all(not n.startswith('/') and '..' not in Path(n).parts for n in names)
        assert len(names)==len(set(names))
        expected={root+f.as_posix() for f in Path('app').rglob('*') if f.is_file()}
        actual={n for n in names if n.startswith(root+'app/') and not n.endswith('/')}
        assert expected==actual, sorted(actual.symmetric_difference(expected))[:8]
        for f in Path('app').rglob('*'):
            if f.is_file():
                n=root+f.as_posix()
                assert z.read(n)==f.read_bytes(),n
        if mac:
            info=plistlib.loads(z.read(folder+'/Contents/Info.plist'))
            assert info['CFBundleShortVersionString']==version and info['CFBundleVersion']=='1210'
            assert z.read(folder+"/Contents/Resources/electron.icns")==Path("build/light.icns").read_bytes()
            unpack=tempfile.TemporaryDirectory()
            subprocess.run(['ditto','-xk',str(archive),unpack.name],check=True)
            subprocess.run(['codesign','--verify','--deep',unpack.name+'/'+folder],check=True)
            for f in ['Contents/MacOS/Qing','Contents/Resources/engine/Window']:
                arches=subprocess.check_output(['lipo','-archs',unpack.name+'/'+folder+'/'+f]).decode().split()
                assert ('arm64' if 'arm64' in platform else 'x86_64') in arches
            unpack.cleanup()
        else:
            assert ('Qing-Windows-x64/Qing.exe' in names and root+'engine/Window.ps1' in names)
            native=z.read(root+'engine/Window.ps1')
            assert native==b'\xef\xbb\xbf'+Path('native/Window.ps1').read_bytes()
            assert native.count(b'public static class Win {')==1 and native.count(b'Add-Type -TypeDefinition')==1
            exe=z.read('Qing-Windows-x64/Qing.exe')
            offset=int.from_bytes(exe[60:64],'little')
            assert exe[offset:offset+6]==b'PE\x00\x00\x64\x86'
            assert Path("build/light.iconset/icon_256x256.png").read_bytes() in exe
        assert not [n for n in names if Path(n).name in ('.env','profile.json','zh.wav','probe.png') or '/tests/' in n]
        model=root+'engine/speech/model.int8.onnx'
        assert z.getinfo(model).file_size==239233841
        # Read all compressed streams to EOF for CRC and scan across chunk boundaries.
        for n in names:
            if n.endswith('/'):continue
            with z.open(n) as raw:
                tail=b''
                while True:
                    block=raw.read(1024*1024)
                    if not block:break
                    for k in secrets:assert k not in tail+block,'private material detected'
                    if secrets:tail=block[-max(len(k) for k in secrets):]
    print(platform,'OK',len(names),'entries',archive.stat().st_size,'bytes',flush=True)
    return sha256(archive.read_bytes()).hexdigest()+'  '+archive.name
plats=['darwin-x64','darwin-arm64','win32-x64']
with concurrent.futures.ThreadPoolExecutor(3) as pool:
    checks=list(pool.map(one,sys.argv[1:] or plats))
if len(checks)==3:(stage/'SHA256SUMS.txt').write_text('\n'.join(checks)+'\n')
