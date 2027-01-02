"""Single-video pages and the versioned, bilingual download page."""
from html import escape
from pathlib import Path
import json,re,hashlib
import handbook

ROOT=Path(__file__).resolve().parents[1]
DATE='2027-01-03'
DOWNLOAD='/download/'
WATCH=('/help/chrome-voice-control/','/help/qwen-screen-input/')
PLATFORMS=('darwin-arm64','darwin-x64','win32-x64')
BASE=handbook.SITE
GITHUB=handbook.GH
GUIDES=('skydive','muse','desktop-agents','miniskydive','personal-agent','computer-use',
        'voice-control','screen-ocr','realtime','mcp-cli','codex','chatgpt-desktop','rpa','install',
        'mac-permissions','windows-desktop','hive-account')
REVISED={DOWNLOAD,*WATCH,'/','/help/','/help/tests/','/help/live-drive/','/guides/',
         *('/guides/'+k+'/' for k in GUIDES)}

def load_builds(version):
    filename=ROOT/'tools'/'releases'/f'{version}.json'
    items=json.loads(filename.read_text())
    assert set(items)==set(PLATFORMS)
    for arch,r in items.items():
        assert r['bytes']>0 and re.fullmatch('[a-f0-9]{64}',r['sha256'])
        assert r['blockSize']==4194304 and len(r['blocks'])==(r['bytes']+r['blockSize']-1)//r['blockSize']
        assert all(re.fullmatch('[a-f0-9]{64}',h) for h in r['blocks'])
        r['name']=f'Qing-{version}-{arch}.zip'
        r['url']='/downloads/'+r['name']
    return items

def vedition(n,en,asset):
    video=handbook.metadata('tests',en,asset)['video'][n-1]
    name,description=(
      (('用语音控制 Chrome，连续点击后中途改口','Control Chrome by voice and interrupt a scroll'),
       ('25 秒原速录像。轻点在 Chrome 打开数据面板，点击新出现的筛选按钮。用户改口后，轻点停下剩余滚动，回到顶部。附中文口令、时间点和同款练习表。',
        'Watch Qing open a panel, click Filter and change scroll direction mid-command in Chrome. Follow along with the same sample table.')),
      (('千问如何找到「详情」按钮？看轻点确认输入与点击','How Qwen finds a button and Qing confirms the click'),
       ('36 秒看懂千问实时语音与电脑操作。轻点在搜索框输入「蓝色兔子」，再用 Qwen Omni 的建议定位「详情」。看清等待、确认、停止和静音分别发生在哪一步。',
        'Watch Qing verify a text field and turn a spoken request into a button match with Qwen Omni. Review the wait, approval, stop and mute events.'))
    )[n-1]
    url=BASE+('/en' if en else '')+WATCH[n-1]
    # Both versions use the original Chinese audio and explicitly translated captions.
    video.update({'@id':url+'#video','name':name[en],'description':description[en],
                  'url':url,'uploadDate':'2027-01-02T01:06:24+08:00','captionLanguage':'en' if en else 'zh-CN'})
    return video

def captions(n,en):
    key='en' if en else 'zh'
    text=(ROOT/'website/assets'/f'qing-120-0{n}-{key}.vtt').read_text()
    blocks=text.strip().split('\n\n')
    assert blocks[0]=='WEBVTT'
    result=[]
    for b in blocks[1:]:
        timing,sub=b.split('\n',1)
        start=int(timing.split('.')[0].split(':')[-1])
        result.append((start,sub))
    return result

def video_map(out,asset):
    items=[]
    for en in (False,True):
        for i in (1,2):
            v=vedition(i,en,asset)
            values={'thumbnail_loc':v['thumbnailUrl'],'title':v['name'],'description':v['description'],
                    'content_loc':v['contentUrl'],'duration':v['duration'][2:-1],'publication_date':v['uploadDate']}
            fields=''.join(f'<video:{k}>{escape(value)}</video:{k}>' for k,value in values.items())
            items.append(f'<url><loc>{v["url"]}</loc><lastmod>{DATE}</lastmod><video:video>{fields}</video:video></url>')
    (out/'video-sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n'+'\n'.join(items)+'\n</urlset>\n')

