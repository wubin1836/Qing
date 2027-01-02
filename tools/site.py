"""Build the bilingual static pages. Run with python3 tools/site.py."""
from pathlib import Path
from hashlib import sha256
from html import escape
import json
import paper, discover, handbook
import search_pages as search
import voice_guide
import desktop_agents as agents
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
def brand():return f'<a class="brand" href="{link("/")}"><img src="{asset("brand.webp")}" width="32" height="32" alt="">轻点 <b>Qing</b></a>'
def asset(name):
 return '/assets/'+name+'?v='+sha256((out/'assets'/name).read_bytes()).hexdigest()[:12]
def revision(path):
 revised='2026-12-31' if path in ['/','/guides/','/guides/realtime/','/guides/voice-control/','/guides/privacy/'] else '2026-12-30'
 if path in {discover.route(slug) for slug in agents.PAGES}:revised=agents.REVISED
 if path in ('/','/guides/',paper.ROUTE) or path in {discover.route(k) for k in ('realtime','hive-account','privacy','skydive','mcp-server','cli-tools','mcp-cli')}:revised='2027-01-01'
 if path.startswith('/help/') or path in ('/','/guides/',paper.ROUTE) or path in {discover.route(k) for k in ('voice-control','privacy','realtime','skydive','cli-tools','mac-permissions','windows-desktop','install','hive-account','computer-use')}:revised=handbook.DATE
 if path in search.REVISED:revised=search.DATE
 if path in (voice_guide.PATH,'/guides/github/') or path in {discover.route(k) for k in discover.cases}:revised='2027-01-02'
 if path==voice_guide.PATH:revised=handbook.DATE
 return revised
