"""Download pinned dependencies without running npm lifecycle scripts."""
import concurrent.futures,subprocess,json,hashlib,base64,tarfile,os,sys
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1])
base=Path('build/vendor')
base.mkdir(parents=True,exist_ok=True)
el='45.8.2'
sha={'darwin-x64':'5f24b6b10fdc4c40ca1ff4927cc4f7f29a3743f63230a4970d10c282f5b8ab2f','darwin-arm64':'4b70082b29acbb746d1a0d4f20290ca7f988f2c07a29a2082b2b3b88bac79b1e','win32-x64':'995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3'}
def get(url,path=None):
    c=['/usr/bin/curl','-q','-fsSL','--proto','=https','--max-time','420','--retry','4','--retry-all-errors','--connect-timeout','15',url]
    if not path:return subprocess.check_output(c)
    if not path.is_file():
        subprocess.check_call(c+['-o',str(path)+'.part'])
        os.replace(str(path)+'.part',path)
def one(n):
    if n in sha:
        name='electron-v'+el+'-'+n+'.zip'
        p=base/name
        url=('https://npmmirror.com/mirrors/electron/' if os.getenv('LINGDROP_CN')=='1' else 'https://github.com/electron/electron/releases/download/v')
        get(url+el+'/'+name,p)
        assert hashlib.sha256(p.read_bytes()).hexdigest()==sha[n],name
    elif n=='speech':
        domain=os.getenv('LINGDROP_MODELS','https://huggingface.co').rstrip('/')
        assert domain in ('https://hf-mirror.com','https://huggingface.co')
        source=domain+'/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/main/'
        asr=Path('build/asr')
        asr.mkdir(parents=True,exist_ok=True)
        files={'model.int8.onnx':'c71f0ce00bec95b07744e116345e33d8cbbe08cef896382cf907bf4b51a2cd51','tokens.txt':'f449eb28dc567533d7fa59be34e2abca8784f771850c78a47fb731a31429a1dc','test_wavs/zh.wav':'b77f1794fe374a0ba1ee1dc458bfaf9349496cbbfc32780c50ba3c5a7ad8e373','LICENSE':'221c6df10b0931a5629adad671ea48fb7747e034c414b6d2bfa275bc3dd4ea17','README.md':'763991a00edaea534ab36bf1b7cf89e61e911666dcfabbba71f91f9f7c593a63'}
        for item,digest in files.items():
            dest=asr/Path(item).name
            get(source+item,dest)
            assert hashlib.sha256(dest.read_bytes()).hexdigest()==digest,item
    else:
        ver={'npm':'11.8.0','@infimind-next/ai-hive-mcp':'0.6.2','lucide-static':'1.96.0'}.get(n,'2.0.4')
        meta=json.loads(get('https://registry.npmjs.org/'+n.replace('/','%2f')+'/'+ver))
        folder=Path('build/installer') if n=='npm' else base/Path(n).name
        p=base/(folder.name+'.tgz')
        dist=meta['dist']
        if n=='npm':assert dist['integrity']=='sha512-n19sJeW+RGKdkHo8SCc5xhSwkKhQUFfZaFzSc+EsYXLjSqIV0tl72aDYQVuzVvfrbysGwdaQsNLNy58J10EBSQ=='
        assert dist['tarball'].startswith('https://registry.npmjs.org/')
        get(dist['tarball'],p)
        assert 'sha512-'+base64.b64encode(hashlib.sha512(p.read_bytes()).digest()).decode()==dist['integrity']
        with tarfile.open(p) as tar:
            for t in tar:
                rel=Path(t.name)
                if rel.is_absolute() or '..' in rel.parts or not t.isfile(): continue
                out=folder/Path(*rel.parts[1:])
                out.parent.mkdir(parents=True,exist_ok=True)
                out.write_bytes(tar.extractfile(t).read())
    print('verified',n,flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
    jobs=[pool.submit(one,n) for n in (sys.argv[1:] or ['npm','darwin-x64','sherpa-onnx-node','lucide-static','speech','sherpa-onnx-darwin-x64','sherpa-onnx-win-x64','sherpa-onnx-darwin-arm64','win32-x64','darwin-arm64'])]
    for job in concurrent.futures.as_completed(jobs):
        if job.exception():print(str(job.exception()),flush=True)
    if any(job.exception() for job in jobs):sys.exit(1)
