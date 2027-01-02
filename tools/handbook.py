"""Bilingual HTML help and the content of the Chinese print handbook."""
from html import escape as esc

SITE='https://dive.infimind.com'
GH='https://github.com/wubin1836/Qing'
PDF='/assets/Qing-1.2.5-Guide-zh-CN.pdf'
DATE='2027-01-03'
# Each chapter has a short label, search title, introduction, steps and a field note.
CHAPTERS={}
def add(slug,zh,en):
    pair=[]
    for text in (zh,en):
        rows=text.strip().splitlines()
        items=[s.split('|') for s in rows[3:]]
        assert all(len(x)==2 for x in items) and len(items)>=4
        pair.append((*rows[:3], items[:-1],items[-1]))
    CHAPTERS[slug]=pair

add('setup',"""
安装与连接
在 Mac 和 Windows 安装轻点，连接 AI-HIVE
首次使用可先试纯语音。保留 1.2.0 至 1.2.4 原版 ZIP，可从设置点「下载更新」。
选对安装包|Mac 需 macOS 14 或更高版本。在「关于本机」查看芯片，M 系列选 Apple 芯片，Intel 选 Intel。Windows 选 x64，完整解压后打开 Qing.exe。Mac 请先将轻点移到应用程序，退出旧版再启动。
核对下载来源|从官网或 GitHub Releases 下载。对照同版本 SHA-256 清单，核对文件名和全部 64 位校验值。Mac 版未公证，Windows 版未签名。请保留系统安全防护。
连接自己的账号|在 AI-HIVE 创建 API 密钥。打开轻点的「偏好设置 → API」，粘贴后点「绑定并连接」。只接入 MCP 时，请切到 API 模式再使用实时对话。客户端免费，模型按你的账号权限与蜂蜜额度计费。
测试声音和画面|点「测试实时连接」。建连时遇到短暂故障会重试一次。再点「实时对话 → 开始语音」，允许麦克风，说「请从一数到十」。中途说「停，改成倒数」。
快捷键|Mac 按 ⌘ ⇧ 空格，Windows 按 Ctrl + Shift + 空格。通话中用同一个快捷键切换悬浮窗与工作台。
""","""
Install and connect
Install Qing on macOS or Windows and connect AI-HIVE
Try voice before sharing a window. With an original ZIP from 1.2.0 through 1.2.4 you can rebuild the new ZIP locally on the download page. Qing’s interface uses Chinese.
Pick a build|On macOS 14 or later, open About This Mac. Choose Apple silicon for M-series chips or Intel for Intel processors. Quit older copies and move Qing to Applications. On Windows x64 extract the entire archive before running Qing.exe.
Check the download|Use the official site or GitHub Releases. Match the file name and all 64 characters against the SHA-256 list for this version. Mac builds lack notarization and the Windows build is unsigned. Keep OS safeguards enabled.
Connect your account|Create an AI-HIVE API key. In 偏好设置 → API select 绑定并连接. Switch from MCP-only mode to API for live calls. The app is free. Model access and charges depend on your account.
Test voice|Choose 测试实时连接 to check Qwen access. Then start 实时对话 → 开始语音 and allow the mic. Say 请从一数到十 and interrupt with 停，改成倒数. Press Esc before you start sharing a window.
Shortcut|Use Cmd + Shift + Space on Mac or Ctrl + Shift + Space on Windows to switch between the floating bar and the workspace during a call.
""")
add('live-drive',"""
边聊边做
用中文语音控制 Chrome，连续点击和滚动
先打开「数据」，再点「筛选」，只留下进度超过 50% 的行。若提示没赶上最新画面，请重新选窗口再问。
选一个窗口|在 Chrome 单独打开本页的练习表。回到轻点，从工作台点「开始前检查」，核对账号与权限，再点「选窗口，边聊边做」。也可从「实时对话」进入。选中这张表所在的窗口，核对标题和预览。先收起包含私人信息的其他标签页。
授权这一次操作|开启「边聊边做」，点「允许操作并开始」。悬浮窗里能看到目标窗口和倒计时。只开启共享时，轻点默认回答问题。每次新通话都要重新选择是否允许操作。
说「点击数据，然后点击筛选」|保持鼠标静止。轻点先找第一个按钮，打开面板，再从变化后的窗口里找第二个按钮。核对筛选结果。语音识别不准时，也能在悬浮窗输入同一条指令并点「执行」。
随时接手|开口插话会降低播报音量，检测到持续说话会在本机停声。等待第一句时就能点「打断」，忽略这次回复，操作仍会继续。「停止操作」同时取消后续动作和当前回复，保留通话。按 Esc 结束共享与通话。
使用范围|每次最多 3 分钟，限定一个窗口。把指令分成 10 秒内的短句。部分明确的导航和滚动指令支持最多 6 步，跨应用任务请回到工作台。
""","""
Talk and act
Control Chrome by voice with Qing and interrupt a sequence
Filter rows above 50%. Press 打断 to silence the current reply, even before the first sound. Actions continue. Press 停止操作 to stop both pending actions and the reply. Esc ends sharing and the call.
Select one window|Open the practice table below in a dedicated Chrome window. Open 开始前检查 on the home screen, check your account and permissions, then choose 选窗口，边聊边做. You can also start from 实时对话. Review the title and preview. Close private tabs first.
Grant control for this call|Turn on 边聊边做 and select 允许操作并开始. The bar shows the selected window and remaining time. Window sharing starts in Q&A mode. Enable control again for each new call.
Say 点击数据，然后点击筛选|Keep the mouse still. Qing opens the panel, checks the new view and looks for the second button. Verify the filtered list. You can also type the same command into the bar and select 执行.
Change direction|Say 向下滚动三次. After one scroll, say 停一下，改成向上滚动. Check the observed step count and scroll direction. Esc ends the call and sharing.
Scope|One selected window, up to three minutes per call. Use short commands under ten seconds. Supported navigation and scrolling sequences can contain up to six steps. Use the workspace for cross-app tasks.
""")
add('control',"""
确认与隐私
哪些动作需要确认，如何随时接管？
把窗口交给轻点之前，先看清你授予的权限。麦克风、共享画面、键鼠控制各有用途。你可以在操作开始前拒绝，也可以中途停止。
选择合适的模式|「问一问」解释内容。「指给我」标出目标，由你点击。「帮我做」按授权执行支持的任务。实时通话里另有「边聊边做」，允许在选中的窗口内操作。
核对目标再确认|试说「帮我在搜索框输入蓝色兔子」。查看蓝点、字段和待输入文字，正确才点「确认这一步」。确认 15 秒后失效。输入、模型建议及其他需复核的点击都要确认。密码、付款和发送请自己处理。
随时接手|插话、移动鼠标接管或点「停止操作」可取消后续步骤。静音时不再发送新画面，仍保留本机预览。按 Esc 结束通话。已经输入的内容或已发生的点击无法通过停止撤回。
知道哪些数据会发出|实时语音传给自己账号连接的 AI-HIVE。授权共享后，说话时约每秒发送一张所选窗口画面。需要额外定位时，GPT-6.3 Astra 可能收到本次任务、当前画面及最多三张近期画面，并产生额外模型费用。
先用示例数据|把目标网页放进单独的窗口。聊天通知、表单和切换标签后出现的私人信息也可能进入共享画面。离开前先结束通话。
""","""
Control and privacy
Which actions need approval and how to take over
Microphone access, window sharing and desktop control serve different purposes. Check the scope before you grant access.
Choose a mode|问一问 answers questions. 指给我 highlights a target for you. 帮我做 handles supported tasks with permission. During a call, 边聊边做 grants control inside the selected window.
Review the target|Say 帮我在搜索框输入蓝色兔子. Verify the blue marker, field and text before pressing 确认这一步. Approval expires in 15 seconds. Typing and model suggestions always need review. Handle passwords, payments and sending yourself.
Take over|Speak, move the mouse during execution or select 停止操作 to cancel pending steps. Muting halts new frame uploads and retains a local preview. Esc ends the call. Completed clicks and typing cannot be undone by stopping.
Understand data sharing|Live speech goes through your AI-HIVE account. With sharing enabled, about one window image per second is sent during speech. For extra grounding, GPT-6.3 Astra may receive your task, the current frame and up to three recent frames. Additional charges may apply.
Start with samples|Use a dedicated window. Switching tabs can reveal private data. End the call before opening another document.
""")
add('troubleshooting',"""
故障排查
能说话却点不动，先检查哪一步？
按下面的顺序排查。每次只改一项，用同一张练习表重试，方便确定故障发生在账号、窗口预览还是实际点击。
能聊天，实时连接却失败|在偏好设置的 API 页单独点「测试实时连接」。核对当前账号是否有千问实时模型权限与可用蜂蜜。遇到 429 先等服务恢复，遇到 502 或上游错误稍后重连，避免连续点击。
Mac 已授权，预览仍然失败|检查正在运行的轻点是否与系统设置中授权的是同一份应用。退出旧副本。在「隐私与安全性」核对屏幕录制和辅助功能。在权限向导点「复制应用路径」。只移除旧版轻点，点系统列表的「+」，按 ⇧⌘G 粘贴路径，添加当前应用。重启轻点并重新检测。
有画面，但只会回答|确认本次选择了「边聊边做」并点过「允许操作并开始」。Windows 先用普通权限的浏览器窗口测试。目标被最小化、遮挡或切换后，请恢复并重新选择，避免使用受保护窗口。
目标变了，或者没有点中|等待页面停止滚动，展开需要的菜单，缩小任务范围。说出按钮原文，遇到重名按钮先收起其他面板。确认超过 15 秒请重新发出指令。页面无明显变化时，先手动检查结果再决定是否重试。
仍然失败时|记下系统、芯片、轻点版本、具体步骤、预期结果和错误文字。向 GitHub 提交问题前移除密钥、账号、聊天记录和原始截图。
""","""
Troubleshooting
Qing can talk but cannot click. What should I check?
Change one thing at a time. Use the same practice window to isolate a connection issue, a missing preview or an input failure.
Text works but voice fails|Run 测试实时连接 under API. Check that the active AI-HIVE account can use realtime Qwen and has credits. Pause after a 429. Reconnect later after a 502 or upstream error.
Mac permissions look correct|Check whether the enabled entry belongs to the running copy. Quit older copies. Review Screen Recording and Accessibility in Privacy & Security. Select 复制应用路径 in the setup guide. Remove only the old Qing entry. Click +, press Shift + Cmd + G and paste the path. Add this copy, relaunch and recheck.
I see the window but get answers only|Enable 边聊边做 and choose 允许操作并开始 for this call. On Windows try a normal browser window. Restore a minimized or covered window and select it again. Avoid protected surfaces.
The target changed or a click failed|Wait for motion to settle. Open the right menu and say the exact label. Collapse panels with duplicate labels. Issue a new instruction if approval expired. Check the result before retrying an action with no obvious visual change.
Report a problem|Include your OS, processor, Qing version, steps, expected result and error text. Remove keys, account information, personal messages and private screenshots before posting.
""")
add('engineering',"""
实现原理
全双工语音如何变成一次可中断的点击？
以「帮我打开这个项目的详细信息」为例。用户说的是意图，按钮上写的是「详情」。千问提出候选文字，轻点在本机验证位置，用户决定是否执行。
语音和画面同时到达|轻点通过 AI-HIVE 的 WebSocket 连接 qwen3.8-omni-flash-realtime。16 kHz 单声道语音持续上行，24 kHz 回答可同时播放。共享后，本机向系统请求每秒 10 帧，实际速度由系统决定。说话期间，千问约每秒收到一张 JPEG，快速变化可能遗漏。
新指令让旧任务失效|本机按 16 毫秒分析音量，检测到新一轮语音时先取消未完成的动作，再识别新指令。迟到的工具建议不能继承上一轮的确认。当前轮没有明确的本机命令时，模型无法单独发起操作。
从文字找到目标|直接说出按钮名时，优先在本机用 OCR 寻找唯一匹配。需要理解意图时，千问用 select_control 建议控件原文。轻点核对文字，把位置标出来让人确认。找不到时，单步任务可能交给 GPT-6.3 Astra 再定位。
执行前后各看一次|确认后，核对窗口身份与最新画面。若位置已经变化，取消旧点击。系统发出输入后再读取画面，变化不明确时停止，避免重复。工具只回传有限状态。看到「画面已更新」后，仍应核对实际结果。
其他软件如何接入|工作台可用 MCP 读取工具定义，用已接入的 CLI 处理文件，也能通过窗口操作已有软件。实时通话只操作本次选定的窗口，不会自行切换到其他应用。
""","""
Architecture
From a full-duplex voice turn to an interruptible desktop click
A user asks for project information. The control is labeled 详情. Qwen suggests that label, Qing checks the location locally, and the user approves the action.
Parallel streams|Qing connects to qwen3.8-omni-flash-realtime over the user’s AI-HIVE WebSocket. Mono 16 kHz audio travels upstream while 24 kHz responses play. Local capture requests 10 fps. During speech Qwen receives about one JPEG per second. Brief changes may be missed.
Interrupt before transcription|A local detector analyzes 16 ms audio windows. A new utterance cancels pending work before recognition. Late tool output cannot inherit an earlier approval. A tool reply alone cannot start a job.
Ground the label|Exact commands can match a unique local OCR label. For an inferred click, select_control suggests visible text. Qing checks it against the window and requests approval. A single unresolved step may use GPT-6.3 Astra for additional grounding.
Check the view twice|Qing rechecks the target and current image before execution. After input it looks for a visible change. If the evidence is ambiguous it stops. A changed view tells you to verify the result.
Other adapters|In the workspace, MCP exposes tools, supported CLI adapters process files and desktop control operates windows. A live call stays within one selected window.
""")
add('tests',"""
实测与复现
轻点 1.2.0 实测录像、延迟和验证方法
以下测试在 Intel Mac 上进行。轻点连接真实 AI-HIVE，在隔离的 Chrome 窗口操作合成项目表。测试程序注入合成普通话并按确认键，点击、输入与滚动由轻点执行。
连续点击与插话|说「点击数据，然后点击筛选」。检查展开后才出现的第二个按钮和筛选结果。随后要求向下滚动三次，第一步后改口。一次录像中，从新语音开始到本地标记中断为 147 毫秒，余下两步取消，页面随后回到顶部。
同一句指令，两条定位路径|说「帮我打开这个项目的详细信息」。从识别完成到出现确认，GPT 视觉定位一次为 10.941 秒。千问建议加本机核对的三次结果为 1.923、1.662 和 1.604 秒。计时不含说话、等待人确认和点击时间。
输入框也会等得更久|「帮我在搜索框输入蓝色兔子」这次，本机没有稳定认出已聚焦的输入框，转交视觉模型后用了 12.51 秒才显示确认。遇到延迟先看状态，避免反复发令。输入后核对文字，再自行决定是否提交。
检查覆盖的范围|录像来自 1.2.0。新版 1.2.5 的 371 项自动化测试通过，Apple 芯片 Mac 安装包通过 22 项，Windows x64 通过 24 项。云测未覆盖真人语音。
如何理解数字|样本少，设备、网络和窗口状态都会改变耗时。以上结果不代表平均速度、服务可用率或与其他产品的性能对比。物理麦克风回声和任意跨软件连续语音操作尚未验证。
""","""
Tests and recordings
Qing 1.2.0 recordings, latency and reproduction steps
On an Intel Mac, Qing connected to AI-HIVE and operated an isolated Chrome window with sample data. A harness injected synthesized Mandarin and approved prompts. Qing performed the clicks, scrolling and typing.
Click and interrupt|Ask for the data panel and filter. Then request three scrolls down. Interrupt after the first. In one recording, local cancellation was marked 147 ms after the injected speech began. Two pending steps were canceled and the page returned to the top.
Same request, two paths|For 帮我打开这个项目的详细信息, GPT visual grounding took 10.941 s in one run. Qwen suggestions with local verification took 1.923, 1.662 and 1.604 s. Timing runs from recognition to the review prompt and excludes speech, approval and execution.
A slower field|Local recognition missed an already focused field. The visual fallback took 12.51 s to reach approval. Wait for the status before repeating a request. Verify the filled text before submitting.
Coverage|Recordings are from 1.2.0. Qing 1.2.5 passed 371 automated tests, plus 22 Apple silicon and 24 Windows x64 package checks. The hosted tests do not include human microphone input.
Interpretation|These small samples do not establish average speed, uptime or a comparison to another product. Physical microphone echo and continuous cross-app voice actions remain unverified.
""")

