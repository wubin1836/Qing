"""Write the print layout to stdout. See print-guide.cjs for PDF generation."""
from html import escape
from pathlib import Path
from base64 import b64encode
from handbook import CHAPTERS, SITE, GH, path
def image(filename):
    raw=(Path(__file__).resolve().parents[1]/'website/assets'/filename).read_bytes()
    return 'data:image/png;base64,'+b64encode(raw).decode()
def frame(num,topic,body,style=''):
    return f'''<section class="{style}" id="p{num}"><header><strong><img src="{rabbit}"> 轻点 <b>Qing</b></strong><span>使用手册　 /　 {topic}</span></header>
    <main>{body}</main><footer><a href="{SITE}/help/">dive.infimind.com/help/　↗</a><span>QING　 /　 1.2.5　　　 {num:02d}　 /　 08</span></footer></section>'''
rabbit=image('qing.png')
print("""<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>轻点 Qing 1.2.5 使用手册 · 安装、语音控制与技术原理</title>
<style>
@page{size:A4;margin:0}
*{box-sizing:border-box}body{margin:0;color:#11274c;font-family:"PingFang SC","Microsoft YaHei",sans-serif;-webkit-print-color-adjust:exact}
section{position:relative;display:flex;flex-direction:column;width:210mm;height:296.85mm;padding:12mm 16mm;background:linear-gradient(175deg,#f1f6ff,white 27%);break-after:page}
section:last-child{break-after:auto}
header,footer,header strong,.row,.panel,.footlinks,.seq{display:flex;align-items:center;justify-content:space-between}
header,footer{flex:none;color:#4e6181;font-size:13px;letter-spacing:1.25px}
header{border-bottom:1px solid #d6e4f7;padding-bottom:14px}
header strong{color:#152f59;font-size:23px;letter-spacing:0}header b{margin-left:8px;font-size:17px;color:#4161a9}
header img{width:40px;height:40px;object-fit:contain;margin-right:9px}
footer{margin-top:auto;border-top:1px solid #dce6f2;padding-top:18px;font:12px Arial;letter-spacing:1px}
main{padding:34px 0 24px}a{color:#1c53cb;text-decoration:none}
h1,h2,h3,p{margin:0}h1{font-size:35px;line-height:1.32;letter-spacing:-1px;text-wrap:balance}
h2{font-size:20px;line-height:1.4;margin-bottom:6px}p{font-size:16px;line-height:1.78;color:#374e70;text-align:justify;overflow-wrap:anywhere}
.eyebrow{font:bold 13px Arial;color:#1f59db;letter-spacing:2px;margin:0 0 12px}
.lead{font-size:17px;margin-top:13px;line-height:1.73;color:#465f83}
.step{position:relative;padding-left:46px;margin:26px 0}
.step i{position:absolute;top:1px;left:0;font:600 15px/30px Arial;display:block;width:31px;text-align:center;background:#eaf1ff;color:#1b55d4;border-radius:9px}
.note{background:#eef5ff;padding:18px 23px;border-left:4px solid #2a64ea;border-radius:0 13px 13px 0;margin-top:20px}
.note b{color:#2050ad;font-size:16px}.note p{font-size:15px;margin-top:4px;line-height:1.74}
.footlinks{margin-top:23px;font-size:15px;font-weight:600}
.cover{background:radial-gradient(ellipse 67% 40% at 89% 24%,#d7e6ff,transparent),linear-gradient(180deg,#f5f9ff 0%,white 70%)}
.cover main{padding-top:64px}.cover h1{font-size:57px;line-height:1.23;letter-spacing:-1.6px}
.cover h1 span{color:#2158da}.cover .eyebrow{margin-bottom:22px}
.cover .lead{margin:20px 0 50px;font-size:20px}.pet{width:249px;height:249px;position:absolute;top:135px;right:54px;object-fit:contain}
.row{border-top:1px solid #d4e0f2;padding:15px 0;gap:20px;font-size:16px;line-height:1.6}
.row b{flex:1;color:#132e55;font-size:17px}.row span{font:500 14px Arial;color:#48618c}
.row em{font-size:14px;font-style:normal}.cover .footlinks{margin-top:31px}
.seq{background:#132c59;color:#fff;padding:20px 30px;border-radius:12px;margin:22px 0 10px;font-size:17px;font-weight:500}
.seq span{color:#81dcca;font-size:19px}.compact .step{margin:19px 0}.compact p{font-size:15px;line-height:1.72}.compact .lead{font-size:16px}
.preview{margin:16px 0 14px;display:flex;gap:18px;align-items:center}
.preview img{width:363px;border-radius:14px;border:1px solid #dce6f6}
.preview div{flex:1}.preview small{display:block;margin-bottom:7px;color:#2961cb;font-weight:bold;letter-spacing:1.4px}
.preview p{font-size:14px}.preview+.step{margin-top:10px}
.panel{padding:14px 0;border-bottom:1px solid #d5e2f4;gap:25px;font-size:16px;line-height:1.7}
.panel b{width:232px}.panel p{flex:1;color:#3a5271;font-size:15px}
.last h2{margin:27px 0 5px;color:#204cad}.last code{font-size:13px;font-family:Menlo,monospace;line-height:1.6;color:#183a7c}
.last .lead{margin-bottom:10px}.last .note{margin-top:26px}
#p4 main,#p6 main{padding:24px 0 10px}
#p4 .step{margin:15px 0}#p4 .preview{margin:10px 0}#p4 .preview img{width:306px}
#p4 .note{margin-top:15px;padding:13px 20px}
#p4 .footlinks{margin-top:18px}
#p6 .step{margin:15px 0}#p6 .seq{margin-top:15px}
</style><body>""")
contents=''.join(f'<a class="row" href="#p{i}"><span>0{i-1}</span><b>{data[0][0]}</b><em>{tag}</em><span>0{i}</span></a>' for i,(data,tag) in enumerate(zip(CHAPTERS.values(),['选择系统，绑定账号','一句话连续点击','什么时候需要你确认','预览、授权与连接','从声音到屏幕上的动作','如何解读延迟数据']),2))
print(frame(1,'入门与实操',f'''<img class="pet" src="{rabbit}"><div class="eyebrow">USER GUIDE　 /　 V1.2.5</div>
<h1>轻点使用手册<br><span>边聊边做。</span></h1><p class="lead">轻轻一点，让工作生活轻松一点。</p>
{contents}<a class="row" href="#p8"><span>07</span><b>桌边速查</b><em>常用口令与校验命令</em><span>08</span></a>
<div class="footlinks"><a href="{SITE}/#download">下载轻点　↗</a><a href="{SITE}/help/">在线帮助　↗</a><a href="{GH}">GitHub 源码　↗</a></div>''','cover'))
titles=['先安装，再试一句语音','让轻点连续点两次','决定何时让轻点动手','能说话，为什么点不动？','语音怎样变成一次点击？','怎样读懂实测结果？']
tags=['SETUP','TALK AND ACT','PRIVACY','TROUBLESHOOTING','ENGINEERING','EVALUATION']
for i,(k,v) in enumerate(CHAPTERS.items()):
    short,_,desc,rows,note=v[0]
    if k=='control':desc='你可以在操作开始前拒绝，也可以中途停止。'
    body=f'<div class="eyebrow">0{i+1}　 /　 {tags[i]}</div><h1>{titles[i]}</h1><p class="lead">{desc}</p>'
    if k=='live-drive':body+='<div class="seq">实时对话<span>→</span>一起看窗口<span>→</span>边聊边做<span>→</span>允许操作并开始</div>'
    if k=='engineering':body+='<div class="seq">识别指令<span>→</span>建议控件<span>→</span>复核并授权<span>→</span>执行后检查</div>'
    for n,(a,b) in enumerate(rows,1):
        if k=='control' and n==2:b='试说「帮我在搜索框输入蓝色兔子」。确认 15 秒后失效。输入和模型建议都要确认。密码、付款和发送请自己处理。'
        body+=f'<div class="step"><i>{n}</i><h2>{escape(a)}</h2><p>{escape(b)}</p></div>'
        if k=='control' and n==2:
            body+=f'''<div class="preview"><img src="{image('qing-approve.png')}"><div><small>FIG. 01　/　操作前的悬浮窗</small><p>左侧蓝点显示目标位置。先看输入文字，再决定是否点黑色按钮。不想执行就点红字「停止操作」。</p></div></div>'''
    body+=f'<div class="note"><b>{note[0]}</b><p>{note[1]}</p></div>'
    label,url=[('创建 AI-HIVE 密钥','https://ai-hive.cn/platform/keys'),('打开浏览器练习表',SITE+'/help/lab/'),('隐私说明',SITE+'/guides/privacy/'),('反馈问题',GH+'/issues'),('完整技术报告',SITE+'/guides/architecture/'),('观看两段原速录像',SITE+'/help/tests/')][i]
    body+=f'<div class="footlinks"><a href="{SITE+path(k)}">查看在线章节　↗</a><a href="{url}">{label}　↗</a></div>'
    print(frame(i+2,short,body,'compact' if i in (1,2,4,5) else 'regular'))
