"""Bilingual worked examples for the three existing use cases."""
import json
from pathlib import Path
from html import escape as esc

def render(slug,en,link):
    def t(zh,us):return us if en else zh
    if slug=='qianchuan-wps':
        # Same inputs as the published spreadsheet, including the two different denominators.
        sample=json.loads(Path(__file__).with_name('store-example.json').read_text())
        labels=sample['headers'][en][1:5]
        head=''.join(f'<th scope="col">{esc(text)}</th>' for text in labels)
        rows=''
        for item in sample['metrics']:
            a,b=item['previous'],item['current']
            change=f'{(b/a-1):+.2%}'
            rows+=f'<tr><th scope="row">{esc(item["name"][en])}</th><td>{a:,}</td><td>{b:,}</td><td>{change}</td></tr>'
        body=f'''<h2>{t('WPS 样表示例，哪一笔钱要单独看？','Inside the WPS sample report')}</h2>
        <div class="case-scroll" role="region" tabindex="0" aria-label="{t('经营日报示例','Store report example')}"><table><caption>{t('前三行来自千牛，后三行来自巨量千川。金额单位为元。','Qianniu in rows 1–3 and Qianchuan in rows 4–6. Amounts in CNY.')}</caption><thead><tr>{head}</tr></thead><tbody>{rows}</tbody></table></div>
        <p>{t('消耗增长 20%，归因成交只增长 8%，两者相差 12 个百分点。若要保持原来的投产比 5，昨天花 2,400 元需要归因成交 12,000 元。实际是 10,800 元，少了 1,200 元。','Ad spend rose 20% while attributed sales rose 8%, a gap of 12 percentage points. To match the previous ROAS of 5 with CNY 2,400 of spend, attributed sales would need to reach CNY 12,000. The actual figure was CNY 1,200 short.')}</p>
        <p>{t('复盘时可以追问「把千川的计划按消耗增量排序，列出投产比下降的前三条，附上原始行号」。这需要计划明细，只有上面的汇总表时无法定位具体计划。','For the next check, rank campaigns by the increase in spend and list the top three whose ROAS fell. Ask for row numbers. The summary above cannot identify those campaigns without the underlying report.')}</p>
        <div class="extras"><a href="{link('/guides/ad-roas/')}">{t('用自己的数据算投产比','Calculate your own ROAS')} →</a></div>'''
    elif slug=='bilibili-digest':
        heading=t('一封能核对来源的 B 站追更邮件','A Bilibili digest you can verify')
        subject=t('主题　影视飓风 Tim 本周更新 · [开始日期] 至 [结束日期]','Subject · MediaStorm weekly digest · [start] to [end]')
        intro=t('本周确认有 [条数] 条新投稿。我建议先看《[视频标题]》，因为 [简介中与我关注主题相关的一句话]。','I verified [count] new uploads. Start with “[title]” because [one detail from the description that matches your interest].')
        line=t('发布于 [日期]　·　[B 站原视频链接]　·　依据 [标题 / 简介 / 已观看片段的时间点]','Published [date] · [original Bilibili link] · Source [title, description or timestamp watched]')
        body=f'''<h2>{heading}</h2>
        <p>{t('这是可替换的草稿模板。把方括号里的内容换成你刚刚核对过的资料。','Fill the brackets with details you have checked on the creator’s page.')}</p>
        <blockquote><strong>{subject}</strong><p>{intro}</p><p>{line}</p></blockquote>
        <p>{t('如果同一条视频同时出现在置顶和最新投稿里，按视频链接中的 BV 号去重。完整查看日期范围后仍为空，可以写「这七天没有看到新投稿」。页面打不开或需登录时，应写「本次未能核实」，避免误报停更。','Use the BV identifier in the URL to deduplicate pinned and recent uploads. If you checked the full date range and found no posts, say so. If login or loading failed, write “Unable to verify” instead.')}</p>
        <div class="extras"><a href="{link('/guides/web-summary/')}">{t('如何把网页整理成带来源的摘要','Summarize a page with sources')} →</a></div>'''
    else:
        assert slug=='delta-force'
        cases=[
         (t('只能打开软件','The app opens'),t('看不到目标窗口预览时，先用 Chrome 测试普通窗口的共享权限。','If no preview appears, check sharing on a normal Chrome window first.')),
         (t('能看见，指错位置','The marker misses'),t('在允许测试的静态设置页停下，等画面稳定，读出按钮的完整文字。移动或缩放后重新选窗。','Use a permitted static settings page. Wait until the view settles and name the exact button. Reselect after moving or resizing.')),
         (t('位置正确，点击无效','The marker is right but clicks fail'),t('先看是否还在等你确认。若普通练习表有效、目标界面不接受输入，记录环境并停止测试。','Check for pending approval. If the practice table works but the target rejects input, record the environment and end the test.'))]
        body=f'''<h2>{t('Windows 能打开窗口，为什么点不动？','Why can Qing open a Windows app but not click?')}</h2>
        <dl>{''.join(f'<dt>{a}</dt><dd>{b}</dd>' for a,b in cases)}</dl>
        <p>{t('复现问题时，记下轻点版本、系统版本、显示缩放、窗口模式和实际看到的结果。普通窗口测试不能证明竞技对局中的兼容性。','Record your Qing version, OS, display scale, window mode and observed result. A successful browser test does not establish compatibility during competitive play.')}</p>
        <div class="extras"><a href="{link('/help/lab/')}">{t('打开浏览器练习表','Open the practice table')} →</a><a href="{link('/help/troubleshooting/')}">{t('检查窗口权限','Check window permissions')} →</a></div>'''
    return f'<section class="case-notes" id="worked-example">{body}</section>'