def trial(en,link):
    t=lambda a,b:b if en else a
    return f"""<section id="try" tabindex="-1" aria-labelledby="try-heading">
    <div class="try-head"><h2 id="try-heading">{t('试一试，中途改口','Try changing direction mid-command')}</h2><a href="{link(DOWNLOAD)}">{t('下载轻点','Get Qing')} →</a></div>
    <p>{t('先让列表向下滚动三次。第一步后，试试让它改成向上。','Start three downward scrolls. After the first step, switch to scrolling up.')}</p>
    <div class="try-grid" hidden>
      <div class="sample-list" aria-hidden="true"><div><strong>{t('示例项目','Sample projects')}</strong><span id="position"></span></div><div id="sample-rows"></div></div>
      <div class="console">
       <button type="button" data-command="向下滚动三次">{t('向下滚动三次','Scroll down three times')} ↓</button>
       <button type="button" data-command="停一下，改成向上滚动">{t('停一下，改成向上滚动','Stop and scroll up instead')} ↑</button>
       <div class="trial-actions"><button type="button" data-command="停一下">{t('停止','Stop')} · Esc</button><button type="button" id="reset-trial">{t('重新开始','Reset')}</button></div>
       <output id="trial-state" aria-live="polite" aria-atomic="true"></output>
      </div>
    </div>
    <details hidden><summary>{t('自己输入中文口令','Type a command in Mandarin')}</summary>
    <div class="custom-trial"><input id="phrase" type="text" autocomplete="off" maxlength="220" spellcheck="false" aria-label="{t('试试上下滚动口令','Try a scroll command')}" placeholder="向下滚动两次"><button type="button" id="run-trial">{t('试运行','Try')}</button></div></details>
    <p class="fine">{t('网页模拟 · 使用轻点开源主分支的口令解析器，仅演示滚动和停止。输入只在本页处理，不调用麦克风、模型或电脑控制权限。','Browser simulation using the command parser from Qing’s main branch. Only scrolling and stopping are simulated. Input stays on this page. No microphone, model or desktop access.')}</p>
    <noscript>{t('互动演示需要 JavaScript，也可以按下方时间点观看原速录像。','Enable JavaScript for the simulation or follow the recording below.')}</noscript></section>"""

def watch(n,en,link,page,asset):
    t=lambda a,b:b if en else a
    v=vedition(n,en,asset)
    other=vedition(3-n,en,asset)
    chapters=''.join(f'<li><a href="?t={sec}#player" data-seek="{sec}"><time datetime="PT{sec}S">00:{sec:02d}</time>{escape(label)}</a></li>' for sec,label in captions(n,en))
    why,explanation=[
      (t('第二个按钮一开始在哪里？','Where is the second button?'),
       t('第一帧里还没有「筛选」。点开「数据」后，轻点再从新画面里查找它。第二次点击后，页面显示「已筛选」，但仍能看到进度低于 50% 的行。这段录像能验证点击，筛选结果需要另行核对。再看第 18 秒，语音改变了方向，原计划中剩余的两次向下滚动被取消。','Filter only appears after Data opens. Qing checks the updated view before trying the second click. The status changes, but some visible rows are still below 50%. This confirms a click, not the accuracy of the filter. At 00:18 the new instruction cancels two pending downward scrolls.')),
      (t('为什么输入文字比找按钮慢？','Why does typing take longer here?'),
       t('这一轮，本机没能稳定识别已聚焦的输入框。请求 GPT-6.3 Astra 辅助定位后，从语音识别完成到出现确认用了 12.51 秒。下一条指令由千问建议「详情」，本机核对唯一目标，耗时 1.604 秒。两个任务不同，不能用这两个数字计算提速比例。','Local recognition missed the focused field. With GPT-6.3 Astra helping, the review prompt appeared 12.51 s after transcription. In the next task, Qwen suggested 详情 and Qing matched it locally in 1.604 s. Different tasks make these timings unsuitable for a speedup claim.'))
    ][n-1]
    movie=handbook.movie(n,en,asset).replace('preload="none"','preload="metadata" id="player"')
    body=f"""<article class="watch release">
    <div class="kicker"><a href="{link('/help/tests/')}">{t('实测录像','TEST RECORDINGS')}</a>　 /　 0{n}　 /　 {v['duration'][2:-1]} s</div>
    <h1>{v['name']}</h1>
    <div class="watch-actions"><a href="{link(WATCH[0]) if n==2 else ''}#try">{t('免安装，试试中途改口','Try an interruption in your browser')} ↓</a><a href="{link(DOWNLOAD)}">{t('下载轻点','Get Qing')} →</a></div>
    {movie}
    <p class="fine">{t('轻点 1.2.0 · Intel Mac · 原速录制。测试程序注入合成普通话并确认操作，轻点连接真实 AI-HIVE，操作 Chrome 中的示例表。','Qing 1.2.0 on an Intel Mac in real time. A test harness supplied synthesized Mandarin and approvals. Qing used live AI-HIVE and controlled a sample page in Chrome.')}</p>
{trial(en,link) if n==1 else ''}
    <div class="story"><section><h2>{t('按时间查看','Jump to a moment')}</h2><ol>{chapters}</ol></section>
    <section><h2>{why}</h2><p>{explanation}</p><p>{t('在轻点打开「实时对话 → 一起看窗口」，选择练习表所在的窗口，开启「边聊边做」。按 Esc 结束。','Open 实时对话 → 一起看窗口, select the sample table window and enable 边聊边做. Use Esc to end the call.')}</p>
    <div class="steps"><a href="{link('/help/lab/')}">{t('打开练习表','Practice table')} ↗</a><a href="{link(DOWNLOAD)}">{t('下载轻点','Get Qing')} →</a></div></section></div>
    <a class="also" href="{link(WATCH[2-n])}"><img src="{other['thumbnailUrl'].removeprefix(BASE)}" loading="lazy" alt="" width="160" height="92"><span>{t('另一段实测','Also watch')}　 /　 {other['duration'][2:-1]} s<strong>{other['name']} →</strong></span></a></article>"""
    page(WATCH[n-1],v['name']+t(' | 轻点 Qing 实测',' | Qing demo'),v['description'],body)

