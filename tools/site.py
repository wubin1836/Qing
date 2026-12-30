"""Build the bilingual static pages. Run with python3 tools/site.py."""
from pathlib import Path
from html import escape
import json
base=Path(__file__).resolve().parents[1]
out=base/'website'
site='https://dive.infimind.com'
gh='https://github.com/wubin1836/Qing'
ver=json.loads((base/'app/package.json').read_text())['version']
def t(zh,en):return en if english else zh
def link(x):return ('/en' if english else '')+x
def icon(name):
 d={'arrow':'M5 19 19 5M5 5h14v14','down':'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5','next':'M3 12h18m-7-7 7 7-7 7','play':'M6 4v16l14-8z','menu':'M4 8h16M4 16h16','retry':'M4 5v6h6M4 11a8 8 0 1 1 2 7','globe':'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18M12 3q-8 9 0 18 8-9 0-18','check':'M4 12l5 5L20 6','plus':'M4 12h16M12 4v16','cli':'M4 6l6 6-6 6m9 0h7','mcp':'M4 15l9-9q5-5 8 1M2 10l7-7q4-3 7 1M8 17l10-10q3-3 4 1t-9 11l2 3','cursor':'M4 3l6 17 3-7 7-3L4 3ZM14 14l6 6'}[name]
 return f'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="{d}"/></svg>'
def brand():return f'<a class="brand" href="{link("/")}"><img src="/assets/brand.webp" width="32" height="32" alt="">轻点 <b>Qing</b></a>'
def page(path,title,desc,content,home=False):
 lang=t('zh-CN','en')
 url=site+link(path)
 other=path if english else '/en'+path
 data={'@context':'https://schema.org','@type':'SoftwareApplication' if home else 'WebPage','name':'轻点 Qing' if home else title,'url':url,'description':desc,'inLanguage':lang}
 if home:data.update(operatingSystem='macOS 14+, Windows x64',applicationCategory='ProductivityApplication',softwareVersion=ver,offers={'@type':'Offer','price':0,'priceCurrency':'CNY'},downloadUrl=gh+'/releases/tag/v'+ver,codeRepository=gh,license=gh+'/blob/main/LICENSE')
 html=f'''<!DOCTYPE html>
<html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)}</title><meta name="description" content="{escape(desc)}"><link rel="canonical" href="{url}">
<link rel="alternate" hreflang="zh-CN" href="{site+path}"><link rel="alternate" hreflang="en" href="{site+'/en'+path}"><link rel="alternate" hreflang="x-default" href="{site+path}">
<meta property="og:type" content="website"><meta property="og:title" content="{escape(title)}"><meta property="og:url" content="{url}"><meta property="og:description" content="{escape(desc)}"><meta property="og:image" content="{site}/assets/plus.png">
<meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/assets/brand.webp"><link rel="stylesheet" href="/assets/qing.css">
<script type="application/ld+json">{json.dumps(data,ensure_ascii=False)}</script><script defer src="/assets/qing.js"></script></head>
<body><header><nav>{brand()}<div id="links"><a href="{link('/')}#demo">{t('接管案例','In action')}</a><a href="{link('/')}#system">{t('工作原理','How it works')}</a><a href="{link('/')}#rpa">{t('对比 RPA','vs RPA')}</a><a href="{link('/guides/')}">{t('使用指南','Guides')}</a></div>
<div class="end"><a class="lang" href="{other}">{icon('globe')}{t('EN','中文')}</a><a href="{gh}">GitHub {icon('arrow')}</a><a class="dark" href="{link('/')}#download">{t('下载','Download')}</a><button id="menu" aria-controls="links" aria-expanded="false" aria-label="{t('菜单','Menu')}">{icon('menu')}</button></div></nav></header>
<main>{content}</main><footer><div>{brand()}<a href="{gh}">GitHub {icon('arrow')}</a><a href="{gh}/releases">Releases</a><a href="{link('/guides/privacy/')}">{t('隐私说明','Privacy')}</a><a href="{gh}/issues">{t('反馈','Issues')}</a></div>
<p>{t('轻点由国内团队独立开发，与 OpenAI、《三角洲行动》 无隶属或合作关系。提及的商标归各自权利人所有。','Qing is independently developed in China and unaffiliated with OpenAI or Delta Force. Trademarks belong to their owners.')}</p></footer></body></html>'''
 f=out/link(path).lstrip('/')/'index.html'
 f.parent.mkdir(parents=True,exist_ok=True);f.write_text(html)
 urls.append(url)