def path(key):
    return '/help/'+(key+'/' if key else '')

def movie(n,en,asset):
    title=[
      ('连续点击两次，再中途改口','Two clicks and a change of direction'),
      ('核对输入，找到「详情」，停止操作','Review input, find details and stop')
    ][n-1][en]
    prefix=f'qing-120-0{n}'
    lang='en' if en else 'zh'
    return f'''<video controls preload="none" playsinline width="1480" height="848" poster="{asset(prefix+'.jpg')}" aria-label="{title}" src="{asset(prefix+'.mp4')}"><track kind="captions" label="{'English' if en else '中文'}" srclang="{lang}" src="{asset(prefix+'-'+lang+'.vtt')}"><a href="{asset(prefix+'.mp4')}">{title}</a></video>'''

def metadata(key,en,asset):
    t=lambda a,b:b if en else a
    if key=='tests':
        return {'video':[{'@type':'VideoObject','name':title,'description':desc,'thumbnailUrl':SITE+asset(f'qing-120-0{i}.jpg'),'contentUrl':SITE+asset(f'qing-120-0{i}.mp4'),'uploadDate':DATE+'T00:00:00+08:00','duration':duration,'inLanguage':'zh-CN'} for i,(title,desc,duration) in enumerate([
          (t('轻点语音连续点击与中断','Interrupting a voice command'),t('Chrome 测试表上展开数据、筛选，随后中断滚动。','Qing opens a panel, filters and changes scroll direction in Chrome.'),'PT25S'),
          (t('输入复核与实时定位','Review and grounding'),t('轻点确认中文输入，并核对千问建议的详情按钮。','Review typing and a Qwen label suggestion.'),'PT36S')],1)]}
    if key=='engineering':
        return {'about':{'@type':'SoftwareSourceCode','name':'Qing','codeRepository':GH,'license':GH+'/blob/main/LICENSE','programmingLanguage':['JavaScript','Objective-C']}}
    if not key:
        return {'hasPart':[{'@type':'TechArticle','name':v[en][1],'url':SITE+('/en' if en else '')+path(k)} for k,v in CHAPTERS.items()]}
    return {}