def downloads(version,en,link,page,icon):
    t=lambda a,b:b if en else a
    builds=load_builds(version)
    update=''
    manifest=ROOT/'tools/releases'/f'{version}.upgrade.json'
    if manifest.is_file():
        delta={'updates':{}}
        versions=[]
        for source in [manifest,*sorted(manifest.parent.glob(f'{version}.from-*.upgrade.json'))]:
            data=json.loads(source.read_text())
            prev=data['previous']
            assert prev not in versions and re.fullmatch(r'[0-9]+[.][0-9]+[.][0-9]+',prev)
            versions.append(prev)
            prior=load_builds(prev)
            assert set(data['updates'])==set(builds)
            for arch,info in data['updates'].items():
                assert info['name']==f'Qing-{prev}-to-{version}-{arch}.qpatch'
                assert re.fullmatch('[a-f0-9]{64}',info['sha256']) and 0<info['bytes']<info['expanded']<=33554432
                info['baseBytes']=prior[arch]['bytes']
                # One SHA-256 over the ordered fixed-width block digests. Readers
                # check every byte of the old ZIP locally before any patch fetch.
                assert prior[arch]['blockSize']==4194304
                info['baseRoot']=hashlib.sha256(bytes.fromhex(''.join(prior[arch]['blocks']))).hexdigest()
                info['arch']=arch
                delta['updates'][prev+'-'+arch]=info
        ordered=sorted(versions,key=lambda v:tuple(map(int,v.split('.'))))
        contiguous=all(v.rsplit('.',1)[0]==ordered[0].rsplit('.',1)[0] and int(v.rsplit('.',1)[1])==i+int(ordered[0].rsplit('.',1)[1]) for i,v in enumerate(ordered))
        prev=(ordered[0]+t(' 至 ',' through ')+ordered[-1]) if contiguous and len(versions)>2 else t(' 或 ',' or ').join(versions)
        delta['previous']=prev
        k=max((v['bytes']+1023)//1024 for v in delta['updates'].values())
        update=f'''<section id="quickUpdate" hidden data-config="{escape(json.dumps(delta,separators=(',',':')))}" aria-labelledby="upgrade-title">
        <div class="upHead"><div><h2 id="upgrade-title">{t('还留着 '+prev+' 的安装包？','Still have the '+prev+' ZIP?')}</h2>
        <p>{t('只需下载最多 '+str(k)+' KiB 更新数据。选择旧版原始 ZIP，浏览器会在本机合成 '+version+'，旧文件不会上传或修改。','Download up to '+str(k)+' KiB of changes. Pick the original ZIP to build '+version+' locally. Your file stays on this computer and is never modified.')}</p></div>
        <input type="file" hidden accept=".zip,application/zip" aria-label="{t('旧版 ZIP','Previous ZIP')}">
        <button type="button" data-pick>{t('选择旧版 ZIP','Choose old ZIP')}</button></div>
        <div class="upRun" hidden><progress max="100" value="0" aria-label="{t('更新进度','Update progress')}"></progress>
        <output role="status"></output><button type="button" data-stop>{t('取消','Cancel')}</button>
        <a class="saveUpdate" hidden download>{t('保存新版 ZIP','Save new ZIP')} ↓</a></div>
        </section>'''
    os_labels=[('macOS 14+',t('Apple 芯片','Apple silicon'),t('关于本机显示 M 系列芯片','M-series chips in About This Mac')),
               ('macOS 14+','Intel',t('关于本机显示 Intel 处理器','Intel processor in About This Mac')),
               ('Windows','x64',t('系统类型为基于 x64 的处理器','An x64-based processor'))]
    release=GITHUB+'/releases/tag/v'+version
    cards=''
    for key,(system,chip,hint) in zip(PLATFORMS,os_labels):
        item=builds[key]
        cards+=f"""<article data-build="{key}" id="{key}" data-blocks="{','.join(item['blocks'])}" data-step="{item['blockSize']}" data-bytes="{item['bytes']}"><small>{system}</small><h2>{chip}</h2><p>{hint}</p>
        <a download class="package" href="{item['url']}">{icon('down')}{t('下载','Download')} ZIP <span>{item['bytes']/1048576:.1f} MiB</span></a>
        <button type="button" hidden class="segmented">{t('断点续传 · 自动校验','Resumable download')}</button>
        <a class="mirror" href="{GITHUB}/releases/download/v{version}/{item['name']}">{t('从 GitHub 下载','Download on GitHub')} ↗</a>
        <details><summary>SHA-256</summary><code>{item['sha256']}</code></details></article>"""
    title=t('下载轻点 Qing','Download Qing for macOS and Windows')
    desc=t(f'轻点 Qing {version} 开源桌面 AI 助手下载。提供 Mac Apple 芯片、Intel 和 Windows x64 安装包、GitHub 发行版、文件校验与升级说明。客户端永久免费，模型按账号计费。',f'Download Qing {version} for Apple silicon, Intel Mac or Windows x64. Check file sizes, verify SHA-256, and learn how to install and connect AI-HIVE.')
    body=f"""<div class="release download">
    <a class="kicker" href="{release}">QING　 /　 v{version}　 /　 Apache-2.0 ↗</a><h1>{title}</h1>
    <p>{t('适用于 Mac 和 Windows。用中文指挥电脑，边聊边操作。客户端免费开源，模型用量由你的 AI-HIVE 账号结算。','Use spoken Mandarin to control a window. The client is free and open source. Cloud model usage is billed to your AI-HIVE account.')}</p>
    <aside class="desktop-pass" hidden><div><strong>{t('用电脑打开下载页','Open this page on your computer')}</strong>
    <p>{t('轻点运行在 Mac 和 Windows 上。复制链接发到电脑，手机上也能先试试改口。','Qing runs on Mac and Windows. Send this link to your computer, or try a command right here on your phone.')}</p>
    <a href="{link(WATCH[0])}#try">{t('手机试口令','Try a command')} →</a></div>
    <div><button type="button" data-copy-link>{t('复制电脑下载链接','Copy desktop link')}</button><input hidden readonly aria-label="{t('电脑下载链接','Desktop link')}" value="{BASE+link(DOWNLOAD)}"><output aria-live="polite"></output></div></aside>
    <div class="build-help">
    <strong>{t('怎么选安装包？','Which build do I need?')}</strong>
    <p>{t('Mac 打开 苹果菜单 → 关于本机。芯片为 M 系列选 Apple 芯片，处理器为 Intel 选 Intel。','Mac · Apple menu → About This Mac. Choose Apple silicon for an M-series chip or Intel for an Intel processor.')}</p>
    <p>{t('Windows 打开设置 → 系统 → 系统信息，确认系统类型为 x64。暂未提供 ARM 原生版。','Windows · Settings → System → About. Check System type for x64. There is no native Windows ARM build.')}</p>
    </div>
    {update}
    <div class="editions">{cards}</div>
    <section id="transfer" hidden aria-label="{t('下载进度','Download progress')}"><strong></strong>
    <progress aria-label="{t('已验证','Verified')}" value="0" max="100"></progress>
    <output role="status"></output><div><button type="button"></button>
    <a class="package" hidden>{t('保存 ZIP 文件','Save ZIP')}</a>
    <button type="button" data-clear>{t('清除分段','Clear parts')}</button></div></section>
    <p hidden id="transferHint" class="fine">{t('网络不稳？选「断点续传」，每 4 MiB 核对一次 SHA-256。中断后用同一浏览器回到本页继续，完成后点「保存 ZIP 文件」。分段保存在本机，可手动清除。超过 48 小时的分段在下次打开本页时清理。','On a flaky connection, choose Resumable download. Each 4 MiB block is checked with SHA-256. Return in the same browser to resume, then choose Save ZIP. You can clear cached blocks manually. Blocks over 48 hours old are cleared on your next visit.')}</p>
    <p class="fine">{t('Mac 版尚未公证，Windows 版未签名。请核对来源和文件校验值，保留系统安全防护。','Mac builds are not notarized. The Windows build is unsigned. Check the source and checksum and keep OS protections enabled.')}</p>
    <section id="verify">
    <h2>{t('如何确认安装包完整？','How do I check my download?')}</h2>
    <p>{t('在下载目录运行对应命令，把完整输出或单个 64 位校验值粘贴到下方。浏览器会比对三个版本，文件留在电脑上。','Run the command from your download folder and paste its output or a single 64-character checksum below. The comparison runs in your browser. The archive stays on your computer.')}</p>
    <details><summary>{t('查看 Mac 与 Windows 校验命令','Commands for Mac and Windows')}</summary>
    {''.join('<p>'+sys+' · '+chip+'</p><code>'+('(Get-FileHash -Algorithm SHA256 '+builds[k]['name']+').Hash' if k=='win32-x64' else 'shasum -a 256 '+builds[k]['name'])+'</code><button class="copy-command" type="button" hidden>'+t('复制命令','Copy command')+'</button><output aria-live="polite"></output>' for k,(sys,chip,_) in zip(PLATFORMS,os_labels))}</details>
    <label hidden id="check-hash">{t('粘贴 SHA-256 校验值','Paste a SHA-256 checksum')}<input spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="{t('64 位十六进制字符','64 hexadecimal characters')}"><output aria-live="polite"></output></label>
    <div class="steps"><a href="/downloads/SHA256SUMS.txt">{t('官网校验清单','Site checksums')} ↓</a><a href="{GITHUB}/releases/download/v{version}/SHA256SUMS.txt">{t('GitHub 校验清单','GitHub checksums')} ↗</a></div></section>
    <section><h2>{t('安装或升级后怎么开始？','What should I do after downloading?')}</h2><p>{t('先退出旧版。Mac 将轻点移入应用程序，Windows 完整解压后运行 Qing.exe。初次启动时，点「开始前检查」，绑定自己的 AI-HIVE 并测试实时连接。点「选窗口，边聊边做」，核对窗口后再允许操作。若新版本仍提示无权限，请核对系统中授权的是哪一份轻点。','Quit older copies. On Mac, move Qing to Applications. On Windows extract the full ZIP and open Qing.exe. Open 开始前检查 to connect your AI-HIVE account and test realtime access. Choose 选窗口，边聊边做 and review the window before giving approval. Check OS permissions for the active copy after an upgrade.')}</p>
    <div class="steps"><a href="{link('/help/setup/')}">{t('账号与安装','Setup')} →</a><a href="{link('/help/troubleshooting/')}">{t('权限排查','Permissions')} →</a><a href="{link(WATCH[0])}">{t('看 Chrome 实测','Chrome demo')} →</a></div></section></div>"""
    page(DOWNLOAD,t('轻点 Qing 官方下载 | Mac 与 Windows 免费开源 AI 电脑助手',title+' | Free desktop agent'),desc,body)

# Extra worked examples attached to existing articles, with direct paths to evidence.
PROOFS={
 'skydive':(0,('用一句话测试中文电脑助手','Try one Mandarin command'),
    ('说「点击数据，然后点击筛选」。第二个按钮在第一步之后才出现，可以检验助手会不会重新观察窗口。再说「向下滚动三次」，第一步时改口。轻点的一次测试中，本机在新语音开始 147 毫秒后标记中断。这个数字仅衡量取消旧动作的时间。','Say 点击数据，然后点击筛选. The second button appears only after the first click, testing whether the agent refreshes the view. Interrupt a three-step scroll. One Qing run marked cancellation 147 ms into the new speech. This measures local cancellation only.')),
 'miniskydive':(0,('把两个项目放到同一张表上试','Compare on one sample table'),
    ('先用同一浏览器窗口、同一缩放比例和一张示例表。能成功展开「数据」算第一步，能找到新出现的「筛选」才算第二步。再检查结果是否只包含进度超过 50% 的行。轻点的录像可作对照，不能据此推断另一项目的成绩。','Use the same browser, zoom and sample rows. Score opening Data and finding the newly visible Filter separately. Verify every remaining row is above 50%. The recording covers Qing only.')),
 'muse':('guides/bilibili-digest',('把来源冲突留给人判断','Handle conflicting sources'),
    ('例如公告写「周五上线」，补充通知写「改为下周二」，评论区有人猜测已经取消。合格的邮件应该引用两条正式通知，写清改期，保留未经证实的评论为待核实事项。最后让助手停在草稿，核对收件人和引用再发送。','If a Friday launch moves to Tuesday in a follow-up notice and a comment claims it was canceled, the draft should cite both announcements and leave the rumor unconfirmed. Review recipients and sources before sending.')),
 'desktop-agents':(0,('什么时候需要能操作电脑的助手？','When do you need desktop control?'),
    ('只想知道哪份公告最新，比较草稿和来源即可。若还要打开后台、切换视图、在指定字段填字，请再测三个动作。先观察它能否找到刚出现的按钮，再检查填字前有没有确认，最后中途说停，看剩余步骤是否取消。','For a research question, compare sources and accuracy. For live control, test a newly revealed button, approval before text entry and interruption before the remaining steps.')),
 'personal-agent':('guides/ai-memory',('周报里哪些内容值得记住？','Which details belong in memory?'),
    ('适合保存「每周先写风险，最后列负责人」。本周预算 5 万元、交付日期周三、项目延期两天都只属于本次材料。下次拿一份没有金额的周报测试，如果助手仍然填入 5 万元，先检查并修改已保存的偏好。','Save a preference such as “risks first, owners last”. A budget of 50,000 or a Wednesday deadline belongs to this week’s material. Try a new brief with no budget. If the old amount returns, review saved preferences.')),
 'computer-use':(0,('怎么验证 AI 真的操作了浏览器？','How can I verify a real browser action?'),
    ('用练习表复现下面的实测。先确认只有「数据」和「详情」可点，再让轻点连续点击「数据」和「筛选」。第二个按钮必须等面板出现才能点。最后核对结果中的进度值，刷新一次页面即可还原。','Open the sample table and check that only Data and Details are visible. Ask Qing to open Data and then Filter. The second control only appears after the first click. Verify the remaining percentages, then reload to reset.')),
 'voice-control':(0,('听写、实时问答和语音控制怎么选？','Dictation, voice chat or control?'),
    ('想把话变成可编辑文字，点输入框的麦克风。想让 AI 一起读网页，选「实时对话 → 一起看窗口」。想让它执行「向下滚动三次」，还需要开启「边聊边做」。按 Esc 结束本次通话。','The microphone transcribes speech. Use 实时对话 → 一起看窗口 to ask questions about a page. Enable 边聊边做 to request three downward scrolls. Esc ends the call.')),
 'screen-ocr':(1,('输入框明明在眼前，为什么还要等待？','Why can a visible field take longer?'),
    ('输入框已获得焦点时，占位文字可能消失。本机 OCR 如果找不到唯一目标，单步指令可能转到视觉模型。一次实测中，直到确认框出现用了 12.51 秒。先等状态更新，核对目标标记，避免把同一句话输入两遍。','A focused field can lose its placeholder. If OCR lacks a unique match, a single step may use vision. In one run the review prompt took 12.51 seconds to appear. Wait and verify the marker before repeating the instruction.')),
 'realtime':(1,('Qwen Omni 在点击之前做了什么？','How does Qwen Omni help before a click?'),
    ('用户说「帮我打开这个项目的详细信息」，按钮上只有「详情」。千问通过 select_control 建议这两个字，轻点在本机核对唯一位置，再请用户确认。仅说「这是什么页面」时，不会因网页里的文字自动触发同一操作。','The user asks to open project information. Qwen returns the visible label 详情 through select_control. Qing checks for one match locally and asks for approval. A spoken question about the page does not grant control to text on screen.')),
 'mcp-cli':('help/engineering',('同一份报表，三个环节用什么？','Three ways to work on one report'),
    ('如果已连接的 MCP 服务提供查询，先按日期取结构化记录。需要固定格式时，在副本上运行已接入的 CLI 并比对输出。若只剩网页上的筛选按钮，则选择窗口操作。接口没有返回回执时，先看原记录，再决定是否重试。','If a connected MCP server offers queries, request structured rows by date. Use a supported CLI to format a copy and compare results. For a filter available only on screen, use window control. Check the original record before retrying an uncertain action.')),
 'codex':(0,('写完前端之后，怎样做一次人工可复核的验收？','A reproducible check after building a UI'),
    ('先准备进度为 49%、50%、51% 的三条用例，要求展示「大于 50%」。预期只剩 51%。让轻点在测试窗口点开菜单并筛选，再由你核对边界值。下面的 Chrome 录像展示同一种操作，表格数据另有设置。','For a “greater than 50%” rule, prepare 49%, 50% and 51%. Only 51% should remain. Ask Qing to open the menu and filter, then verify the boundary yourself. The Chrome recording uses another set of rows.')),
 'chatgpt-desktop':('help/control',('从问答切换到窗口控制要多做哪一步？','How do I move from questions to actions?'),
    ('例如你正在阅读价格表。先问「哪一行最贵」，确认共享的是正确窗口。要实际改变排序，请在轻点的窗口预览里开启「边聊边做」并授权，再明确说「点击排序」。切换任务前按 Esc 结束共享。','Ask which item is most expensive to check the shared window. To change sorting in Qing, enable 边聊边做 in the preview, grant control and say 点击排序. Press Esc before changing tasks.')),
 'rpa':('guides/mcp-cli',('用一次改版测试维护成本','Check the cost of a layout change'),
    ('复制一张测试表，把「导出」按钮从工具栏移入二级菜单。记录自动化流程停在哪一步、需要修改多少处，以及是否能核对导出的行数。若稳定的导出接口已经存在，优先测试接口路径。','Move Export from the toolbar to a submenu in a test copy. Record where automation stops, how many changes are required and whether the output row count can be verified. Test a stable export interface first if available.')),
}
def proof(slug,t,link):
    if slug not in PROOFS:return ''
    dest,title,body=PROOFS[slug]
    target=WATCH[dest] if isinstance(dest,int) else '/'+dest+'/'
    text={0:t('25 秒实测与操作时间轴','Watch the 25-second demo'),1:t('36 秒实测与输入确认','Watch the 36-second demo'),
          'guides/ai-memory':t('管理本机记忆','Manage preferences'),'guides/bilibili-digest':t('用 B 站投稿做一份简报','Make a Bilibili digest'),
          'help/engineering':t('了解工具与窗口控制','See the architecture'),'help/control':t('如何中断和收回权限','How to take over'),
          'guides/mcp-cli':t('比较三种执行方式','Compare execution methods')}[dest]
    return f'<h2>{t(*title)}</h2><p>{t(*body)}</p><div class="extras"><a href="{link(target)}">{text} →</a></div>'