def demo():
 shots=['https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2507950/ss_6921b0b2af4a531ee67ec7c46260da4f572e6934.1920x1080.jpg?t=1797576480', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2507950/ss_77974f7b3602b89f690def79b8e0f45f741107e0.1920x1080.jpg?t=1797576480', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2507950/ss_234e46270b0363529a1c695ae0f2637969427000.1920x1080.jpg?t=1797576480']
 names=[t("行走","Movement"),t("瞄准","Aiming"),t("射击","Firing")]
 remote='https://store.steampowered.com/app/2507950/Delta_Force/'
 footage='https://www.bilibili.com/video/BV1X1421C7qJ/'
 labels=t('《三角洲行动》官方游戏画面','Official Delta Force screenshots')
 return f'''<section class="demo" id="demo" aria-label="{t('AI 接管案例','AI control example')}">
<div class="theater"><div class="case-nav"><div><img width="25" height="25" src="/assets/brand.webp" alt=""> <strong>{t('三角洲行动','Delta Force')}</strong><span>Windows　·　{t("官方游戏原图","Official game imagery")}</span></div>
<a href="{footage}" target="_blank" rel="noopener noreferrer">{icon("play")}{t("观看官方实机视频","Official gameplay")} {icon("arrow")}</a></div>
<div class="case-screen"><a class="fail" hidden href="{remote}">{t("打开官方图库查看原画面","View the original gallery")} ↗</a>
{''.join(f'<img class="still" alt="{labels} · {names[i]}" width="1920" height="1080" referrerpolicy="no-referrer" src="{url}" '+('fetchpriority="high"' if not i else 'hidden loading="lazy"')+'>' for i,url in enumerate(shots))}
</div>
<div class="case-bottom"><div><small>{t("Windows 用户实测反馈","Windows user report")}</small><h2>{t("你来定目标，AI 接管操作。","You authorize. AI takes control.")}</h2><p>{t("在 Windows 上，用户已用轻点完成游戏内的行走和射击。","A Windows user reports using Qing to move and fire in the game.")}</p></div>
<div class="stills" aria-label="{t('切换游戏原图','Switch screenshots')}">{''.join(f'<button data-shot="{i}" aria-pressed="{str(i==0).lower()}"><img referrerpolicy="no-referrer" src="{shots[i].replace(".1920x1080.",".600x338.")}" width="112" height="63" alt=""><span>{n}</span></button>' for i,n in enumerate(names))}</div></div>
</div><p class="caption">{t("画面来自","Images from")} <a href="{remote}" target="_blank" rel="noopener noreferrer">{t("《三角洲行动》Steam 官方商店页","the official Delta Force Steam page")} ↗</a>{t("，仅作场景说明。接管效果由 Windows 用户反馈，官方图片与视频不含轻点操作记录。请遵守游戏规则。",". Illustrative only. The reported Qing session was not recorded here. Follow the game rules.")}</p></section>'''
def home():
 archs=[('darwin-arm64',t('Apple 芯片','Apple silicon'),'296 MiB'),('darwin-x64','Intel','305 MiB'),('win32-x64','x64','331 MiB')]
 def download(a):return '/downloads/Qing-'+ver+'-'+a+'.zip'
 hero=f'''<div class="hero">
<a class="pill" href="{gh}/releases/tag/v{ver}"><i></i> Qing {ver}　·　{t("开源　永久免费","Open source　·　Free forever")} {icon("next")}</a>
<h1>{t('新一代国产 <span>Skydive</span>','A Chinese take on <span>Skydive</span>')}</h1>
<p>{t('轻点把 MCP、CLI 和软件控制放进一个对话框。<br>说出目标，授权后让 AI 直接接管操作。','MCP, CLI and desktop control in one conversation.<br>Describe the goal and authorize AI to take control.')}</p>
<div class="actions"><a class="primary" href="#download">{icon("down")}{t("免费下载轻点","Download Qing")}</a><a class="outline" href="{gh}">GitHub {t("源码","source")} {icon("arrow")}</a></div>
<div class="platforms">{''.join(f'<a href="{download(a)}" download>{"Windows" if "win32" in a else "Mac"} · {l}</a>' for a,l,_ in archs)}</div></div>'''
 methods=[('mcp','MCP',t('接通工具','Connect tools'),t('在「软件与工具」中查看服务提供的能力。接入后，按工具定义传递参数，拿回结构化结果。','Discover what a connected server can do, pass structured arguments and read its output.')),
 ('cli','CLI',t('直接执行命令','Use a command'),t('遇到格式化代码这类有标准做法的任务，可以调用已接入的 Prettier。换一个文件，也能沿用同一套规则。','Format code with a supported tool like Prettier. Apply the same rules to the next file without navigating editor menus.')),
 ('cursor','Computer Use',t('在窗口里操作','Work on screen'),t('软件里只有按钮可点？选定窗口，让轻点标出位置，或授权它点击、输入和滚动。画面变了，先重新核对。','Select a window for guidance or authorize clicks, typing and scrolling. The target is checked again if the view changes.'))]
 system=f'''<section class="block" id="system"><div class="kicker">01　/　{t("工作原理","HOW IT WORKS")}</div><h2>{t("一件事，三种做法可以配合。","Three ways to get one job done.")}</h2>
<p class="intro">{t('接得上服务，就用 MCP。能用命令做，就走 CLI。剩下需要看界面的步骤，交给软件控制。','Use MCP for services, CLI for repeatable commands and screen control for visual steps.')}</p>
<div class="methods">{''.join(f'<article><div>{icon(i)} {k}</div><h3>{h}</h3><p>{p}</p></article>' for i,k,h,p in methods)}</div>
<p class="sub">{t("目录收录 851 款软件与工具。可用能力取决于平台、安装和授权，只有已适配的任务能自动串联。","851 listings in the catalog. Support depends on platform, installation and authorization. Automated chains are limited to supported tasks.")} <a href="{link('/guides/mcp-cli/')}">{t("查看接入方式","Integration guide")} ↗</a></p></section>'''
 examples=[('plus',t('理解资料','Read files'),t('把两份报价的差异，整理成一张表。','Compare two quotes in a table.'),t('在「＋」里添加 PDF、表格或网页，先预览将要发送的内容。让轻点标出价格、交付时间和漏项。','Add a PDF, spreadsheet or URL. Preview what will be sent and ask Qing to flag differences in price, timing and missing terms.')),
 ('tools',t('跨软件协作','Work across apps'),t('算完预算，顺手做好看板和汇报。','Turn a calculation into a dashboard.'),t('试着输入「计算 128 × 36 → WPS 表格 → Chrome 看板 → 飞书草稿」。检查步骤，再授权执行。草稿由你决定何时发送。','Try “计算 128 × 36 → WPS 表格 → Chrome 看板 → 飞书草稿”. Review the plan, then create the spreadsheet, dashboard and draft. You decide when to send.')),
 ('media-compose',t('创作图片与视频','Create media'),t('写下一句话，做成一段镜头。','From a line of text to a video shot.'),t('在对话中切换 AI-HIVE 图片或视频模型。选画幅、时长或参考素材，确认预计蜂蜜消耗后再生成。','Choose an AI-HIVE image or video model. Review the format, reference inputs and estimated credits before generation.'))]
 examplesHTML=f'''<section class="block examples"><div class="kicker">02　/　{t("桌面实景","DESKTOP PREVIEW")}</div><h2>{t("从一个「＋」开始。","Start with the plus button.")}</h2><div class="gallery"><div>{''.join(f'<button data-panel="{i}" aria-pressed="{str(i==0).lower()}"><strong>{k}</strong><span>{h}</span><small>{p}</small></button>' for i,(_,k,h,p) in enumerate(examples))}</div><div class="shots">{''.join(f'<a href="/assets/{f}.png" {"" if i==0 else "hidden"}><img width="2632" height="1898" loading="lazy" alt="Qing · {k}" src="/assets/{f}.png"></a>' for i,(f,k,h,p) in enumerate(examples))}</div></div></section>'''
 rows=[(t("起点","Start"),t("录制操作或配置流程节点","Record steps or configure a workflow"),t("从一句话、一份文件或一个窗口开始","Start with a prompt, file or window")),
 (t("遇到变化","Changes"),t("固定选择器失效时需维护流程","Maintain selectors when a UI changes"),t("重选窗口、核对当前画面，再决定下一步","Recheck the window and decide what comes next")),
 (t("适合谁","Best for"),t("规则稳定、每天大量重复执行的团队","Predictable, high-volume, repetitive tasks"),t("需求经常变，今天就想把事情做完的人","People tackling new and changing tasks"))]
 rpa=f'''<section class="block" id="rpa"><div class="kicker">03　/　QING × RPA</div><h2>{t("临时任务，也值得自动化。","Automation for the unexpected.")}</h2><p class="intro">{t("如果只是今天要把一份报价拆成表格，再写一段汇报，你不必先学会搭一条自动化流程。","For a one-off comparison and a first draft, you can skip building a workflow.")}</p><table><thead><tr><th>{t('对比','')}</th><th>{t("传统流程型 RPA","Rule-based RPA")}</th><th>轻点 Qing</th></tr></thead><tbody>{''.join(f'<tr><th>{a}</th><td>{b}</td><td>{c}</td></tr>' for a,b,c in rows)}</tbody></table></section>'''
 downloads=f'''<section class="block get" id="download"><div class="kicker">QING　/　v{ver}</div><h2>{t('轻轻一点，让工作生活轻松一点。','One little click. A little more ease.')}</h2>
<p>{t('客户端永久免费，源代码持续更新。绑定 AI-HIVE 后使用云端模型，费用按服务商规则计算。','Free desktop app, open source and actively maintained. AI-HIVE cloud models are billed separately by the provider.')}</p>
<div class="builds">{''.join(f'<a href="{download(a)}" download><strong>{"Windows" if "win32" in a else "macOS 14+"} · {l}</strong><small>ZIP　{size}</small>{icon("down")}</a>' for a,l,size in archs)}</div>
<p class="sub">{t("试用版　·　Mac 未公证，Windows 未签名。下载后请先核验文件。","Preview builds · Mac is not notarized. Windows is unsigned. Verify files before opening.")}</p><div class="more"><a href="/downloads/SHA256SUMS.txt">SHA-256</a><a href="{link('/guides/install/')}">{t("安装帮助","Install guide")}</a><a href="{gh}/releases/tag/v{ver}">GitHub Releases ↗</a></div></section>'''
 page('/',t("轻点 Qing｜开源免费的国产 Skydive · MCP、CLI 与 AI 电脑控制｜Mac & Windows","Qing | Free, open-source Chinese Skydive alternative for Mac & Windows"),t("轻点 Qing 是国产开源 AI 电脑助手，整合 MCP 工具、CLI 命令行和 Computer Use 软件控制。对话处理文件、跨应用生成表格与看板，支持 macOS 与 Windows，客户端永久免费。","An independent Chinese desktop AI assistant for macOS and Windows. Combine MCP tools, CLI, file analysis and computer use in one free, open-source app."),hero+demo()+system+examplesHTML+rpa+downloads,True)
