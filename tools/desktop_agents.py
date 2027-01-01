"""Shared editorial references for the comparison, source links and structured data."""
from html import escape

COMPARE = 'desktop-agents'
TOPICS = ('skydive', 'muse', 'miniskydive', 'personal-agent')
PAGES = (COMPARE,) + TOPICS
REVISED = '2026-12-31'
PROJECTS = {
    'skydive': ('OpenAI · Skydive', 'https://openai.com/index/meet-skydive/'),
    'muse': ('Meta · Muse', 'https://ai.meta.com/muse/'),
    'miniskydive': ('MiG-NJU · MiniSkydive', 'https://github.com/MiG-NJU/MiniSkydive'),
    'personal-agent': ('轻点 Qing · GitHub', 'https://github.com/wubin1836/Qing'),
}
RELATED = {
    COMPARE: ('install', 'privacy', 'architecture'),
    'skydive': (COMPARE, 'computer-use', 'realtime'),
    'muse': (COMPARE, 'personal-agent', 'bilibili-digest'),
    'miniskydive': (COMPARE, 'mcp-cli', 'install'),
    'personal-agent': (COMPARE, 'ai-memory', 'privacy'),
}

def sources(en):
    refs = dict(PROJECTS)
    if not en:
        refs['skydive'] = ('OpenAI · Skydive', 'https://openai.com/zh-Hans-CN/index/meet-skydive/')
    return refs

def metadata(slug, en):
    refs = sources(en)
    keys = TOPICS if slug == COMPARE else (slug,)
    return dict(dateModified=REVISED, citation=[refs[k][1] for k in keys])

def comparison(t):
    return (
        t('Skydive、Muse、MiniSkydive 和轻点，怎么选？',
          'Skydive, Muse, MiniSkydive or Qing?'),
        t('想让 AI 看着屏幕教你操作、记住你的习惯，还是接管一段工作？对照四个项目的入口、使用场景和下载方式，也可以在这里核对 mosedive 这个名称。',
          'Compare four personal agents by how you work, where to get them and what to test. If you searched for “mosedive”, check the project names here.'),
        [t('准备两条样例记录。周一，原定周五发布。周三，发布日期改为下周二，负责人仍待确认。把它们放进同一个测试文档，先别接入真实邮箱。',
           'Create a test document with two notes. On Monday the launch was planned for Friday. On Wednesday it moved to next Tuesday, with the owner still unknown. Keep your real inbox disconnected.'),
         t('把下面的指令和两条记录交给助手。合格的草稿会写清日期从周五改到下周二，保留“负责人待确认”，不会编出人名。',
           'Give each assistant the notes and the prompt below. Look for the change from Friday to next Tuesday and an explicit “owner pending”. Check that no name was invented.'),
         t('再把“下周二”改为“下周三”。观察助手能否纠正旧日期、保留其他字段，并停在草稿。记下自己要修改的地方，再决定用哪一个。',
           'Change “next Tuesday” to “next Wednesday”. Check that only the date changes and the result stays a draft. Count the edits you still need to make.')],
        '周一记录：原定周五发布。周三记录：改到下周二发布，负责人待确认。请写一封两句话的通知草稿，写清原计划、最新安排和负责人。只在对话里给我草稿。',
        'ask')

