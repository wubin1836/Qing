"""Short utterances, expected results and evidence for Qing's live window mode."""
from html import escape as esc

SLUG='voice-commands'
PATH='/guides/'+SLUG+'/'
def summary(t):
    return (t('怎么用语音控制电脑？12 句中文口令与操作结果','12 Mandarin voice commands for desktop control'),
            t('用轻点在 Mac 和 Windows 上试语音点击、滚动、输入和中途改口。逐句查看预期结果、哪些操作要确认，以及为什么有时只回答却不点击。',
              'Try clicks, scrolling, typing and interruptions on Mac or Windows with Qing. See each Chinese phrase, its expected effect and when approval is required.'))

def render(t,link):
    groups={
        'click':t('点击与翻页','Click and navigate'),
        'scroll':t('滚动与改口','Scroll and interrupt'),
        'review':t('输入与确认','Type and review'),
        'ask':t('只问不动','Ask only')}
    # Keep Chinese strings literal in both languages. They are consumed by the desktop parser tests.
    items=[
        ('click','点击数据','在练习表上打开数据面板，看到「筛选」就成功了。','Open the data panel in the practice table. Look for 筛选 (Filter).'),
        ('click','点击数据，然后点击筛选','先打开面板，再定位新出现的按钮。检查列表里是否只剩进度超过 50% 的项目。','Open the panel, then locate the new button. Only rows over 50% should remain.',1,2),
        ('click','点击下一页','在有「下一页」按钮的列表里试。检查页码和第一条记录是否都变了。','Try a list with a 下一页 button. Verify both the page number and the first row.'),
        ('click','点击预览，然后向下滚动','适合在原窗口展开的长文档。如果预览另开了窗口，请停下并重新选择。','Expand a document with 预览 and scroll in the same window. If a new window opens, stop and select it.'),
        ('scroll','向下滚动三次','在练习表顶端开始。分三步往下看，想换方向可以直接插话。','Start at the top of the table and scroll down in three steps. Interrupt to change direction.',1,14),
        ('scroll','停一下，改成向上滚动','第一步滚动后说这句。剩下的向下动作应取消，再向上滚动一次。','Say this after the first scroll. The pending steps should stop before a single upward scroll.',1,18),
        ('scroll','向上滚动两次','从长页面下方开始。已经到顶时，画面可能不再变化，轻点会停下来。','Try two steps up from the middle of a page. Qing may stop if the view no longer changes.'),
        ('scroll','停一下','取消还没执行的动作。已经发生的点击不会撤销。要结束共享和通话，按 Esc。','Cancel pending steps. Past clicks remain. Press Esc to end both sharing and the call.'),
        ('review','帮我在搜索框输入蓝色兔子','核对输入框、位置和文字，点「确认这一步」后才填写。不会自动按回车。','Check the field, location and text. Approve to type 蓝色兔子. Qing does not press Enter.',2,2),
        ('review','帮我打开这个项目的详细信息','轻点可尝试把你的描述对应到「详情」。先看标记位置，核对项目后再确认。','Qing can suggest 详情 (Details) for your description. Check the highlighted target before approving.',2,21),
        ('ask','这是什么页面？','共享一个不含隐私的窗口。核对回答中提到的页面标题和你看到的是否一致。','Share a non-sensitive window. Compare the spoken page title with the visible heading.'),
        ('ask','筛选按钮在哪里？','这是一句提问，窗口应该保持原样。要实际点击，请说出明确动作和按钮原文。','A question should leave the page unchanged. To click, name the action and the exact button label.')]
    def card(i,row):
        group,phrase,cn,en,*proof=row
        evidence=''
        if proof:
            n,second=proof
            watch=link('/help/'+('chrome-voice-control' if n==1 else 'qwen-screen-input')+'/')
            evidence=f'<a href="{watch}?t={second}#player">{t("看实测","Watch test")} · 0:{second:02} ↗</a>'
        return f'''<section data-voice="{group}" id="cmd-{i}"><div><span>{i:02}　{groups[group]}</span>{evidence}</div>
        <h3 lang="zh-CN">{esc(phrase)}</h3><p>{esc(t(cn,en))}</p>
        <button type="button" hidden aria-label="{t("复制口令","Copy phrase")} {i}">{t("复制口令","Copy phrase")}</button></section>'''
    tabs=''.join(f'<button type="button" aria-pressed="{str(k=="all").lower()}" data-match="{k}">{v}</button>' for k,v in [('all',t('全部','All')),*groups.items()])
    return f'''<div class="voicebook">
    <h2>{t('第一次用，先选好窗口','Before your first command')}</h2>
    <p>{t('在 Chrome 中打开练习表。回到轻点，依次选「实时对话」「一起看窗口」，选中练习表，打开「边聊边做」，点击「允许操作并开始」。每次只控制一个窗口，最长 3 分钟。','Open the practice table in Chrome. In Qing, select 实时对话 → 一起看窗口, choose that window, turn on 边聊边做 and select 允许操作并开始. One window per call, up to three minutes.')}</p>
    <div class="extras"><a href="{link('/help/chrome-voice-control/')}#try">{t('在线试试改口','Try an interruption')} →</a><a href="/help/lab/" target="_blank" rel="noopener">{t('打开中文练习表','Open Chinese practice table')} ↗</a><a href="{link('/help/live-drive/')}">{t('查看授权步骤','Review permissions')} →</a></div>
    <h2>{t('想让电脑做什么？','What should the computer do?')}</h2>
    <p>{t('下面是说给轻点听的中文口令。复制只会保存文字，网页不会调用麦克风或控制电脑。带时间的口令附有原速录像，其他示例需要你在对应页面试用。','Say these phrases in Mandarin. Copying only copies text. This page never accesses your microphone or desktop. Timed links point to recordings. Other phrases are examples to try on matching pages.')}</p>
    <div class="voice-filter" hidden><input type="search" aria-label="{t('搜索口令','Find a phrase')}" placeholder="{t('搜索口令或结果，例如 输入、翻页、确认','Search by phrase or action')}"><div>{tabs}</div><output aria-live="polite"></output></div>
    <div class="voice-list">{''.join(card(i,row) for i,row in enumerate(items,1))}</div>
    <h2>{t('只想让轻点安静，还是想停下操作？','Silence the reply or stop the task?')}</h2>
    <p>{t('点「打断」可以忽略正在等待或播放的回复，当前操作仍会继续。想取消后续步骤和当前回复，点「停止操作」。这两种方式都保留通话。按 Esc 则结束通话和共享。已经点过的按钮、输入的内容不会自动撤销。','打断 dismisses a pending or spoken reply while actions continue. 停止操作 cancels the reply and pending steps together. Both keep the call open. Esc ends the call and sharing. Completed clicks and typing remain in place.')}</p>
    <h2>{t('为什么有时会停下来等我确认？','When will Qing stop for approval?')}</h2>
    <p>{t('在已授权的窗口中，滚动和本机唯一匹配的部分导航按钮可以直接执行。输入文字、模型建议和其他点击需要逐次确认。等待超过 15 秒或中途改口后，旧确认会失效。','In an authorized window, scrolling and some uniquely matched local navigation clicks can proceed directly. Text entry, model suggestions and other clicks require review. Approvals expire after 15 seconds or a change of instruction.')}</p>
    <p>{t('如果轻点只回答却没有动作，先问「这是什么页面？」验证窗口，再试一次滚动。滚动有效但点击失败时，查看按钮是否同名、被遮挡，或已换到另一个窗口。','If Qing only answers, ask what page it sees and try scrolling. If scrolling works but clicks fail, look for duplicate labels, covered buttons or a different window.')}</p>
    <div class="extras"><a href="{link('/help/troubleshooting/')}">{t('按现象排查','Diagnose the issue')} →</a><a href="{link('/download/')}">{t('选择轻点安装包','Download Qing')} ↓</a></div>
    </div>'''