print(frame(8,'桌边速查',f'''<div class="eyebrow">07　 /　 QUICK REFERENCE</div><h1>把这页放在手边</h1>
<p class="lead">先<a href="{SITE}/help/lab/">打开练习表 ↗</a>，把浏览器单独放在一个窗口里。若提示画面没跟上，请重新选择窗口。</p>
<h2>试说这四句话</h2>
<div class="panel"><b>点击数据，然后点击筛选</b><p>列表只保留进度超过 50% 的项目。</p></div>
<div class="panel"><b>向下滚动三次</b><p>第一步之后，可以插话改变方向。</p></div>
<div class="panel"><b>停一下，改成向上滚动</b><p>原任务的剩余操作停止，重新判断新方向。</p></div>
<div class="panel"><b>帮我在搜索框输入蓝色兔子</b><p>核对目标和文字，确认后才输入。</p></div>
<h2>核对安装包</h2><p>进入下载目录。下面用 Apple 芯片和 Windows x64 举例。Intel Mac 请将 arm64 换为 x64。把输出与<a href="{GH}/releases/download/v1.2.5/SHA256SUMS.txt">本版本校验值 ↗</a>逐位比较。</p>
<div class="panel"><b>macOS 终端</b><code>shasum -a 256 Qing-1.2.5-darwin-arm64.zip</code></div>
<div class="panel"><b>Windows PowerShell</b><code>Get-FileHash .\\Qing-1.2.5-win32-x64.zip</code></div>
<div class="note"><b>随时停止</b><p>等回复时也能点「打断」，后续操作仍会继续。「停止操作」同时停止回复和后续步骤。Esc 结束通话和共享。已完成的点击无法撤销。</p></div>
<div class="footlinks"><a href="#p1">← 返回目录</a><a href="{GH}/releases/tag/v1.2.5">发布说明　↗</a></div>''','last'))
print('</body></html>')
