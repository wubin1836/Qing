"""Source tour. All linked paths are relative to the public GitHub repository."""
from html import escape

def summary(t):
    return (t('轻点 Qing 的 GitHub 源码在哪？下载、运行和验证电脑操作',
              'Qing on GitHub: download the app, read the code and run a test'),
            t('在 wubin1836/Qing 下载 Mac 或 Windows 安装包。想研究开源 Computer Use？从一句「停一下」追踪语音打断、窗口校验与 MCP 工具调用，无需密钥也能跑本地测试。',
              'Get Qing for macOS or Windows from wubin1836/Qing. Trace a voice interruption through the desktop agent, inspect MCP tools and run a local test without API keys.'))

def render(t,link,repo):
    paths=[
      ('app/duplex.cjs',t('全双工语音','Full-duplex voice'),t('查看音频、说话事件和窗口采样如何通过用户的 AI-HIVE 连接传递。','Follow audio, speech events and shared-window samples through a personal AI-HIVE connection.')),
      ('app/live-drive.cjs',t('改口与取消','Interruptions'),t('从 command 和 segmenter 开始。新语音出现时，旧任务还未执行的步骤会失效。已经发生的点击无法回滚。','Start at command and segmenter. New speech cancels pending steps. It cannot undo an earlier click.')),
      ('app/live.cjs',t('点击前的复核','Pre-click checks'),t('查看 harmless 如何核对精确按钮名、位置和同名数量。输入文字和模型建议需要人确认。','See how harmless checks the exact label, position and number of matches. Typing and model suggestions require human review.')),
      ('app/bridge-tools.cjs',t('MCP 工具接入','MCP tools'),t('对照工具名、参数和返回值，分清「发现了工具」和「已能执行」。','Inspect names, parameters and results. A discovered adapter may still require setup or authorization.')),
      ('app/conductor.cjs',t('跨应用任务','Cross-app workflows'),t('在工作台跟踪已支持的步骤如何衔接。实时语音模式每次只操作一个授权窗口。','Inspect how the workspace connects supported steps. A live voice session controls one authorized window.'))]
    links=''.join(f'<li><b>{label}</b> · <a href="{repo}/blob/main/{path}">{path}</a><br>{note}</li>' for path,label,note in paths)
    return f'''<section class="source-tour">
    <h2>{t('只想用轻点，应该下载哪个文件？','Which file should I download?')}</h2>
    <p>{t('在 GitHub Releases 展开 Assets。Mac M 系列选 darwin-arm64，Intel 选 darwin-x64，Windows 64 位选 win32-x64。认准文件名以 Qing- 开头的 ZIP。Source code 是给开发者的源码压缩包。','Open Assets in GitHub Releases. Choose darwin-arm64 for Apple silicon, darwin-x64 for Intel Macs, or win32-x64 for Windows. Select a ZIP beginning with Qing-. The Source code archives are for developers.')}</p>
    <p>{t('客户端以 Apache 2.0 开源。安装前核对同版本的 SHA256SUMS.txt。在线语音和模型服务需要自己的 AI-HIVE 账号，可能产生费用。','The client is open source under Apache 2.0. Compare the archive with SHA256SUMS.txt for that release. Online models and voice require your own AI-HIVE account and may cost money.')}</p>
    <div class="extras"><a href="{repo}/releases/latest">GitHub Releases ↗</a><a href="{link('/download/')}">{t('官网镜像与完整性校验','Mirrors and checksums')} →</a></div>
    <h2>{t('不填密钥，怎样先跑一项测试？','Run a test without a key')}</h2>
    <p>{t('安装 Git 和 Node.js 22 或更高版本。在一个新目录执行以下命令。这个测试用合成语音和模拟窗口验证取消、确认和延迟响应，不会接管你的鼠标。','Install Git and Node.js 22 or later. In a fresh directory, run the following commands. Synthetic input and mock windows exercise cancellation, approvals and delayed responses without taking over your mouse.')}</p>
    <pre><code>git clone {escape(repo)}.git
cd Qing
node --test tests/live-drive.test.cjs</code></pre>
    <p>{t('查看末尾的失败数是否为 0。想对照真实窗口，打开录像第 18 秒，观察改口后还有没有继续往下滚。','Check for zero failures. For a real window, open the recording at 0:18 and see if the old scrolling steps continue after the interruption.')}</p>
    <div class="extras"><a href="{link('/help/chrome-voice-control/')}?t=18#player">{t('跳到 0:18','Jump to 0:18')} →</a><a href="{repo}/blob/main/tests/live-drive.test.cjs">{t('查看测试用例','View test cases')} ↗</a></div>
    <h2>{t('从一句「停一下」读懂轻点的代码','Read the code behind “stop”')}</h2><ol>{links}</ol>
    <h2>{t('如何提出新的软件接入需求？','How do I suggest a new integration?')}</h2>
    <p>{t('附上系统和软件版本、你会说的指令、完成标准和必须由你确认的步骤。例如「把两份报价做成一张对照表，保留原文件，发送前让我核对」。请只用脱敏样例。','Include your OS, application version, a sample instruction, success criteria and approval points. For example, compare two quotes, preserve both originals and ask before sharing. Use redacted examples only.')}</p>
    <div class="extras"><a href="{repo}/issues/new/choose">{t('提交问题或需求','Open an issue')} ↗</a><a href="{repo}/blob/main/CONTRIBUTING.md">{t('参与贡献','Contribute')} ↗</a></div></section>'''