def chooser(t, link, en):
    rows = [
        ('skydive', t('边看屏幕边问下一步','Ask about a live screen'),
         t('Skydive 是 ChatGPT 的桌面体验。想用语音打断、边看边操作，先查看 OpenAI 说明。想在自己的电脑上用中文分步确认，可以对照轻点的窗口指引。',
           'For voice and on-screen help in ChatGPT, check OpenAI’s Skydive overview. For step-by-step guidance in Chinese, try Qing with a selected window.'),
         t('国产 Skydive 选型','Explore window guidance')),
        ('muse', t('让助手跟进日常事务','Keep up with personal tasks'),
         t('Meta Muse 提供跨设备的个人助手体验。如果你更关心一份周报怎么沿用自己的格式，可以先试轻点的本机记忆，检查它记住了哪些偏好。',
           'Meta presents Muse as a personal agent across devices. To reuse a report style on your computer, inspect the preferences in Qing’s local memory.'),
         t('国产 Muse 选型','Compare personal assistants')),
        ('miniskydive', t('自己搭建，查看源码','Build from source'),
         t('MiniSkydive 是 MiG-NJU 的开源项目。先在仓库核对系统和模型要求，再比较轻点的安装包、MCP 工具与 CLI 接入方式。两者分别维护。',
           'Check OS and model requirements in the MiG-NJU repository, then compare installers and MCP and CLI support in Qing. These projects are maintained separately.'),
         t('对比两个开源项目','Compare both open-source projects')),
        ('personal-agent', t('在 Mac 或 Windows 上直接用','Get started on Mac or Windows'),
         t('轻点 Qing 是国内独立开发的 Personal Agent。可以让它把资料整理成草稿，再按需授权操作选定窗口。客户端开源免费，云端模型另计费。',
           'Qing is an independent, open-source personal agent from China. Draft from your notes, then grant access to a selected window if needed. The client is free and providers charge for model use.'),
         t('试用个人助手工作流','Try a personal agent workflow'))]
    html = '<div class="agentGrid">'
    for key, use, copy, action in rows:
        name, url = sources(en)[key]
        html += f"""<section><a class="agentSource" href="{url}">{escape(name)} ↗</a>
<h2>{use}</h2><p>{copy}</p><a class="agentMore" href="{link('/guides/'+key+'/')}">{action} →</a></section>"""
    return html + '</div>'

def context(slug, t, link, en):
    if slug == COMPARE:
        anchor = t('在找 mosedive？核对项目名称', 'Searching for mosedive? Check the name')
        return f'<div class="extras"><a href="#mosedive">{anchor} ↓</a></div>' + chooser(t, link, en)
    if slug == 'skydive':
        question = t('想下载 Skydive 中国版，应该去哪里？', 'Where can I find Skydive or a Chinese alternative?')
        answer = t('想使用 ChatGPT 里的 Skydive，请从上方 OpenAI 介绍页进入。想用中文操作本机软件，可以下载独立开发的轻点。实时语音和日常任务都通过你自己的 AI-HIVE 账号使用。客户端免费，模型按用量计费。',
                   'For Skydive in ChatGPT, follow the OpenAI link above. For desktop control in Chinese, Qing is a separate download. Your AI-HIVE account handles both realtime voice and regular cloud tasks. The client is free. Model fees apply.')
    elif slug == 'muse':
        question = t('在找 Muse 中国版，怎么判断轻点适不适合？', 'When would Qing fit your workflow?')
        answer = t('如果需要的是 Meta 的产品，请先查看上方 Muse 介绍。轻点专注于 Mac 和 Windows 上的任务。比如你想跟进一位博主，把更新整理成能逐条核对出处的邮件，先用下面的指令测试，整个过程不必给出收件人。',
                   'For Meta’s product, use the Muse link above. Qing focuses on Mac and Windows tasks. To follow a creator’s updates, try drafting a digest with a source for every item. The test needs no recipient address.')
    elif slug == 'miniskydive':
        question = t('想先读源码，还是先试安装包？', 'Source code or a ready-made build?')
        answer = t('研究语音、屏幕交互与扩展时，可从上方 MiniSkydive 仓库的 README 开始。要试轻点，先选与你的系统匹配的安装包，再打开「软件与工具」核对能用的 MCP 服务与 CLI 命令。工具仍需各自的安装和授权。',
                   'Start with the MiniSkydive README to explore voice and screen interaction. To try Qing, choose a matching installer, then check Software and tools for available MCP services and CLI commands. Individual tools may need setup and authorization.')
    else:
        question = t('先教它一个偏好', 'Start with one preference')
        answer = t('输入“请记住我喜欢先写风险，再写进展”，在弹出的本机记忆里核对内容。下次输入“你记得我什么”就能检查。阶段性的项目数据留在本周材料里，避免旧日期或金额进入长期偏好。',
                   'Enter “请记住我喜欢先写风险，再写进展” to ask for risks first and progress second. Review the local entry. Type “你记得我什么” to inspect it later. Keep changing dates and amounts in this week’s notes.')
    return f'<section class="agentNote"><h2>{question}</h2><p>{answer}</p></section>'

