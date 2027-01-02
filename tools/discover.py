"""Render searchable and crawlable task guides from actual Qing workflows."""
from html import escape as e
from recipes import recipes
import desktop_agents as agents
import search_pages, handbook, voice_guide, case_notes, github_guide
from guides import guides
from pathlib import Path
import json, subprocess
ROOT=Path(__file__).resolve().parents[1]
categories=[
 ('start','下载与上手','Getting started','install hive-account mac-permissions windows-desktop workbench voice-control voice-commands screen-ocr github'),
 ('choose','选择电脑助手','Choosing a desktop agent','desktop-agents skydive chatgpt-desktop computer-use codex rpa miniskydive opensky'),
 ('agents','个人智能体与实时交互','Personal agents and live interaction','muse personal-agent antigravity gemini deepseek-flash realtime'),
 ('office','办公自动化','Office workflows','wps meeting-notes wechat-tasks compare-quotes folder-organizer web-summary'),
 ('store','电商经营与免费计算器','Store reports and calculators','qianchuan-wps live-break-even ad-roas discount-calculator'),
 ('studio','内容创作与娱乐','Creative workflows','bilibili-digest product-storyboard video-analysis ai-image-video delta-force'),
 ('tools','工具接入与模型','Tools and models','mcp-cli mcp-server cli-tools gpt hive-errors ai-memory privacy architecture')]
overrides={
 'skydive':('国产 Skydive 怎么选？轻点的语音、看屏与电脑操作','A Chinese Skydive alternative for Mac and Windows'),
 'install':('轻点 Qing 免费下载与安装指南，Mac 和 Windows 怎么选？','Download and install Qing for Mac and Windows'),
 'mcp-cli':('MCP、CLI 与 Computer Use 如何配合控制软件？','MCP, CLI and Computer Use in one desktop assistant'),
 'computer-use':('Computer Use 中文教程，如何让 AI 操作 Chrome？','Computer Use tutorial for Chrome'),
 'rpa':('AI Agent 和传统 RPA 有什么区别？','Desktop AI agents and RPA compared'),
 'codex':('用习惯了 Codex，怎样用对话控制桌面软件？','From Codex-style chat to desktop automation'),
 'miniskydive':('MiniSkydive 与轻点 Qing 对比，开源电脑助手怎么装？','MiniSkydive vs Qing for open-source desktop control'),
 'opensky':('Open Sky 与开源电脑助手，如何核对下载来源？','Open Sky and desktop agents — checking project identity'),
 'gpt':('AI-HIVE 怎么接入 GPT、图片和视频模型？','Connect GPT and media models through AI-HIVE'),
 'hive-errors':('AI-HIVE 请求过于频繁怎么办？排查 429 和 502','AI-HIVE rate limits and 502 errors'),
 'privacy':('AI 控制电脑会看到哪些数据？屏幕、附件与隐私设置','What can Qing see? Screen access, attachments and privacy')}
# Contextual actions and editorial references.
external={
 'antigravity':('Google · Antigravity IDE','https://antigravity.google/product/antigravity-ide/'),
 'gemini':('Google · Gemini','https://gemini.google/us/overview/productivity/'),
 'deepseek-flash':('DeepSeek · Computer Use','https://api-docs.deepseek.com/zh-cn/guides/computer_use/'),
 'hive-account':('AI-HIVE · API','https://ai-hive.cn/platform/keys'),
 'realtime':('AI-HIVE','https://ai-hive.cn/platform/api'),
 'chatgpt-desktop':('OpenAI · Meet Skydive','https://openai.com/index/meet-skydive/'),
 'codex':('OpenAI · Codex','https://openai.com/codex/'),
 'opensky':('Qing · GitHub','https://github.com/wubin1836/Qing'),
 'bilibili-digest':('MediaStorm · Bilibili','https://space.bilibili.com/946974/upload/video'),
 'delta-force':('Delta Force · Steam','https://store.steampowered.com/app/2507950/Delta_Force/'),
 'gpt':('AI-HIVE','https://ai-hive.cn/'),
 'ai-image-video':('AI-HIVE','https://ai-hive.cn/'),
 'mcp-server':('MCP · GitHub','https://github.com/wubin1836/Qing/blob/main/app/bridge-tools.cjs'),
 'cli-tools':('CLI · GitHub','https://github.com/wubin1836/Qing/blob/main/app/directory.js'),
 'install':('SHA-256','/downloads/SHA256SUMS.txt')}
