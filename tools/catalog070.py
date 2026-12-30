"""Build Tavi's local index from public package, usage and command documentation.
No package read from the directory is executed. Names alone never grant tool access.
"""
import json,os,re,sys,unicodedata,collections,glob,hashlib
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1])
S=Path('build/source')
def get(k):return json.loads((S/k).read_text())
def dump(f,d):Path(f).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
def norm(v):return re.sub('[^a-z0-9\u4e00-\u9fff]','',unicodedata.normalize('NFKC',str(v)).lower())
def safe(v):return bool(re.fullmatch('[A-Za-z0-9][A-Za-z0-9+_.-]{0,60}',v or ''))
apps={x['token']:x for x in get('apps.json') if not (x.get('disabled') or x.get('deprecated'))}
ranks=get('ranks.json');rates=get('f.json')
cmds={t['name']:next((s['os'] for s in t['targets'] if s['language']=='en' and s['os'] in ['common','osx','windows','linux']),None) for t in get('tldr3.json')['commands']}
repos=collections.defaultdict(list)
for line in (S/'mcp-all.md').read_text().splitlines():
 m=re.match(r'^[-*] \[[^]]+\]\((https://github.com/([\w.-]+)/([\w.-]+))[\)/]',line)
 if not m:continue
 url,org,name=m.groups()
 root=re.sub('^(?:mcp-server-|mcp-|server-mcp-)|(?:-mcp-server|-mcp|_mcp_server|_mcp)$','',name,flags=re.I)
 if root!=name and len(norm(root))>=4:repos[norm(root)].append(url)
d={};aliases=set()
def add(i,name,cat,source,**meta):
 if i in d:return d[i]
 if norm(name) in aliases or not safe(i) or not name.strip():return
 aliases.add(norm(name))
 d[i]=dict(id=i,name=name,group=cat,source=source,**meta)
 return d[i]
def category(s):
 s=s.lower()
 for k,v in [('影音设计','video|audio|media|graphic|music|photo|image|camera|color|drawing|design|modeling|painting|screenshot|recording|animation|capture'),('沟通协作','chat|messag|meet|conference|messenger|communication|collaborat|social|mail|calendar'),('办公效率','office|markdown|text editor|document|note|writing|productivity|pdf|reading|task|word process|presentation|organize|clipboard|knowledge'),('浏览与网络','browser|web surfing|download|sync|network|cloud storage'),('开发与数据','database|developer|code|programm|terminal|sql|debug|container|develop|language|ide |version control|api client')]:
  if re.search(v,s):return k
 return '实用工具'
def cli(t):return 'https://github.com/tldr-pages/tldr/blob/main/pages/'+cmds[t]+'/'+t+'.md'
m='https://www.capcut.cn/pc/features/open-platform/'
add('jianying','剪映专业版','影音设计',m,adapter='jianying-mcp',mcp=m,app='capcut',notes='11.9.1+ · 需安装并登录剪映专业版')
add('douyin','抖音','沟通协作','https://developer.open-douyin.com/',cli='douyin-open-cli',cliSource='https://lf3-cdn-tos.draftstatic.com/obj/ies-hotsoon-draft/microapp/86028a46-aa98-44d8-96eb-7b6add11cbe9.html',version='1.0.12',notes='官方 CLI · 提供登录、收藏作品查询、作品与文本查询。账户操作需先授权。')
add('photoshop','Adobe Photoshop','影音设计','https://developer.adobe.com/photoshop/uxp/2022/scripting/',app='photoshop',notes='官方 UXP 脚本 · 可选窗口协助')
for n,t in [('ffmpeg','FFmpeg'),('ffprobe','ffprobe')]:
 if n=='ffprobe':continue
 add(n,t,'影音设计','https://ffmpeg.org/',cli=n,cliSource='https://ffmpeg.org/ffmpeg.html',formula=n,notes='视频转码 · ffprobe 媒体检查')
def builtin(i,name,cat,key,typ='mcp',note=''):
 info=presets[key]
 u='https://www.npmjs.com/package/'+info[0]
 r=d.get(i) or add(i,name,cat,u)
 if not r:raise Exception(name)
 r.update(adapter=key,notes=note)
 if typ=='mcp':r['mcp']=u
 else:r.update(cli=key,cliSource=u)