def showcase(en,link,asset):
    t=lambda a,b:b if en else a
    return f'''<section class="proof" id="live-drive"><div class="proof-heading">
    <div><div class="kicker">QING 1.2.5　 /　 {t('边聊边做','TALK AND ACT')}</div>
    <h2>{t('「点击数据，然后点击筛选。」','“Open Data, then Filter.”')}</h2></div>
    <a href="{link(path("live-drive"))}">{t('照着试一次','Try the walkthrough')} →</a></div>
    <p>{t('说完一句，轻点在 Chrome 里连续点两次。它往下滚时，你可以随时改口。','One spoken instruction. Two clicks in Chrome. Change direction while Qing scrolls.')}</p>
    {movie(1,en,asset)}
    <div class="proof-under"><a href="{link('/help/chrome-voice-control/')}">{t('按时间看操作','View timeline')} →</a><span>{t('25 秒原速实测 · 合成中文语音，轻点操作示例网页','25 s at actual speed · Synthetic Mandarin, real actions on a test page')}</span><a href="{link(path("tests"))}">{t('看第二段录像和测试条件','More footage and test setup')} ↗</a></div></section>'''

def render(en,link,page,asset):
    t=lambda a,b:b if en else a
    hub=link(path(''))
    def action(href,text):
        return f'<a href="{href}">{text} <span aria-hidden="true">↗</span></a>'
    pdf=action(PDF,t('中文版 PDF 手册','PDF in Chinese'))
    lab=action(link(path('lab')),t('打开浏览器练习表','Practice table'))
    commands=action(link('/guides/voice-commands/'),t('12 句语音口令','12 Mandarin commands'))
    def nav(current):
        items=[('',t('帮助中心','Help center'))]+[(k,v[en][0]) for k,v in CHAPTERS.items()]
        return '<aside class="h-nav">'+''.join(f'<a href="{link(path(k))}"'+(' aria-current="page"' if k==current else '')+f'>{name}</a>' for k,name in items)+pdf+'</aside>'
    heading=t('轻点帮助中心','Qing Help Center')
    desc=t('从安装轻点、连接 AI-HIVE，到用中文让电脑点击和滚动。查看权限排查、实测录像、实时语音原理与 PDF 使用手册。','Install Qing, set up AI-HIVE, try voice control in Chrome and resolve permission issues. Explore technical notes, recordings and the PDF handbook.')
    def keywords(chapter):
        return esc(' '.join(' '.join(row) for row in chapter[3]+[chapter[4]]))
    cards=''.join(f'<a data-search="{keywords(v[en])}" href="{link(path(k))}"><small>0{i}　/　{v[en][0]}</small><strong>{v[en][1]}</strong><span>{v[en][2]}</span></a>' for i,(k,v) in enumerate(CHAPTERS.items(),1))
    body=f'''<article class="h-home"><div class="kicker">QING　 /　 1.2.5</div><h1>{heading}</h1><p>{desc}</p>
    <div class="h-actions">{pdf}{lab}{commands}{action(link('/guides/'),t('全部教程与工具','All guides and tools'))}</div>
    <div class="h-actions">{action(link('/help/chrome-voice-control/'),t('视频 · 连续点击与改口','Video · Click and interrupt'))}{action(link('/help/qwen-screen-input/'),t('视频 · 确认输入与定位','Video · Review and input'))}</div>
    <label class="h-search" hidden><input type="search" placeholder="{t('搜索权限、千问、语音、Chrome…','Search permissions, Qwen, voice…')}" aria-label="{t('搜索帮助文档','Search help')}"></label>
    <div class="h-grid">{cards}</div><p id="nohelp" hidden role="status">{t('没找到对应章节。试试「权限」或「点击」，也可以浏览全部教程。','No matching chapter. Try “click” or “voice”, or browse all guides.')}</p></article>'''
    page(path(''),heading+t('｜安装、语音控制、常见问题与 PDF 手册',' | Setup, voice control and troubleshooting'),desc,body)
    for i,(key,v) in enumerate(CHAPTERS.items(),1):
        label,title,desc,rows,note=v[en]
        extra=''
        if key=='setup':
            extra=action(link('/')+'#download',t('选择安装包','Choose a build'))+action('https://ai-hive.cn/platform/keys',t('创建 API 密钥','Create an API key'))+action(link('/guides/hive-account/'),'AI-HIVE')
        if key=='troubleshooting':
            extra=action(link('/guides/mac-permissions/'),'macOS')+action(link('/guides/windows-desktop/'),'Windows')+action(GH+'/issues',t('反馈问题','Report an issue'))
        if key=='engineering':
            extra=action(link('/guides/architecture/'),t('完整技术报告','Full report'))+action(GH+'/blob/v1.2.5/app/live-drive.cjs','live-drive.cjs')+action(GH+'/blob/v1.2.5/app/duplex.cjs','duplex.cjs')
        if key=='tests':
            extra=lab+action(GH+'/blob/v1.2.5/tests/live-drive.test.cjs',t('自动化测试源码','Test code'))
        if key in ('control','live-drive'):
            extra=lab+action(link(path('tests')),t('原速实测录像','Recordings'))+action(link('/guides/privacy/'),t('隐私说明','Privacy'))
        if key in ('live-drive','troubleshooting'):
            extra+=commands
        if key=='live-drive':
            extra+=action(link('/help/chrome-voice-control/'),t('逐步看点击','Click timeline'))
        if key=='setup':
            extra+=action(link('/download/'),t('对照安装包校验值','Compare checksums'))
        content=''
        for j,(head,text) in enumerate(rows,1):
            content+=f'<h2 id="step-{j}"><a href="#step-{j}">{esc(head)}</a></h2><p>{esc(text)}</p>'
            if key=='tests' and j in (1,3):
                dest='/help/chrome-voice-control/' if j==1 else '/help/qwen-screen-input/'
                content+=movie(1 if j==1 else 2,en,asset)+'<div class="h-actions">'+action(link(dest),t('按时间看这段实测','Watch with timeline'))+'</div>'
            if j==2 and key in ('live-drive','control'):
                file='qing-consent.png' if key=='live-drive' else 'qing-approve.png'
                content+=f'<img class="h-shot" loading="lazy" alt="{esc(head)}" src="{asset(file)}">'
        nxt=list(CHAPTERS)[i] if i<len(CHAPTERS) else ''
        nxtlabel=CHAPTERS[nxt][en][0] if nxt else heading
        body=f'''<div class="h-wrap">{nav(key)}<article class="h-article">
        <div class="kicker"><a href="{hub}">{heading}</a>　 /　 0{i}　 /　 v1.2.5</div>
        <h1>{title}</h1><p class="h-lead">{desc}</p><div class="h-actions">{extra}</div>{content}
        <div class="h-note"><b>{note[0]}</b><p>{note[1]}</p></div>
        <div class="h-next"><a href="{hub}">← {heading}</a><a href="{link(path(nxt))}">{nxtlabel} →</a></div>
        </article></div>'''
        page(path(key),title+' | '+heading,desc,body)
    title=t('用轻点试一试项目进度表','Qing practice table')
    desc=t('在单独的浏览器窗口练习语音点击、滚动与输入。表内全是示例项目。刷新页面即可重置。','Practice the Qing voice walkthrough with sample projects. The Chinese control labels match the spoken commands. Reload to reset.')
    body=f'''<article class="h-lab"><a href="{link(path('live-drive'))}">← {t('返回操作说明','Walkthrough')}</a><h1>{title}</h1><p>{desc}</p>
    <div class="lab-tools"><button id="lab-data">数据</button><button hidden id="lab-filter">筛选</button><button id="lab-detail">详情</button><input aria-label="搜索框" placeholder="搜索框" autocomplete="off" maxlength="80"><output aria-live="polite">{t("35 个示例项目 · 刷新还原","35 sample projects · Reload to reset")}</output></div>
    <noscript>{t("打开 JavaScript 才能练习。","Enable JavaScript to practice.")}</noscript><div id="lab-rows"></div></article>'''
    page(path('lab'),title+t('｜Chrome 语音操作练习',' | Voice controls in Chrome'),desc,body)
