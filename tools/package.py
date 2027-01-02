from pathlib import Path
import tempfile,os,shutil,struct,sys,plistlib,hashlib,subprocess,zipfile
os.chdir(Path(__file__).resolve().parents[1])
B=Path("build")
V=B/'vendor'
D=Path(os.environ.get('QING_STAGE','dist-122'))
D.mkdir(exist_ok=True)
def cp(src,dst):
    if dst.exists():raise FileExistsError(str(dst))
    subprocess.run(['ditto',str(src),str(dst)],check=True)
def icons():
    d=b''
    for key,s in [('icp4',16),('icp5',32),('ic07',128),('ic08',256),('ic09',512),('ic10',1024),('ic11',32),('ic12',64),('ic13',256),('ic14',512)]:
        img=(B/'light.iconset'/('icon_%sx%s.png'%(s,s) if s not in [64,1024] else 'icon_%sx%s@2x.png'%(s//2,s//2))).read_bytes()
        d+=key.encode()+struct.pack('>I',8+len(img))+img
    (B/'light.icns').write_bytes(b'icns'+struct.pack('>I',len(d)+8)+d)
def sign(p):
    subprocess.run(['codesign','--force','--sign','-','--timestamp=none',str(p)],check=True,capture_output=True)
def pack(arch):
    win=arch.startswith('win32')
    cpu=arch.split('-')[1]
    raw=B/'raw'/arch
    if not raw.exists():
        raw.mkdir(parents=True)
        z=V/('electron-v45.8.2-'+arch+'.zip')
        if win:
            with zipfile.ZipFile(z) as arc:arc.extractall(raw)
        else:subprocess.run(['ditto','-xk',str(z),str(raw)],check=True)
    out=D/('Qing-Windows-x64' if win else '轻点-'+('Intel' if cpu=='x64' else 'Apple芯片')+'.app')
    realout=out
    if not win:
        stage=tempfile.TemporaryDirectory(prefix='lingdrop-build-')
        out=Path(stage.name)/out.name
    if not out.exists():
        cp(raw if win else raw/'Electron.app',out)
    if win:
        if (out/'electron.exe').exists():(out/'electron.exe').rename(out/'Qing.exe')
        subprocess.run(["node","tools/windows-brand.mjs",str(out/"Qing.exe"),"1.2.2"],check=True)
        resources=out/'resources'
    else:
        root=out/'Contents';resources=root/'Resources'
        info=plistlib.loads((root/'Info.plist').read_bytes())
        (root/'MacOS'/'Electron').rename(root/'MacOS'/'Qing')
        info.update(CFBundleExecutable='Qing',CFBundleName='轻点',CFBundleDisplayName='轻点',CFBundleIdentifier='cn.lingdrop.desktop',CFBundleShortVersionString='1.2.2',CFBundleVersion="1220",LSMinimumSystemVersion='14.0',NSMicrophoneUsageDescription='普通输入在本机转写。授权后，实时对话和实况语音发往你绑定的 AI-HIVE 账号。',NSScreenCaptureUsageDescription='只看选定窗口。授权后，通过你绑定的 AI-HIVE 账号分析所选窗口画面。',NSHumanReadableCopyright='Qing · 轻点')
        for k in ['NSCameraUsageDescription','NSBluetoothAlwaysUsageDescription','NSAppleEventsUsageDescription']:info.pop(k,None)
        (root/'Info.plist').write_bytes(plistlib.dumps(info))
        shutil.copy2(B/'light.icns',resources/'electron.icns')
        for n in ['LICENSE','LICENSES.chromium.html']:shutil.copy2(raw/n,resources/n)
    (resources/'default_app.asar').unlink(missing_ok=True)
    engine=resources/'engine'
    engine.mkdir(exist_ok=True)
    if win:
        (engine/'Window.ps1').write_bytes(b'\xef\xbb\xbf'+Path('native/Window.ps1').read_bytes())
    else:
        shutil.copy2(B/'native'/('Agent-'+cpu),engine/'Window')
        sign(engine/'Window')
    for n in ['sherpa-onnx-node','sherpa-onnx-'+('win-x64' if win else arch)]:
        if not (engine/n).exists():shutil.copytree(V/n,engine/n)
    (engine/'speech').mkdir(exist_ok=True)
    for n in ['LICENSE','README.md','tokens.txt','model.int8.onnx']:
        if not (engine/'speech'/n).exists():shutil.copy2(B/'asr'/n,engine/'speech'/n)
    assert hashlib.sha256((engine/'speech'/'model.int8.onnx').read_bytes()).hexdigest()=='c71f0ce00bec95b07744e116345e33d8cbbe08cef896382cf907bf4b51a2cd51'
    dest=resources/'app';dest.mkdir(exist_ok=True)
    shutil.copytree(B/'installer',engine/'installer',ignore=shutil.ignore_patterns('.bin','.DS_Store','npmrc','tests'))
    for f in Path('app').iterdir():
        if f.is_file() and f.suffix in ['.png','.webp','.js','.cjs','.json','.css','.html','.txt'] and not f.name.startswith('.'):shutil.copy2(f,dest/f.name)
    shutil.copytree('app/readers',dest/'readers')
    shutil.copytree('app/licenses',dest/'licenses',dirs_exist_ok=True)
    if not win:
        for f in engine.rglob('*'):
            if f.suffix in ('.node','.dylib'): sign(f)
        for appdir in [out]+list((out/'Contents/Frameworks').glob('*')):
            subprocess.run(['xattr','-d','com.apple.FinderInfo',str(appdir)],capture_output=True)
        subprocess.run(['codesign','--force','--deep','--sign','-','--timestamp=none',str(out)],check=True)
        subprocess.run(['codesign','--verify','--strict','--deep',str(out)],check=True)
    if '--zip' in sys.argv:
        zipfile_path=D/('Qing-1.2.2-'+arch+'.zip')
        if win:
            with zipfile.ZipFile(zipfile_path,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=3) as z:
                for f in out.rglob('*'):
                    if f.is_file():z.write(f,f.relative_to(D))
        else:subprocess.run(['ditto','-c','-k','--zlibCompressionLevel','2','--sequesterRsrc','--keepParent',str(out),str(zipfile_path)],check=True)
        if not win:
            from zip_utf8 import ensure_utf8
            ensure_utf8(zipfile_path)
    if not win:
        subprocess.run(['ditto','--norsrc',str(out),str(realout)],check=True)
        for appdir in [realout]+list((realout/'Contents/Frameworks').glob('*')):
            subprocess.run(['xattr','-d','com.apple.FinderInfo',str(appdir)],capture_output=True)
        # The clean staging copy passed strict verification above. Synced folders can add FinderInfo after copying.
        subprocess.run(['codesign','--verify','--deep',str(realout)],check=True)
        stage.cleanup()
    print(realout,flush=True)
icons()
targets=[platform for platform in ['darwin-x64','darwin-arm64','win32-x64'] if platform in sys.argv]
if os.environ.get('QING_PARALLEL_PACK')=='1':
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max_workers=3) as pool: list(pool.map(pack,targets))
else:
    for platform in targets:pack(platform)