presets=json.load(open('app/bundled.json'))
before=[
 ('google-chrome','Google Chrome','浏览与网络','chrome-devtools-mcp','mcp','独立浏览器会话 · 开发者工具'),
 ('notion','Notion','办公效率','notion-mcp-server','mcp','需绑定 Notion 工作区'),
 ('feishu','飞书','沟通协作','lark-mcp','mcp','需配置飞书开放平台应用'),
 ('playwright','Playwright','开发与数据','playwright-mcp','mcp','隔离的浏览器自动化'),
 ('supabase','Supabase','开发与数据','mcp-server-supabase','mcp','需 Supabase 令牌'),

 ('sentry','Sentry','开发与数据','sentry-mcp','mcp','需绑定 Sentry'),
 ('context7','Context7','开发与数据','context7-mcp','mcp','查询技术文档'),
 ('sequential-thinking','Sequential Thinking','实用工具','mcp-server-sequential-thinking','mcp','本机分步记录与复核'),
 ('prettier','Prettier','开发与数据','prettier','cli','格式化文本与 JSON'),
 ('svgo','SVGO','影音设计','svgo','cli','优化 SVG 文件')]
for p in before:builtin(*p)
add('stripe','Stripe','开发与数据','https://docs.stripe.com/mcp',mcp='https://docs.stripe.com/mcp',notes='官方远程服务 · 需授权')
d['playwright'].update(cli='playwright-cli',cliSource='https://www.npmjs.com/package/@playwright/cli')
d['google-chrome'].update(cli='chrome-devtools',cliSource='https://www.npmjs.com/package/chrome-devtools-mcp')
appMap={'google-chrome':'chrome','microsoft-edge':'edge','firefox':'firefox','wps-office':'wps','wpsoffice-cn':'wps','zoom':'zoom','wechat':'wechat','wecom':'work','dingtalk':'ding','qq':'qq','blender':'blender','notion':'notion','obsidian':'obsidian','feishu':'lark','slack':'slack','telegram':'telegram','chatgpt':'chatgpt','microsoft-word':'word','microsoft-excel':'excel','microsoft-powerpoint':'ppt'}
zh={'wechat':'微信','wecom':'企业微信','dingtalk':'钉钉','feishu':'飞书','qq':'QQ','tencent-meeting':'腾讯会议','microsoft-edge':'Microsoft Edge','wps-office':'WPS Office','baidunetdisk':'百度网盘','neteasemusic':'网易云音乐','bilibili':'哔哩哔哩','qqmusic':'QQ 音乐','youku':'优酷','alipan':'阿里云盘','sogouinput':'搜狗输入法','wechatwork':'企业微信','jianyingpro':'剪映专业版'}
exclude=r'(?i)exploit|password crack|credential|brute.force|forensic|penetration test|port scan|pentest|reconnaissance|malware|web fuzz|offensive|antivirus|password manager|vulnerability|crypto.currency|malicious|password recovery|hacker|packet sniff|injection attack|reverse engineer|game cheat|porn|adult video'
rank={v['cask']:v for v in ranks['items']}
for i in list(zh)+list(appMap)+['figma','blender','adobe-creative-cloud','capcut','obs-studio','visual-studio-code','vlc']+list(rank):
 if len([x for x in d.values() if x.get('cask')])>=570:break
 if i not in apps or not safe(i) or i.startswith(('font-','temurin','corretto','adoptopenjdk','zulu','graalvm','liberica','microsoft-openjdk')):continue
 a=apps[i];desc=a.get('desc') or '';title=zh.get(i) or a['name'][0]
 if re.search(exclude,desc) or i in ['wechatwork','jianyingpro','jianying','douyin','adobe-photoshop','lark','1password-cli','codex-cli']:continue
 artifacts=a['artifacts']
 commands=[v.get('target','').split('/')[-1] for v in artifacts if v.get('binary') or v.get('command_wrapper')]
 commands=[t for t in commands if safe(t) and not re.search('credential|helper|uninstall',t)]
 names=[x['target'].split('/')[-1] for x in artifacts if x.get('app') and x.get('target','').endswith('.app')]
 if not commands and not names:continue
 url='https://formulae.brew.sh/cask/'+i
 r=d.get(i) or add(i,title,category(desc),url)
 if not r:continue
 r.update(cask=i,version=a['version'],rank=rank.get(i,{}).get('number'),source=url)
 if names:r.update(bundle=names[0])
 if i in appMap:r['app']=appMap[i]
 if i=='figma':r['group']='影音设计'
 if i=='visual-studio-code':r['group']='开发与数据'
 if commands:
  t=next((t for t in commands if norm(t)==norm(i) or t in ['soffice','docker','code','gcloud','blender','adb','flutter']),commands[0])
  r.update(cli=t,cliSource=url)
 if i=='blender':r.update(group='影音设计',cli='blender',cliSource='https://docs.blender.org/manual/en/latest/advanced/command_line/render.html',notes='支持后台渲染与 Python 脚本')