def page(path,title,desc,content,home=False):
 lang=t('zh-CN','en')
 url=site+link(path)
 other=path if english else '/en'+path
 data={'@context':'https://schema.org','@type':'SoftwareApplication' if home else 'WebPage','name':'轻点 Qing' if home else title,'url':url,'description':desc,'inLanguage':lang}
 if path==paper.ROUTE:
  data.update({'@type':'TechArticle','headline':title,'version':paper.VERSION,'author':{'@type':'Organization','name':'Qing','url':site+'/'},'image':site+'/assets/architecture-'+t('zh','en')+'.svg'})
 slug=path.rstrip('/').split('/')[-1]
 help_page=path.startswith('/help/')
 watch=path in search.WATCH
 download_page=path==search.DOWNLOAD
 guide=path not in ('/guides/','/help/') and not home
 if path in search.REVISED or path==voice_guide.PATH or slug in discover.cases:data['dateModified']=revision(path)
 if home:
  data.update(image=site+'/assets/qing.png',operatingSystem='macOS 14+, Windows x64',
              applicationCategory='ProductivityApplication',softwareVersion=ver,sameAs=gh,
              offers={'@type':'Offer','price':0,'priceCurrency':'CNY'},softwareHelp={'@type':'WebPage','url':site+link('/help/')},releaseNotes=gh+'/releases/tag/v'+ver,license=gh+'/blob/main/LICENSE',featureList=['Full-duplex voice','Interruptible window actions','OCR','Computer Use','MCP','CLI'])
 if download_page:
  data.update({'@type':'WebPage','about':{'@id':site+'/#qing','@type':'SoftwareApplication','name':'轻点 Qing','url':site+link('/')}})
 if home:
  data.update({'@id':site+'/#qing','alternateName':['Qing','轻点'],'url':url,'downloadUrl':site+link(search.DOWNLOAD)})
 if help_page:
  data.update(handbook.metadata(slug if guide else '',english,asset),dateModified=handbook.DATE)
 art=site+'/assets/'+(t('shop.jpg','shop-en.jpg') if home else 'qing-120-01.jpg' if help_page else discover.picture(slug))
 share=home or download_page or slug in ['github','skydive','muse','miniskydive','desktop-agents','personal-agent','voice-commands','realtime','voice-control']
 if share:art=site+asset('qing-share-'+t('zh','en')+'.png')
 if slug=='github':
  data.update(dateModified=revision(path),about={'@type':'SoftwareSourceCode','name':'轻点 Qing','codeRepository':gh,'programmingLanguage':['JavaScript','Objective-C','PowerShell'],'license':gh+'/blob/main/LICENSE'})
 if slug=='qianchuan-wps':art=site+'/assets/'+t('shop.jpg','shop-en.jpg')
 if slug=='delta-force':art=site+'/assets/qing.png'
 if watch:art=search.vedition(search.WATCH.index(path)+1,english,asset)['thumbnailUrl']
 org={'@type':'Organization','name':'轻点 Qing','url':site+'/'}
 website={'@type':'WebSite','@id':site+'/#website','name':'轻点 Qing','alternateName':'Qing','url':site+'/','inLanguage':['zh-CN','en'],'publisher':org}
 data.pop('@context')
 data.update(image=data.get('image',art))
 if guide and slug in agents.PAGES:
  data.update(agents.metadata(slug,english),dateModified=revision(path))
 graph=[data]
 if home:
  graph.extend([website,{'@type':'WebPage','name':title,'url':url,'isPartOf':{'@id':website['@id']},'inLanguage':lang}])
 else:
  data['isPartOf']={'@id':website['@id']}
  if watch:
   video=search.vedition(search.WATCH.index(path)+1,english,asset)
   data.update({'@type':'WebPage','mainEntity':{'@id':video['@id']},'headline':video['name'],'publisher':org})
   graph.append(video)
  elif download_page:data['headline']=title.split(' | ')[0]
  elif guide:data.update({'@type':'TechArticle','headline':title.split(' | ')[0],'author':org,'publisher':org})
  else:data['@type']='CollectionPage'
  parts=[('轻点 Qing',site+link('/')),(t('帮助中心','Help center'),site+link('/help/')) if help_page else (t('使用指南','Guides'),site+link('/guides/'))]
  if download_page:parts=parts[:1]
  if guide:parts.append((data['headline'],url))
  graph.append({'@type':'BreadcrumbList','itemListElement':[{'@type':'ListItem','position':n,'name':name,'item':u} for n,(name,u) in enumerate(parts,1)]})
 data={'@context':'https://schema.org','@graph':graph}
 extra='' if home or help_page or download_page or path==paper.ROUTE else f'<script defer src="{asset("guides.js")}"></script>'
 if help_page or path=='/guides/computer-use/':
  extra+=f'<link rel="stylesheet" href="{asset("handbook.css")}">'
 if help_page:
  extra+=f'<script defer src="{asset("handbook.js")}"></script>'
 if share:
  extra+='<meta property="og:image:width" content="1280"><meta property="og:image:height" content="640"><meta property="og:image:type" content="image/png">'
 if slug=='github':
  extra+=f'<link rel="stylesheet" href="{asset("source-tour.css")}">'
 if slug in discover.cases:
  extra+=f'<link rel="stylesheet" href="{asset("case-notes.css")}">'
 if path==voice_guide.PATH:
  extra+=f'<link rel="stylesheet" href="{asset("voice-guide.css")}"><script defer src="{asset("voice-guide.js")}"></script>'
 if watch or download_page:
  extra+=f'<link rel="stylesheet" href="{asset("release.css")}"><script defer src="{asset("release.js")}"></script>'
 if download_page:
  extra+=f'<script defer src="{asset("transfer.js")}"></script><script defer src="{asset("upgrade.js")}"></script>'
 if path==search.WATCH[0]:
  extra+=f'<script defer src="{asset("command-parser.js")}"></script><script defer src="{asset("try.js")}"></script>'

 if home or slug in agents.PAGES:
  extra+=f'<link rel="stylesheet" href="{asset("agents.css")}">'
 html=f'''<!DOCTYPE html>
<html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)}</title><meta name="description" content="{escape(desc)}"><link rel="canonical" href="{url}">
<link rel="alternate" hreflang="zh-CN" href="{site+path}"><link rel="alternate" hreflang="en" href="{site+'/en'+path}"><link rel="alternate" hreflang="x-default" href="{site+path}">
<meta name="robots" content="index,follow,max-image-preview:large,max-video-preview:-1,max-snippet:-1">
<meta property="og:site_name" content="轻点 Qing"><meta property="og:locale" content="{t('zh_CN','en_US')}"><meta property="og:type" content="{'video.other' if watch else 'article' if guide and not download_page else 'website'}"><meta property="og:title" content="{escape(title)}"><meta property="og:url" content="{url}"><meta property="og:description" content="{escape(desc)}"><meta property="og:image" content="{art}">
<meta property="og:image:alt" content="{t("轻点 Qing 的蓝兔点点与语音改口示例","Qing mascot Didi and an interrupted voice command") if share else escape(title)}"><meta name="twitter:title" content="{escape(title)}"><meta name="twitter:description" content="{escape(desc)}"><meta name="twitter:image" content="{art}">
<meta name="twitter:card" content="summary_large_image"><link rel="icon" href="{asset("brand.webp")}"><link rel="stylesheet" href="{asset("qing.css")}">
<script type="application/ld+json">{json.dumps(data,ensure_ascii=False)}</script><script defer src="{asset("qing.js")}"></script>{extra}</head>
<body><header><nav>{brand()}<div id="links"><a href="{link('/')}#demo">{t('使用案例','Use cases')}</a><a href="{link('/help/live-drive/')}">{t("边聊边做","Talk and act")}</a><a href="{link('/')}#system">{t('工作原理','How it works')}</a><a href="{link(paper.ROUTE)}">{t('技术报告','Technical report')}</a><a href="{link('/help/')}">{t('帮助中心','Help')}</a></div>
<div class="end"><a class="lang" href="{other}">{icon('globe')}{t('EN','中文')}</a><a href="{gh}">GitHub {icon('arrow')}</a><a class="dark" href="{link('/download/')}">{t('下载','Download')}</a><button id="menu" aria-controls="links" aria-expanded="false" aria-label="{t('菜单','Menu')}">{icon('menu')}</button></div></nav></header>
<main>{content}</main><footer><div>{brand()}<a href="{gh}">GitHub {icon('arrow')}</a><a href="{gh}/releases">Releases</a><a href="{link('/guides/')}">{t('教程与免费工具','Guides and tools')}</a><a href="{link('/help/')}">{t('在线帮助','Help center')}</a><a href="{handbook.PDF}">{t('PDF 手册','PDF (中文)')}</a><a href="{link('/guides/privacy/')}">{t('隐私说明','Privacy')}</a><a href="{gh}/issues">{t('反馈','Issues')}</a></div>
<p>{t('轻点由国内团队独立开发，与 OpenAI、Meta、Google、《三角洲行动》无隶属或合作关系。提及的商标归各自权利人所有。','Qing is independently developed in China and unaffiliated with OpenAI, Meta, Google or Delta Force. Trademarks belong to their owners.')}</p><p class="record"><a href="https://infimind.com/" target="_blank" rel="noopener noreferrer">北京极睿科技有限责任公司</a><a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">京ICP备17058102号-7</a></p></footer></body></html>'''
 f=out/link(path).lstrip('/')/'index.html'
 f.parent.mkdir(parents=True,exist_ok=True);f.write_text(html)
 urls.append(url)
