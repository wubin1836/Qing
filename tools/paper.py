"""Publish the versioned engineering notes from docs/ in both languages."""
from html import escape
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
VERSION = '0.9.0'
ROUTE = '/guides/architecture/'


def figure(english):
    def t(zh, en):
        return escape(en if english else zh)
    title = t('轻点的三条执行路径与结果验证', 'Qing execution paths and verification')
    boxes = [
        (44, 162, 208, '01', t('意图与授权', 'Request'), t('文本 · 语音 · 窗口', 'Input & approval')),
        (324, 49, 248, 'A', 'MCP', t('工具定义与参数', 'Tool schema')),
        (324, 162, 248, 'B', 'CLI', t('命令适配器', 'Command adapter')),
        (324, 275, 248, 'C', 'Computer Use', t('定位目标窗口', 'Window target')),
        (644, 162, 220, '03', t('检查与执行', 'Execute'), t('权限 · 参数 · 目标', 'Check target & scope')),
        (936, 162, 220, '04', t('验证结果', 'Verify'), t('回执 · 文件 · 画面', 'Receipt, file or view')),
    ]
    svg = [f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 454" width="1200" height="454" role="img" aria-labelledby="title">
<title id="title">{title}</title>
<defs>
 <linearGradient id="bg" x2="1" y2="1"><stop stop-color="#0e1d38"/><stop offset="1" stop-color="#080f20"/></linearGradient>
 <pattern id="grid" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M26 0H0V26" fill="none" stroke="#9ec8ff" stroke-opacity=".095"/></pattern>
 <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#83b4ff"/></marker>
</defs>
<rect width="1200" height="454" rx="23" fill="url(#bg)"/><rect width="1200" height="454" rx="23" fill="url(#grid)"/>
<g font-family="Menlo,Consolas,monospace" font-size="16" fill="#a3c4ff" letter-spacing="2">
<text x="46" y="46">FIG. 01 / QING</text><text x="1154" y="46" text-anchor="end">v{VERSION}</text>
</g>
<g stroke="#82b0ff" stroke-width="2" fill="none" marker-end="url(#arrow)">
<path d="M252 209H321"/><path d="M285 209V108Q285 96 297 96H321"/><path d="M285 209V310Q285 322 297 322H321"/>
<path d="M572 96H596Q608 96 608 108V310Q608 322 596 322H572" marker-end="none"/>
<path d="M572 209H641"/><path d="M864 209H933"/>
<path d="M1046 256V395Q1046 409 1032 409H162Q148 409 148 395V259" stroke-dasharray="7 6" stroke="#6eddd0"/>
</g>
<circle cx="285" cy="209" r="5" fill="#94beff"/><circle cx="608" cy="209" r="5" fill="#94beff"/>
<g font-family="system-ui,Segoe UI,PingFang SC,Microsoft YaHei,sans-serif" text-anchor="middle">
<rect x="392" y="386" width="416" height="46" rx="22" fill="#112a39" stroke="#296771"/>
<text x="600" y="416" font-size="19" fill="#83f5df">{t('目标变化时，重新观察或交还用户','Recheck or hand back if the target changes')}</text>''']
    for x, y, w, n, name, sub in boxes:
        accent, fill, stroke = ('#80ebd2', '#102e37', '#3a9389') if n == '04' else ('#8dbaff', '#142948', '#42628d')
        if n.isalpha():
            n = '02' + n
        svg.append(f'''<g transform="translate({x} {y})">
<rect width="{w}" height="94" rx="16" fill="{fill}" stroke="{stroke}" stroke-width="1.4"/>
<text x="12" y="19" text-anchor="start" font-size="12" fill="{accent}" font-family="monospace">{n}</text>
<text x="{w//2}" y="44" font-size="24" font-weight="600" fill="#f4f8ff">{name}</text>
<text x="{w//2}" y="73" font-size="17" fill="#bbcee7">{sub}</text></g>''')
    svg.append('</g></svg>\n')
    name = 'architecture-en.svg' if english else 'architecture-zh.svg'
    (ROOT/'website'/'assets'/name).write_text('\n'.join(svg), encoding='utf-8')
    return name


def render(english, github, asset):
    """Read the small Markdown subset used in the report. Reject unknown paths."""
    def t(zh, en):
        return en if english else zh
    prefix = t('', '/en')
    doc = t('architecture.md', 'architecture.en.md')
    diagram = asset(figure(english))
    md = (ROOT/'docs'/doc).read_text(encoding='utf-8')
    blocks = md.strip().split('\n\n')
    title = blocks[0].removeprefix('# ')
    description = blocks[1]
    def inline(text):
        def format_token(m):
            code, label, href = m.groups()
            if code is not None:
                return '<code>'+escape(code)+'</code>'
            if href.startswith('../'):
                src = href[3:]
                path = (ROOT/src).resolve()
                if ROOT not in path.parents or not path.exists():
                    raise ValueError(href)
                kind = 'tree' if path.is_dir() else 'blob'
                href = f'{github}/{kind}/v{VERSION}/{src}'
            elif not href.startswith('https://'):
                raise ValueError(href)
            return f'<a href="{escape(href)}">{escape(label)}</a>'
        pattern = re.compile(r'`([^`\n]+)`|\[([^\]\n]+)\]\(([^)\n]+)\)')
        result = []
        start = 0
        for m in pattern.finditer(text):
            result.extend((escape(text[start:m.start()]), format_token(m)))
            start = m.end()
        return ''.join(result) + escape(text[start:])

    toc, sections = [], []
    for block in blocks[3:]:
        if block.startswith('## '):
            i = len(toc)
            heading = block[3:]
            label = re.sub(r'^\d\d ', '', heading)
            anchor = f'sec-{i:02d}'
            toc.append(f'<a href="#{anchor}"><span>{i:02d}</span>{escape(label)}</a>')
            sections.append(f'<h2 id="{anchor}"><a href="#{anchor}"><span>{i:02d}</span>{escape(label)}</a></h2>')
        elif block.startswith('!['):
            alt = escape(block[2:block.index(']')])
            sections.append(f'<figure><a href="{diagram}"><img src="{diagram}" width="1200" height="454" alt="{alt}"></a><figcaption>{alt}　↗</figcaption></figure>')
        elif block.startswith('```'):
            assert block.endswith('```')
            lines = escape('\n'.join(block.splitlines()[1:-1]))
            sections.append(f'<pre><code>{lines}</code></pre>')
        elif block.startswith('|'):
            rows = []
            for i, line in enumerate(block.splitlines()):
                if i == 1:
                    continue
                tag = 'td' if i else 'th'
                cells = ''.join(f'<{tag}>{inline(c.strip())}</{tag}>' for c in line.strip('|').split('|'))
                rows.append(f'<tr>{cells}</tr>')
            sections.append(f'<div class="matrix" tabindex="0"><table><thead>{rows[0]}</thead><tbody>{"".join(rows[1:])}</tbody></table></div>')
        else:
            cls = 'sources' if re.match(r'^\[\d\d\]',block) else 'formula' if block.startswith('`') else ''
            sections.append(f'<p class="{cls}">{inline(block)}</p>')
    assert len(toc) == 10
    paper = f'''<article class="paper">
<div class="paperhead"><div class="eyeline">QING　/　TECHNICAL REPORT　·　v{VERSION}</div>
<h1>{escape(title)}</h1><p>{escape(description)}</p>
<div class="pubactions"><a href="{github}/blob/main/docs/{doc}">{t('在 GitHub 阅读','Read on GitHub')} ↗</a><button id="print">{t('打印或保存 PDF','Print or save PDF')}</button></div></div>
<div class="paperbody"><aside><b>{t('本文目录','CONTENTS')}</b>{''.join(toc)}</aside>
<div class="manuscript">{''.join(sections)}
<a class="backcase" href="{prefix}/#demo">{t('返回三组案例','Explore the three cases')} →</a></div></div></article>'''
    feature = f'''<a class="paperlink" href="{prefix}{ROUTE}">
<div><div class="eyeline">TECHNICAL REPORT　/　v{VERSION}</div>
<h3>{t('为什么点击前要再看一眼？','Why look again before a click?')}</h3>
<p>{t('按钮移了位置、窗口被遮挡，原来的坐标就可能失效。跟随一条指令，看看轻点怎样选择工具、复核目标，再验证结果。','A moving button can invalidate a perfectly good plan. Trace one request from tool selection through window checks to a verified result.')}</p>
<strong>{t('阅读技术报告','Read the technical report')}　→</strong></div>
<img loading="lazy" src="{diagram}" width="1200" height="454" alt="{t('轻点任务执行架构图','Qing execution diagram')}"></a>'''
    return title, description, paper, feature