if Path(S/'brew.json').exists():brew={x['name']:x for x in get('brew.json') if not (x.get('disabled') or x.get('deprecated'))}
else:brew={}
for x in rates['items']:
 i=x['formula']
 if not safe(i) or i not in cmds or not cmds[i] or i in d or (brew and i not in brew):continue
 desc=brew.get(i,{}).get('desc') or ''
 if re.search(exclude,desc) or i in 'nmap wireshark hydra sqlmap aircrack-ng masscan john hashcat frida nikto gobuster ffuf dirb nuclei metasploit mitmproxy tcpdump netcat socat burp binwalk sshpass rustscan radare2'.split():continue
 if sum('formula' in r for r in d.values())>=270:break
 add(i,i,'命令行工具','https://formulae.brew.sh/formula/'+i,cli=i,cliSource=cli(i),formula=i,rank=x['number'],version=brew.get(i,{}).get('versions',{}).get('stable',''))
for i,r in d.items():
 if not r.get('mcp'):
  for k in [i,r['name']]:
   found=repos.get(norm(k))
   if found and i not in ['make','comet','clipy','dolphin','just','codex','claude','chatgpt','wireshark-app','homebrew-app','claude-code']:
    r['mcp']=found[0];r['candidate']=True;break
for i,m in [('blender','https://github.com/ahujasid/blender-mcp'),('gh','https://github.com/github/github-mcp-server'),('figma','https://developers.figma.com/docs/figma-mcp-server/'),('docker-desktop','https://docs.docker.com/ai/mcp-catalog-and-toolkit/'),('visual-studio-code','https://code.visualstudio.com/docs/copilot/customization/mcp-servers')]:
 if i in d:
  if i in ['visual-studio-code','docker-desktop']:d[i].update(notes='MCP 客户端 · 可连接外部工具',client=m);continue
  d[i].update(mcp=m,candidate=i=='blender')
if 'github' in d:d['github']['candidate']=False
for r in d.values():
 if r.get('cli') and not r.get('notes'):r['notes']='命令行 · '+r['cli']
order='jianying blender google-chrome douyin feishu notion ffmpeg photoshop figma wechat wpsoffice-cn visual-studio-code playwright prettier svgo'.split()
rows=sorted(d.values(),key=lambda r:order.index(r['id']) if r['id'] in order else len(order))
assert len(rows)>=500 and len({norm(r['name']) for r in rows})==len(rows)
dump('app/software.json',rows)
import csv
with open('build/qa/软件接入清单.csv','w',encoding='utf-8-sig') as f:
 w=csv.writer(f);w.writerow(['软件','分组','CLI 命令（未收录不代表没有）','命令证据','MCP 类型','MCP 来源','默认工具','软件来源','统计期末'])
 for r in rows:w.writerow([r['name'],r['group'],r.get('cli','未核实'),r.get('cliSource'),('社区匹配待核实' if r.get('candidate') else '已收录') if r.get('mcp') else '未核实',r.get('mcp'),r.get('adapter') or ('douyin-open-cli' if r['id']=='douyin' else ''),r['source'],ranks['end_date']])
print(len(rows),{k:sum(bool(r.get(k)) for r in rows) for k in ['cli','mcp','adapter','cask','formula','candidate','bundle']},'mcp and cli',sum(bool(r.get('cli') and r.get('mcp')) for r in rows))
print([r['id'] for r in rows if r.get('candidate')])