game_images=['https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2507950/ss_6921b0b2af4a531ee67ec7c46260da4f572e6934.1920x1080.jpg?t=1797576480', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2507950/ss_77974f7b3602b89f690def79b8e0f45f741107e0.1920x1080.jpg?t=1797576480', 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2507950/ss_234e46270b0363529a1c695ae0f2637969427000.1920x1080.jpg?t=1797576480']
def originals(group,output=None):
 if group=='shop':
  frames=[
   ('https://img.alicdn.com/imgextra/i4/O1CN01oSWebb28zQQFLxJDu_!!6000000008003-2-tps-2142-1350.png',t('千牛工作台','Qianniu'),'https://work.taobao.com/'),
   ('https://sf1-cdn-tos.toutiaostatic.com/obj/cognition-public/attachment_9efb62219fc64c9cbea6202cc448276b.png',t('巨量千川','Qianchuan'),'https://support.oceanengine.com/support/content/130409')]
  name=t('WPS 样表','WPS sample')
  source=t('官方产品图','Product image')
 elif group=='tim':
  frames=[
   ('/assets/chrome-find.jpg',t('Chrome 搜索','Chrome search'),'https://search.bilibili.com/all?keyword=%E5%BD%B1%E8%A7%86%E9%A3%93%E9%A3%8E'),
   ('/assets/chrome-tim.jpg',t('B 站 · Tim','MediaStorm'),'https://space.bilibili.com/946974/upload/video')]
  name=t('邮件样稿','Email draft')
  source=t('Chrome 截图','Chrome screenshot')
 else:
  frames=[(url,label,'https://store.steampowered.com/app/2507950/Delta_Force/') for url,label in zip(game_images,[t('行走','Move'),t('瞄准','Aim'),t('射击','Fire')])]
  source=t('游戏官方原图','Official image')
 views=[]
 buttons=[]
 for i,(src,title,dest) in enumerate(frames):
  eager='loading="eager" decoding="async" fetchpriority="high"' if i==0 and group=='shop' else 'loading="lazy" decoding="async" fetchpriority="low"'
  preview=src.replace('.1920x1080.','.600x338.')
  views.append(f'''<figure class="actual" data-view="{i}" {'' if not i else 'hidden'}><button class="expand" aria-label="{t("放大","Enlarge")} {title}">
<img alt="{title} · {source}" src="{src}" referrerpolicy="no-referrer" {eager}><span>{icon("arrow")}</span></button>
<figcaption><strong>{title}</strong><a href="{dest}" target="_blank" rel="noopener noreferrer">{source}　·　{t("查看来源","Source")} {icon("arrow")}</a></figcaption></figure>''')
  buttons.append(f'<button class="thumb" data-snap="{i}"><img loading="lazy" referrerpolicy="no-referrer" src="{preview}" alt=""><span>{title}</span></button>')
 if output:
  buttons.append(f'<button class="thumb out" data-snap="2"><b>{"W" if group=="shop" else "✉"}</b><span>{name}</span></button>')
  views.append(f'<div data-view="2" class="result" hidden><button class="read-all">{t("展开","Expand")} {icon("arrow")}</button>{output}</div>')
 return f'''<div class="case-view photo-set"><div class="visual">{''.join(views)}</div>
<div class="thumbs">{''.join(buttons)}</div></div>'''