if __name__=='__main__':
 from guides import guides
 urls=[]
 for english in (False,True):
  home()
  title=t('使用指南','Qing guides')
  index=''
  for slug,zh,en,cn,us in guides:
   h=t(zh,en)
   lines=t(cn,us).split('|')
   path='/guides/'+slug+'/'
   index+=f'<li><a href="{link(path)}">{h}</a><span>{lines[0]}</span></li>'
   more=f'<div class="more"><a href="{link("/")}#download">{t("下载轻点","Download")}</a><a href="{gh}">GitHub ↗</a><a href="{link("/guides/")}">{title}</a></div>'
   page(path,h+' | 轻点 Qing',lines[0],f'<article class="docs"><a href="{link("/guides/")}">← {title}</a><h1>{h}</h1><p>{lines[0]}</p><h2>{t("接下来怎么做","Next steps")}</h2><ol>'+''.join(f'<li>{p}</li>' for p in lines[1:])+'</ol>'+more+'</article>')
  page('/guides/',title+' | 轻点 Qing',t('轻点桌面助手使用指南，了解安装、授权、跨软件操作与模型配置。','Installation, setup, app control and models in Qing.'),f'<article class="docs"><h1>{title}</h1><ul>{index}</ul></article>')
 (out/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join(f'<url><loc>{url}</loc></url>\n' for url in urls)+'</urlset>\n')
 (out/'robots.txt').write_text('User-agent: *\nAllow: /\nDisallow: /admin/\nSitemap: '+site+'/sitemap.xml\n')