cases={'qianchuan-wps':'shop','bilibili-digest':'tim','delta-force':'game'}
def picture(slug):
 if slug in ('web-summary','computer-use'):return 'chrome-find.jpg'
 if slug=='bilibili-digest':return 'chrome-tim.jpg'
 if slug in ('ai-image-video','gpt','product-storyboard','video-analysis'):return 'media-compose.png'
 if slug in ('mcp-cli','cli-tools','mcp-server','architecture'):return 'tools.png'
 return 'plus.png'
def route(slug):
 return '/guides/'+slug+'/'
def build_data():
 script="const r=require('./app/routes.js');console.log(JSON.stringify(r.samples.map(a=>{if(!r.parse(a[4]))throw Error('Unrecognized example');return a[4]})))"
 return json.loads(subprocess.check_output(['node','-e',script],cwd=ROOT))
def teasers(en,link,icon):
 def t(a,b):return b if en else a
 picks=[('skydive',t('国产 Skydive','Skydive'),t('让 AI 在窗口里找到导出按钮','Find the Export button on screen')),
        ('muse',t('国产 Muse','Meta Muse'),t('从三份资料到一封邮件草稿','Turn three sources into one draft')),
        ('personal-agent','Personal Agent',t('让每周简报沿用你的写作习惯','A personal style for weekly briefs')),
        ('realtime','Qwen Omni',t('边看窗口边聊，随时插话','Talk over a shared window')),
        ('computer-use','Computer Use',t('让 AI 打开 Chrome 搜索 4399','Open Chrome and search for 4399')),
        ('qianchuan-wps','WPS',t('把千牛和千川做成一份日报','Compare two store reports in WPS')),
        ('live-break-even',t('免费试算','Calculator'),t('直播要卖几件才保本？','Find your break-even volume')),
        ('bilibili-digest','Bilibili',t('把 Tim 的更新整理成邮件','Turn Tim’s uploads into a digest')),
        ('mcp-cli','MCP × CLI',t('什么时候调用工具，什么时候点击？','When to use tools or clicks'))]
 return f"""<section class="block learning" id="learn"><div class="kicker">04　/　{t('使用指南','GUIDES')}</div>
<h2>{t('从你手上的任务开始。','Start with a task.')}</h2>
<p class="agentLinks"><a href="{link(route('desktop-agents'))}">{t('对比 Skydive、Muse 和轻点','Compare Skydive, Muse and Qing')} →</a><a href="{link(route('miniskydive'))}">{t('MiniSkydive 与轻点怎么选？','MiniSkydive or Qing?')} →</a></p>
<div class="tiles">{''.join(f'<a href="{link(route(k))}"><small>{tag}</small><strong>{label}</strong>{icon("arrow")}</a>' for k,tag,label in picks)}</div>
<a class="learnall" href="{link('/guides/')}">{t('查看所有教程和免费工具','Browse all guides and free tools')} →</a></section>"""
def calculator(slug,t):
 configs={
 'live-break-even':('live',['售价','单件成本','投流费','销量'],['Unit price','Unit cost','Ad spend','Units'],[129,58,6800,260]),
 'discount-calculator':('sale',['原价','单件成本','原销量'],['List price','Unit cost','Units'],[299,132,100]),
 'ad-roas':('ad',['抖音消耗','抖音成交','小红书消耗','小红书成交','视频号消耗','视频号成交'],['Douyin spend','Douyin sales','RedNote spend','RedNote sales','Channels spend','Channels sales'],[3000,12600,1800,9900,900,3600])}
 if slug not in configs:return ''
 k,zh,en,values=configs[slug]
 fields=''
 for i,(label,val) in enumerate(zip(t(zh,en),values)):
  units=k!='ad' and i==len(values)-1
  positive=(k=='ad' and i%2==0 or k!='ad' and i==0)
  limit=99999999 if k=='ad' else 9999999 if k=='live' and i==2 else 999999
  fields+=f'<label>{label}<input type="number" inputmode="{"numeric" if units else "decimal"}" min="{1 if units else 0.01 if positive else 0}" max="{limit}" step="{1 if units else 0.01}" value="{val}" required></label>'
 return f"""<div class="trial" data-math="{k}" hidden><div><strong>{t("免费试算 · 金额单位为元","Try it · CNY")}</strong><button data-reset>{t("恢复示例","Reset")}</button></div><div class="fields">{fields}</div>
<output aria-live="polite"></output><small>{t('仅在此浏览器内计算。下方指令会同步更新。','Computed in this browser. The prompt updates with your values.')}</small></div>"""
def library(en,link,icon,page,heading,description,samples,asset):
 def t(a,b):return b if en else a
 data={}
 for slug,zh,us,cn,eng in guides:
  title=t(*overrides.get(slug,(zh,us)))
  intro,*rest=t(cn,eng).split('|')
  # Preserve existing guide URLs and add task-specific checks to short guides.
  details={
   'skydive':('若要比较速度，把等待拆成首次回答、标出目标、完成点击和确认结果四段。每次从同一文档开始，记录需要自己纠正的次数。下载时确认仓库为 wubin1836/Qing，查看系统要求和模型费用。','Time the first reply, target highlight, click and confirmation separately. Use the same document and count manual corrections. Check the repository, platform requirements and model charges before downloading.'),
   'mcp-cli':('以格式化 JSON 为例。命令的输入和输出可以直接逐字段比较。遇到需要在网页表单中选择项目的步骤，改用窗口指引。如果两条路径都可能提交同一份数据，先查看已有回执。','For JSON formatting you can compare the input and output fields directly. For a visual form choice, select a window. Check for an existing receipt before using a second route to submit data.'),
   'codex':('试着把开发与验收拆开。在代码工具里完成一个导出功能后，用测试数据打开自己的页面。让轻点指出导出入口，再检查下载的文件名、表头和行数。重新测试前保留第一份结果供比对。','For a handoff from code to QA, open a page you built with test data. Locate its Export button, then inspect the downloaded filename, headings and row count. Keep the first export for comparison.'),
   'miniskydive':('建议在相同的测试表格中记录四项观察。首次标记耗时、正确识别的按钮数、改口后是否停止旧动作，以及网络中断后是否重复提交。另记使用的模型、网络和系统版本。','Use one test sheet to record time to first highlight, correct targets, interruption handling and duplicate submissions after disconnection. Note the model, network and OS versions.'),
   'rpa':('例如每周收集三份列名经常变化的报价表，先让 AI 建议字段对应关系，由人确认含税和运费口径。固定列名后，后续成百份文件的校验就可以使用规则批量处理。','For weekly quotes with shifting columns, review an AI-generated field mapping and confirm freight and tax treatment. Once the columns stabilize, validate large batches with deterministic rules.'),
   'hive-errors':('如果只有创作任务报错，先核对支持的画幅、时长和参考文件，再到偏好设置查看最近的请求情况。不要用连续点击来测试是否恢复，避免同时创建多笔任务。','When only media jobs fail, check aspect ratio, duration and reference files against the available options. Review recent request history in preferences instead of repeatedly starting new jobs.'),
   'wps':('中途只想保留表格时，在未执行的步骤前暂停，尝试「跳过看板」。已生成的文件不会因为修改后续计划自动撤销。','Pause before an unfinished step and try “跳过看板” to skip the dashboard. Editing pending steps leaves existing files intact.')}
  if slug in details:rest.append(t(*details[slug]))
  data[slug]=(title,intro,rest,'','ask')
 for slug,(zh,us,prompt,mode) in recipes.items():
  title,intro,*rest=t(zh,us)
  if isinstance(prompt,int):prompt=samples[prompt]
  data[slug]=(title,intro,rest,prompt,mode)
 data[voice_guide.SLUG]=(*voice_guide.summary(t),[],'','ask')
 data['github']=(*github_guide.summary(t),[],'','ask')
 data[agents.COMPARE]=agents.comparison(t)
 refs={**external,**agents.sources(en)}
 data['architecture']=(heading,description,[],'','')
 assert set(data)==set(' '.join(g[3] for g in categories).split())
 hub=link('/guides/')
 name=t("使用指南","Guides")
 summary=t("比较 Skydive、Muse、MiniSkydive 和轻点 Qing，选适合自己的 Personal Agent。查看 Mac 与 Windows 安装教程、MCP 与 CLI 接入方法，下载 WPS 样表或试算广告投产比。","Compare Skydive, Muse, MiniSkydive and Qing. Find setup help, personal agent workflows, MCP and CLI guides, WPS examples and free calculators.")
 top=f"""<section class="library"><div class="eyeline">QING　/　{t('使用指南','GUIDES')}</div>
<h1>{t('想让 AI 帮你做什么？','What would you like to do?')}</h1>
<p>{summary}</p><input hidden id="findguide" type="search" aria-label="{t('搜索教程','Search guides')}" placeholder="{t('搜索教程、软件或问题，例如 WPS、投产比、Skydive','Search by task, app or question')}">
<div class="topics"><a href="{link('/download/')}">{t('系统选择与校验','Download and verify')} ↗</a><a href="{link('/help/')}">{t('帮助中心与 PDF 手册','Help and handbook')} ↗</a>{''.join(f'<a href="#{k}">{t(a,b)}</a>' for k,a,b,_ in categories)}</div><p role="status" id="found" hidden></p>"""
 for category,cn,eng,keys in categories:
  group=t(cn,eng)
  slugs=keys.split()
  top+=f'<section data-topic id="{category}"><h2>{group}</h2><div class="shelf">'
  for i,slug in enumerate(slugs):
   title,intro,steps,prompt,mode=data[slug]
   top+=f'<a href="{link(route(slug))}"><strong>{e(title)} {icon("arrow")}</strong><span>{e(intro)}</span></a>'
   if slug=='architecture':continue
   crumb=f'<div class="trail"><a href="{link("/")}">Qing</a> / <a href="{hub}">{name}</a> / <a href="{hub}#{category}">{group}</a></div>'
   tool=calculator(slug,t)
   label={'ask':t('问一问','Ask'),'guide':t('指给我','Guide'),'act':t('帮我做','Act'),'creative':t('创作','Create')}[mode]
   task=f'<div class="taskcode"><div><strong>{label}　/　{t("示例指令","Chinese prompt")}</strong><button id="copysample">{t("复制指令","Copy prompt")}</button></div><p id="tasktext">{e(prompt)}</p></div>' if prompt else ''
   actions=''
   if slug in ('voice-control','computer-use','skydive','realtime','screen-ocr','chatgpt-desktop'):
    actions+=f'<a href="{link(voice_guide.PATH)}">{t("12 句电脑语音口令","12 Mandarin commands")} →</a>'
   if slug=='github':
    actions+=f'<a href="{handbook.GH}">wubin1836/Qing ↗</a><a href="{link("/help/tests/")}">{t("看原速实测","Watch tests")} →</a>'
   if slug in ('install','miniskydive','mcp-cli','desktop-agents','codex','skydive'):
    actions+=f'<a href="{link("/guides/github/")}">{t("GitHub 源码导览","GitHub source tour")} →</a>'
   if slug in search_pages.GUIDES:
    actions+=f'<a href="{link(search_pages.DOWNLOAD)}">{t("Mac 与 Windows 下载","Mac and Windows builds")} ↓</a>'
   if slug in cases:
    actions+=f'<a href="{link("/")}#{cases[slug]}">{t("查看图文演示","View example")} →</a>'
   if slug=='qianchuan-wps':
    actions+=f'<a download href="/assets/shop-{t("zh","en")}.xlsx">{t("下载 WPS 样表","Download XLSX")} ↓</a>'
   if slug in refs:
    text,href=refs[slug]
    actions+=f'<a href="{href}">{text} ↗</a>'
   if slug in ('install','mac-permissions','windows-desktop'):
    actions+=f'<a href="{link("/")}#download">{t("选择系统并下载","Choose a download")} ↓</a>'
   if slug in ('mac-permissions','windows-desktop','install','hive-account','realtime','privacy','skydive','computer-use','voice-control'):
    dest={'mac-permissions':'troubleshooting','windows-desktop':'troubleshooting','install':'setup','hive-account':'setup','privacy':'control'}.get(slug,'live-drive')
    actions+=f'<a href="{link("/help/"+dest+"/")}">{t("查看 1.2.5 操作说明","Qing 1.2.5 walkthrough")} →</a>'
   more=[slugs[(i+n)%len(slugs)] for n in (1,2)]
   more+=['architecture' if 'architecture' not in more else 'install']
   more=agents.RELATED.get(slug,more)
   if slug=='github':more=['computer-use','mcp-cli','architecture']
   if slug=='delta-force':more=['windows-desktop','screen-ocr','computer-use']
   if slug=='bilibili-digest':more=['video-analysis','personal-agent','voice-commands']
   if slug=='qianchuan-wps':more=['wps','live-break-even','compare-quotes']
   if slug==voice_guide.SLUG:more=['voice-control','realtime','computer-use']
   if slug=='hive-account':more=['realtime','ai-image-video','hive-errors']
   if slug=='realtime':more=['hive-account','privacy','architecture']
   context=agents.context(slug,t,link,en) if slug in agents.PAGES else ''
   note=agents.note(slug,t) if slug in agents.PAGES else ''
   step_title=t('用同一封通知试一试','Test with the same launch memo') if slug==agents.COMPARE else t('操作步骤','Steps')
   evidence=handbook.showcase(en,link,asset) if slug=='computer-use' else search_pages.proof(slug,t,link)
   if slug in cases:evidence+=case_notes.render(slug,en,link)
   instructions=f'<h2>{step_title}</h2>\n<ol>'+''.join('<li>'+e(s)+'</li>' for s in steps)+'</ol>'
   if slug=='github':instructions=github_guide.render(t,link,handbook.GH)
   if slug==voice_guide.SLUG:instructions=voice_guide.render(t,link)
   body=f"""<article class="lesson">{crumb}<h1>{e(title)}</h1><p class="lead">{e(intro)}</p>
<div class="extras">{actions}</div>{tool}
{context}{instructions}{task}{note}{evidence}
<div class="nextread"><h2>{t('继续阅读','Related guides')}</h2>
{''.join(f'<a href="{link(route(k))}">{e(data[k][0])} →</a>' for k in more)}
</div><div class="extras"><a href="{link("/")}#download">{t('免费下载轻点 Qing','Download Qing')} ↓</a><a href="{hub}">{t('全部指南','All guides')}</a></div></article>"""
   page(route(slug),title+t(" | 轻点 Qing"," | Qing"),intro,body)
  top+='</div></section>'
 page('/guides/',t('Personal Agent 选型、电脑操作教程与免费工具 | 轻点 Qing','Desktop AI guides and free tools | Qing'),summary,top+'</section>')