def cases():
 labels=[
 ('shop','M3 10h18L19 4H5l-2 6Zm1 0v10h16V10m-12 0v1a2.5 2.5 0 0 0 5 0v-1m0 0v1a2.5 2.5 0 0 0 5 0v-1M9 20v-5h5v5',t('AI 开店','Shop report'),t('千牛 · 巨量千川 · WPS','Qianniu · Qianchuan · WPS')),
 ('tim','M3 5h18v14H3zM4 6l8 7 8-7',t('B 站追更','Creator digest'),t('Chrome · 影视飓风 · 邮箱','Chrome · Bilibili · Email')),
 ('game','M8 6h8c3 0 4 2 5 6l1 5c0 3-2 3-4 1l-3-3H9l-3 3c-2 2-4 2-4-1l1-5c1-4 2-6 5-6Zm-2 5h4m-2-2v4m7-2h.1M18 9h.1',t('游戏接管','Game control'),t('Windows · 三角洲行动','Windows · Delta Force'))]
 switches=''.join(f'<a href="#{u}" data-case="{u}" aria-controls="{u}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="{shape}"/></svg><span><strong>{title}</strong></span></a>' for u,shape,title,names in labels)
 def copy():return f'<button class="copycmd">{icon("plus")}<span>{t("复制指令","Copy prompt")}</span></button>'
 shop_prompt=t('打开已登录的千牛和巨量千川，把昨天和前天的经营数据汇总到一张 WPS 表。对比店铺订单、支付金额和千川投产比，标出变化最大的指标，给我三条建议。两个平台分开算，不改预算。','Open my signed-in Qianniu and Qianchuan dashboards. Put the last two full days of data into one WPS sheet. Compare orders, paid sales and ad returns. Show the biggest changes and give me three suggestions. Keep attribution separate and leave budgets untouched.')
 tim_prompt=t('打开 Chrome，去 B 站找到影视飓风 Tim。看看最近 7 天发了什么，写成一篇 300 字的简报，附上发布日期、视频链接和最值得看的一条。如果没有更新就告诉我。把稿子写进邮件，我确认后发到我的邮箱。','Open Chrome and find Tim’s MediaStorm channel on Bilibili. Check the last seven days, write a short digest with dates and links, and pick one to watch. Say if there are no updates. Draft the email and send it to my inbox after I confirm.')
 locale=t('zh','en')
 data=json.loads((base/'tools/store-example.json').read_text())['metrics']
 def line(n,cn,en,money=True):
  m=data[n]
  x,y=m['previous'],m['current']
  def amount(v):return f'¥{v:,}' if money else f'{v:.2f}' if n==5 else str(v)
  return f'<tr><td>{t(cn,en)}</td><td>{amount(x)}</td><td>{amount(y)}</td><td class="{"gain" if y>x else "loss"}">{(y/x-1):+.1%}</td></tr>'
 shop_out=f'''<div class="report">
<div class="doc-head"><b>W</b><strong>{t("店铺经营日报.xlsx","Daily report.xlsx")}</strong><small>{t("示例数据","Sample data")}</small></div>
<table><thead><tr><th>{t("指标","Metric")}</th><th>{t("前天","Prior")}</th><th>{t("昨天","Yesterday")}</th><th>{t("变化","Change")}</th></tr></thead>
<tbody><tr class="source"><th colspan="4">{t("阿里千牛　·　店铺经营","Qianniu · Store")}</th></tr>
{line(0,'支付金额','Paid sales')}{line(1,'支付订单','Orders',False)}
<tr class="source"><th colspan="4">{t("巨量千川　·　广告投放","Qianchuan · Ads")}</th></tr>
{line(3,'投放消耗','Spend')}{line(4,'投放成交','Ad sales')}{line(5,'投产比','ROAS',False)}</tbody></table>
<div class="finding"><img width="21" height="21" src="{asset("brand.webp")}" alt=""><p>{t("千川多花了 400 元，投放成交多了 800 元。投产比从 5.0 降到 4.5，先看哪些计划花得更多、回报更低。","Spend grew by ¥400 and attributed sales by ¥800. ROAS fell from 5.0 to 4.5. Review campaigns where costs outpaced returns.")}</p></div></div>'''
 shop=f'''<article class="scenario business" id="shop">
<div class="case-text"><div class="eyebrow">{t("AI 开店　/　经营日报","SHOP REPORT　/　DAILY")}</div>
<h2>{t("昨天多花的 400 元，<br>带来了多少成交？","What did an extra<br> ¥400 in ads bring in?")}</h2>
<p class="prompt">{shop_prompt}</p>
<div class="task-actions">{copy()}<a href="/assets/shop-{locale}.xlsx" download>{icon("down")}{t("下载 WPS 样表","Get sample XLSX")}</a></div></div>
{originals('shop',shop_out)}</article>
<p class="caption">{t("流程示例 · 界面图来自两款产品的官方公开资料，样表使用独立示例数据。实际操作需登录授权，按步骤读取或导入报表。","Official product images and separate sample data. Sign in to each dashboard and approve the steps or import reports.")}</p>'''
 tim_out=f'''<div class="report mail">
<div class="doc-head"><b>✉</b><strong>{t("新邮件","New message")}</strong><small>{t("2026.12.30 · 样稿","Sample · 30 Dec 2026")}</small></div>
<div class="mail-body"><div class="to">{t("收件人","To")}　<span>{t("我的邮箱","My inbox")}</span></div>
<h3>{t("Tim 这周更新了什么？从相机聊到 AI 视频","This week with Tim | Cameras and AI video")}</h3>
<p>{t("这周有两条值得收藏。如果只看一条，我选 Tim 和毕导的 AI 视频挑战。先暂停画面，自己找找破绽，再看他们怎么判断。","Start with the AI video challenge. Pause before the reveal and try to spot the clues yourself.")}</p>
<a href="https://www.bilibili.com/video/BV1DG2NzaECJ/" target="_blank" rel="noopener noreferrer"><time>2026.12.29</time>{t("年度相机颁奖","Camera awards")} {icon("arrow")}</a>
<a href="https://www.bilibili.com/video/BV148SEzuEBj/" target="_blank" rel="noopener noreferrer"><time>2026.12.27</time>{t("和毕导一起找出 AI 视频","Spot the AI video")} {icon("arrow")}</a>
<p>{t("最近想换相机的话，再看年度颁奖。带着自己的拍摄场景去看，记下最在意的两个取舍，别只看最终名单。","Thinking of upgrading? Watch the camera awards with your own shooting needs in mind and note which tradeoffs matter most.")}</p>
<div class="draft">{icon("check")}{t("草稿待确认","Draft awaiting approval")}</div></div></div>'''
 tim=f'''<article class="scenario creator" id="tim"><div class="case-text">
<div class="eyebrow">{t("B 站追更　/　邮件简报","BILIBILI　/　EMAIL DIGEST")}</div>
<h2>{t("Tim 最近发了什么？<br>整理成稿，发到我邮箱。","What’s new from Tim?<br>Send me the digest.")}</h2>
<p class="prompt">{tim_prompt}</p>
<div class="task-actions">{copy()}<a href="https://space.bilibili.com/946974" target="_blank" rel="noopener noreferrer">{t("查看影视飓风主页","Open MediaStorm")}{icon("arrow")}</a></div></div>
{originals('tim',tim_out)}</article>
<p class="caption">{t("流程示例 · 截图与邮件样稿取自 2026 年 12 月的公开投稿。需在已登录的邮箱中核对收件人并确认发送。","Example workflow using earlier public uploads. Actual results depend on visible posts. Sign in and confirm before sending.")}</p>'''
 game=f'''<article class="scenario gaming" id="game">
<div class="case-text"><div class="eyebrow">{t("游戏接管　/　Windows 用户反馈","GAME CONTROL　/　WINDOWS")}</div>
<h2>{t("你来定目标，<br>AI 接管操作。","You set the goal.<br>AI takes control.")}</h2>
<p class="prompt">{t("在《三角洲行动》里，Windows 用户反馈曾让轻点完成行走和射击。切换画面，看看第一人称视角下的移动、瞄准与射击场景。","A Windows user reports moving and firing with Qing in Delta Force. Explore the official scenes to see movement, aiming and firing from the player’s perspective.")}</p>
<div class="task-actions"><a href="https://www.bilibili.com/video/BV1X1421C7qJ/" target="_blank" rel="noopener noreferrer">{icon('play')}{t("观看官方实机视频","Official gameplay")} {icon('arrow')}</a></div></div>
{originals('game')}</article>
<p class="caption">{t("游戏官方图片与视频仅展示场景。操作效果来自用户反馈，尚无对应的轻点实测录屏。请遵守游戏规则。","Official images and video illustrate the setting. The reported Qing session has no corresponding recording. Follow the game rules.")}</p>'''
 slides=[];notes=[]
 for idx,(entry,(key,_,name,_)) in enumerate(zip([shop,tim,game],labels)):
  body,note=entry.split('<p class="caption">')
  slides.append(f'<div data-example="{key}" role="group" aria-label="{idx+1} / 3 · {name}" data-pos="{[0,1,-1][idx]}">{body}</div>')
  lesson=next(slug for slug,value in discover.cases.items() if value==key)
  note=note.replace('</p>',f'　<a href="{link(discover.route(lesson))}">{t("查看完整教程","Read guide")} →</a></p>')
  notes.append(f'<p class="caption" data-note="{key}">{note}')
 return f'''<section class="showcases" id="demo" aria-roledescription="{t("轮播","carousel")}" aria-label="{t("使用案例","Use cases")}">
<div class="selector"><div class="switches">{switches}</div>
<button id="rotate" aria-label="{t("暂停轮播","Pause carousel")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg></button></div>
<div class="viewport" tabindex="0" aria-label="{t('左右滑动或用方向键切换案例','Swipe or use the arrow keys to change cases')}">
<div class="track">{''.join(slides)}</div>
<button class="side prev" aria-label="{t('上一个案例','Previous case')}"><span>{icon('next')}</span></button>
<button class="side next" aria-label="{t('下一个案例','Next case')}"><span>{icon('next')}</span></button>
</div><div class="notes">{''.join(notes)}</div>
<dialog class="zoom"><button class="close" aria-label="{t("关闭","Close")}">×</button><img alt=""><div class="full-report"></div></dialog></section>'''