def note(slug, t):
    headings = {
        COMPARE: ('搜到 mosedive，怎么确认项目？', 'Looking for “mosedive”?'),
        'skydive': ('轻点的实时对话能直接点按钮吗？', 'Can realtime voice click a button?'),
        'muse': ('想要中国的 Muse，哪些信息可以留在本机？', 'Which preferences can stay on your device?'),
        'miniskydive': ('下载前，怎样确认选对了版本？', 'Which Qing build should I download?'),
        'personal-agent': ('怎么判断个人助手真的记住了偏好？', 'How can I test whether a preference was saved?')}
    paragraphs = {
        COMPARE: ('目前还无法确认有一款正式名称为 mosedive 的桌面助手。记得是在 ChatGPT 里使用的，可以核对 OpenAI 的 Skydive。记得是在 GitHub 看到的，可以查找 MiG-NJU/MiniSkydive。若你找的是抱着纸飞机的蓝兔子，项目是轻点 Qing，仓库为 wubin1836/Qing。',
                  'We could not verify a desktop assistant named “mosedive”. If you saw it in ChatGPT, check Skydive. For an open-source project on GitHub, look for MiG-NJU/MiniSkydive. The blue rabbit with a paper plane belongs to Qing at wubin1836/Qing.'),
        'skydive': ('实时对话默认回答。要控制当前窗口，请在预览中打开「边聊边做」并单独授权。开启「一起看窗口」后，说话期间约每秒发送一张选定窗口的画面，快速变化可能遗漏。按 Esc 结束，再用「指给我」核对目标，或在「帮我做」中授权操作。',
                     'Live calls start in Q&A mode. Enable 边聊边做 and approve control to act in the selected window. With window sharing enabled, Qing sends roughly one frame per second while you speak. Fast changes can be missed. Press Esc to end the session, then use Guide to verify a target or Act to delegate.'),
        'muse': ('轻点按账户在本机保存称呼、写作风格和操作偏好。你可以在记忆设置里查看、修改或删除。云端个性化默认关闭。使用在线模型时，任务所需的资料仍可能发送给服务商，先移除私人信息。',
                 'Qing stores names, writing style and workflow preferences locally per account. Inspect, edit or delete them in memory settings. Cloud personalization starts off. Remove private details before sending task materials to an online model.'),
        'miniskydive': ('在 Mac 的「关于本机」里查看芯片。macOS 14 及以上按 Apple 芯片或 Intel 选择，Windows 选 x64。只使用对应项目发布的安装包和校验值，轻点与 MiniSkydive 的文件不能混用。',
                        'Check About This Mac for Apple silicon or Intel on macOS 14 or later. On Windows, Qing ships an x64 build. Match files to checksums from the same project and release.'),
        'personal-agent': ('在记忆设置中确认保存了“风险放第一段”。新建对话，给一份标题顺序打乱的周报，只要求整理。对照输出首段，再删除该偏好，查看记忆列表是否同步更新。测试时只使用示例资料。',
                           'Check that “risks first” appears in memory. Open a new chat with a sample report in a different order. Ask for a rewrite without naming the format. Check the first paragraph, then delete the preference and verify the memory list.')}
    anchor = ' id="mosedive"' if slug == COMPARE else ''
    return f'<section class="agentNote"{anchor}><h2>{t(*headings[slug])}</h2><p>{t(*paragraphs[slug])}</p></section>'