def home(feature):
 archs=[('darwin-arm64',t('Apple 芯片','Apple silicon'),'297 MiB'),('darwin-x64','Intel','307 MiB'),('win32-x64','x64','331 MiB')]
 builds=search.load_builds(ver)
 archs=[(key,label,f"{builds[key]['bytes']/1048576:.1f} MiB") for key,label,_ in archs]
 def download(a):return builds[a]['url']
 hero=f'''<div class="hero">
<a class="qingMascot" href="{link('/guides/personal-agent/')}"><img src="{asset('qing.webp')}" width="150" height="150" fetchpriority="high" alt="{t('抱着纸飞机的轻点蓝兔，了解个人助手','Qing’s blue bunny with a paper plane. Meet your personal agent.')}"><span>{t('嗨，我是点点！','Hi, I’m Didi!')}</span></a>
<a class="pill" href="{gh}/releases/tag/v{ver}"><i></i> {t("国产 Skydive　·　开源永久免费","Open source　·　Free forever")}　·　v{ver} {icon("next")}</a>
<h1>{t('轻轻一点，<br class="mobilebreak">让工作生活<span>轻松一点。</span>','One little click.<wbr> <span>A little more ease.</span>')}</h1>
<p>{t('用中文语音控制电脑，让轻点点击、输入、滚动。','Control a Mac or Windows app by voice. ')}<br class="mobilebreak">{t('边聊边做，随时改口。','Interrupt whenever you want.')}</p>
<div class="actions"><a class="primary" href="{link(search.DOWNLOAD)}">{icon("down")}{t("免费下载轻点","Download Qing")}</a><a class="outline" href="#demo">{t("看看轻点能做什么","Explore use cases")} {icon("next")}</a></div>
<div class="platforms">{''.join(f'<a href="{download(a)}" download>{"Windows" if "win32" in a else "Mac"} · {l}</a>' for a,l,_ in archs)}</div><a class="quick-try" href="{link(search.WATCH[0])}#try">{t('免安装，试试中途改口','Try an interruption in your browser')} →</a></div>'''
 methods=[('mcp','MCP',t('接通工具','Connect tools'),t('在「软件与工具」中查看服务提供的能力。接入后，按工具定义传递参数，拿回结构化结果。','Discover what a connected server can do, pass structured arguments and read its output.')),
 ('cli','CLI',t('直接执行命令','Use a command'),t('遇到格式化代码这类有标准做法的任务，可以调用已接入的 Prettier。换一个文件，也能沿用同一套规则。','Format code with a supported tool like Prettier. Apply the same rules to the next file without navigating editor menus.')),
 ('cursor','Computer Use',t('在窗口里操作','Work on screen'),t('软件里只有按钮可点？选定窗口，让轻点标出位置，或授权它点击、输入和滚动。画面变了，先重新核对。','Select a window for guidance or authorize clicks, typing and scrolling. The target is checked again if the view changes.'))]
 live=f"""<section class="duplexFeature" id="realtime">
 <div class="dock-copy" id="live-drive">
 <div class="kicker">{t('悬浮对话　/　全双工语音','FLOATING VOICE　/　FULL DUPLEX')}</div>
 <h2>{t('窗口缩小，<br>对话继续。','Less window.<br>Same conversation.')}</h2>
 <p>{t('问「哪天销量最高？」想改成看周五，直接开口。等回复时也能点「打断」。要连同后续步骤一起停下，点「停止操作」，通话还在。','Ask which day led sales, then switch to Friday. Tap 打断 to dismiss a reply before it starts. 停止操作 stops both the reply and pending steps, keeping the call open.')}</p>
 <a href="{link('/guides/realtime/')}">{t('如何启用悬浮通话','Set up floating voice')} {icon('next')}</a></div>
 <div class="dock-stage">
 <div class="dock-face" data-state="0">
 <div class="dock-title"><img width="31" height="31" src="{asset("brand.webp")}" alt=""> <strong>{t('轻点','Qing')}</strong><span>{t('交互演示','Interactive demo')}</span></div>
 <div class="dock-state"><div class="tone-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
 <div><strong id="dock-label">{t('正在回答','Speaking')}</strong><small>{t('已选窗口 · 本周销量','Selected window · Sales')}</small></div></div>
 <div role="status" class="dock-caption">{t('这周的销量从周一开始回升。周二…','Sales began to rise on Monday. On Tuesday…')}</div>
 <div class="dock-choice"><span>{t('试着打断轻点','Try interrupting')}</span><button id="interrupt-demo">{t('打断，问周五','Ask about Friday')}</button></div>
 </div>
 <div class="dock-foot">{t('模拟数据 · 网页不使用麦克风，也不读取屏幕','Sample data · No microphone or screen access')}</div>
 </div></section>"""
 account=f'''<section class="account101" id="my-hive"><div class="kicker">AI-HIVE　/　{t('我的账号','YOUR ACCOUNT')}</div>
<h2>{t('一个账号，从提问到创作。','One account, from question to creation.')}</h2>
<p>{t('绑定自己的 AI-HIVE API 密钥，轻点按你的模型权限工作。','Use your own AI-HIVE API key. Qing follows your account permissions.')}</p>
<div class="hiveModes">
<article><b>01</b><h3>{t('问资料，操作电脑','Ask and act')}</h3><p>GPT-6.3 Astra</p><span>{t('读附件、看选定窗口，经授权再操作。','Read files and act on a selected window with your permission.')}</span></article>
<article><b>02</b><h3>{t('开口问，随时打断','Talk and interrupt')}</h3><p>Qwen Omni Realtime</p><span>{t('默认语音问答。开启「边聊边做」后，可在选定窗口操作。','Talk hands-free. Enable control to act inside one shared window.')}</span></article>
<article><b>03</b><h3>{t('做图片，生成视频','Create images and video')}</h3><p>{t('按账号选择模型','Choose an available model')}</p><span>{t('选尺寸与时长，预览预计蜂蜜用量，再决定是否生成。','Choose size and duration. Review the estimated credits before generating.')}</span></article>
</div><div class="hiveLinks"><a href="{link('/guides/hive-account/')}">{t('查看绑定步骤','Setup guide')} →</a><a href="https://ai-hive.cn/platform/keys">{t('获取我的 API 密钥','Get an API key')} ↗</a></div></section>'''
 system=f'''<section class="block" id="system"><div class="kicker">01　/　{t("工作原理","HOW IT WORKS")}</div><h2>{t("一件事，三种做法。","Three ways to get one job done.")}</h2>
<p class="intro">{t('接得上服务，就用 MCP。能用命令做，就走 CLI。剩下需要看界面的步骤，交给软件控制。','Use MCP for services, CLI for repeatable commands and screen control for visual steps.')}</p>
<div class="methods">{''.join(f'<article><div>{icon(i)} {k}</div><h3>{h}</h3><p>{p}</p></article>' for i,k,h,p in methods)}</div>
<p class="sub">{t("目录收录 851 款软件与工具。可用能力取决于平台、安装和授权，只有已适配的任务能自动串联。","851 listings in the catalog. Support depends on platform, installation and authorization. Automated chains are limited to supported tasks.")} <a href="{link('/guides/mcp-cli/')}">{t("查看接入方式","Integration guide")} ↗</a></p>{feature}</section>'''
 examples=[('plus',t('理解资料','Read files'),t('把两份报价的差异，整理成一张表。','Compare two quotes in a table.'),t('在「＋」里添加 PDF、表格或网页，先预览将要发送的内容。让轻点标出价格、交付时间和漏项。','Add a PDF, spreadsheet or URL. Preview what will be sent and ask Qing to flag differences in price, timing and missing terms.')),
 ('tools',t('跨软件协作','Work across apps'),t('算完预算，顺手做好看板和汇报。','Turn a calculation into a dashboard.'),t('试着输入「计算 128 × 36 → WPS 表格 → Chrome 看板 → 飞书草稿」。检查步骤，再授权执行。草稿由你决定何时发送。','Try “计算 128 × 36 → WPS 表格 → Chrome 看板 → 飞书草稿”. Review the plan, then create the spreadsheet, dashboard and draft. You decide when to send.')),
 ('media-compose',t('创作图片与视频','Create media'),t('写下一句话，做成一段镜头。','From a line of text to a video shot.'),t('在对话中切换 AI-HIVE 图片或视频模型。选画幅、时长或参考素材，确认预计蜂蜜消耗后再生成。','Choose an AI-HIVE image or video model. Review the format, reference inputs and estimated credits before generation.'))]
 examplesHTML=f'''<section class="block examples"><div class="kicker">02　/　{t("桌面实景","DESKTOP PREVIEW")}</div><h2>{t("从一个「＋」开始。","Start with the plus button.")}</h2><div class="gallery"><div>{''.join(f'<button data-panel="{i}" aria-pressed="{str(i==0).lower()}"><strong>{k}</strong><span>{h}</span><small>{p}</small></button>' for i,(_,k,h,p) in enumerate(examples))}</div><div class="shots">{''.join(f'<a href="/assets/{f}.png" {"" if i==0 else "hidden"}><img width="2632" height="1898" loading="lazy" alt="Qing · {k}" src="/assets/{f}.webp" decoding="async"></a>' for i,(f,k,h,p) in enumerate(examples))}</div></div></section>'''
 rows=[(t("起点","Start"),t("录制操作或配置流程节点","Record steps or configure a workflow"),t("从一句话、一份文件或一个窗口开始","Start with a prompt, file or window")),
 (t("遇到变化","Changes"),t("固定选择器失效时需维护流程","Maintain selectors when a UI changes"),t("重选窗口、核对当前画面，再决定下一步","Recheck the window and decide what comes next")),
 (t("适合谁","Best for"),t("规则稳定、每天大量重复执行的团队","Predictable, high-volume, repetitive tasks"),t("需求经常变，今天就想把事情做完的人","People tackling new and changing tasks"))]
 rpa=f'''<section class="block" id="rpa"><div class="kicker">03　/　QING × RPA</div><h2>{t("临时任务，也值得自动化。","Automation for the unexpected.")}</h2><p class="intro">{t("如果只是今天要把一份报价拆成表格，再写一段汇报，你不必先学会搭一条自动化流程。","For a one-off comparison and a first draft, you can skip building a workflow.")}</p><table><thead><tr><th>{t('对比','')}</th><th>{t("传统流程型 RPA","Rule-based RPA")}</th><th>轻点 Qing</th></tr></thead><tbody>{''.join(f'<tr><th>{a}</th><td>{b}</td><td>{c}</td></tr>' for a,b,c in rows)}</tbody></table></section>'''
 downloads=f'''<section class="block get" id="download"><div class="kicker">QING　/　v{ver}</div><h2>{t('在你的电脑上，试试轻点。','Get Qing for your desktop.')}</h2>
<p>{t('客户端永久免费。用自己的 AI-HIVE 账号连接对话、实时语音、图片和视频，模型权限和蜂蜜用量随账号走。','The app is free. Connect your AI-HIVE account for chat, live voice, images and video. Access and charges follow your account.')}</p>
<div class="builds">{''.join(f'<a href="{download(a)}" download><strong>{"Windows" if "win32" in a else "macOS 14+"} · {l}</strong><small>ZIP　{size}</small>{icon("down")}</a>' for a,l,size in archs)}</div>
<div class="more"><a href="{link('/download/')}">{t('下载与文件校验','Downloads and checksums')}</a><a href="{link('/help/')}">{t('帮助中心','Help')}</a><a href="{handbook.PDF}">{t('PDF 使用手册','PDF (中文)')}</a><a href="{link('/guides/hive-account/')}">{t('绑定我的 AI-HIVE','Connect AI-HIVE')}</a><a href="/downloads/SHA256SUMS.txt">SHA-256</a><a href="{link('/guides/install/')}">{t("安装帮助","Install guide")}</a><a href="{link('/guides/github/')}">{t("GitHub 源码导览","GitHub source tour")}</a><a href="{gh}/releases/tag/v{ver}">GitHub Releases ↗</a></div></section>'''
 page('/',t("轻点 Qing 官网｜中文 AI 电脑助手，国产 Skydive 与 Muse 开源替代","Qing | Open-source voice control for Mac and Windows"),t("轻点 Qing 是开源的中文 Personal Agent，支持 Mac 和 Windows。用语音控制电脑，结合 MCP 和 CLI 处理任务。查看千牛与千川经营日报、B 站简报和游戏操作案例，免费下载客户端。云端模型由个人 AI-HIVE 账号计费。","Explore Qing, a Chinese alternative to Skydive and Muse. Explore store reports, Bilibili digests and game control with voice, MCP and CLI support. Free client, separate model fees."),hero+cases()+live+account+system+examplesHTML+rpa+discover.teasers(english,link,icon)+downloads,True)
if __name__=='__main__':
 samples=discover.build_data()
 import subprocess
 subprocess.run(['node',str(base/'tools/site-samples.cjs')],check=True)
 urls=[]
 for english in (False,True):
  heading,description,article,feature=paper.render(english,gh,asset)
  page(paper.ROUTE,heading+t(' | 轻点技术报告',' | Qing technical report'),description,article)
  home(feature)
  search.downloads(ver,english,link,page,icon)
  for n in (1,2):search.watch(n,english,link,page,asset)
  handbook.render(english,link,page,asset)
  discover.library(english,link,icon,page,heading,description,samples,asset)
 assert len(set(urls))==len(urls)
 # Record substantive editorial revisions. A rebuild alone must not change dates.
 entries=[]
 for url in urls:
  stem=url[len(site):].removeprefix('/en/')
  path='/'+stem.lstrip('/')
  alternates=''.join(f'<xhtml:link rel="alternate" hreflang="{lang}" href="{href}"/>' for lang,href in [('zh-CN',site+path),('en',site+'/en'+path),('x-default',site+path)])
  revised=revision(path)
  entries.append(f'<url><loc>{url}</loc><lastmod>{revised}</lastmod>{alternates}</url>')
 (out/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'+'\n'.join(entries)+'\n</urlset>\n')
 (out/'urls.txt').write_text('\n'.join(urls)+'\n')
 search.video_map(out,asset)
 (out/'urls-zh.txt').write_text(''.join(u+'\n' for u in urls if not u.startswith(site+'/en/')))
 (out/'robots.txt').write_text('User-agent: *\nAllow: /\nDisallow: /admin/\nSitemap: '+site+'/sitemap.xml\nSitemap: '+site+'/video-sitemap.xml\n')
