<div align="center">

[**官网**](https://dive.infimind.com/?utm_source=github-readme)　 ·　 [**下载轻点**](https://dive.infimind.com/download/?utm_source=github-readme)　 ·　 [**看 25 秒实测**](https://dive.infimind.com/help/chrome-voice-control/?utm_source=github-readme)　 ·　 [**使用手册**](https://dive.infimind.com/help/?utm_source=github-readme)　 ·　 [**English**](README.en.md)

[![轻点 Qing · 开源中文桌面助手。边聊边做，随时改口。轻轻一点，让工作生活轻松一点。](website/assets/qing-share-zh.png)](https://dive.infimind.com/?utm_source=github-readme#demo)

</div>

# 轻点 Qing · 用中文语音操作电脑

对着 Chrome 说「向下滚动三次」，第一步刚结束就改口「停一下，改成向上滚动」。轻点会取消后两步，按新指令往上滚。你也可以随时用鼠标接管。

轻点是面向 macOS 和 Windows 的**国产开源 Personal Agent**，把全双工语音、Computer Use、MCP 和 CLI 接进同一个桌面。正在了解 Skydive、Muse 或 MiniSkydive？[用一份相同的任务比较它们](https://dive.infimind.com/guides/desktop-agents/?utm_source=github-readme)。

**客户端永久免费** · [Apache 2.0](LICENSE) · 使用在线模型需绑定自己的 [AI-HIVE 账号](https://dive.infimind.com/guides/hive-account/?utm_source=github-readme)，模型用量可能收费。

| 你的电脑 | 下载 v1.2.5 | 备用地址 |
| --- | --- | --- |
| Mac · Apple 芯片 M 系列 | [下载 Apple 芯片版 · 297 MiB](https://github.com/wubin1836/Qing/releases/download/v1.2.5/Qing-1.2.5-darwin-arm64.zip) | [官网直连](https://dive.infimind.com/downloads/Qing-1.2.5-darwin-arm64.zip?utm_source=github-readme) |
| Mac · Intel | [下载 Intel 版 · 307 MiB](https://github.com/wubin1836/Qing/releases/download/v1.2.5/Qing-1.2.5-darwin-x64.zip) | [官网直连](https://dive.infimind.com/downloads/Qing-1.2.5-darwin-x64.zip?utm_source=github-readme) |
| Windows · x64 | [下载 Windows 版 · 331 MiB](https://github.com/wubin1836/Qing/releases/download/v1.2.5/Qing-1.2.5-win32-x64.zip) | [官网直连](https://dive.infimind.com/downloads/Qing-1.2.5-win32-x64.zip?utm_source=github-readme) |

Mac 需 macOS 14+，应用尚未公证。Windows 包尚未签名，完整解压后运行 Qing.exe。解压前请[核对 SHA-256](https://dive.infimind.com/download/?utm_source=github-readme)。[全部发行版](https://github.com/wubin1836/Qing/releases) · [安装指南](https://dive.infimind.com/guides/install/?utm_source=github-readme) · [中文 PDF](https://dive.infimind.com/assets/Qing-1.2.5-Guide-zh-CN.pdf?utm_source=github-readme)

**保留了 1.2.0 至 1.2.4 原版 ZIP？** 在电脑上打开[官网小包升级](https://dive.infimind.com/download/?utm_source=github-readme#quickUpdate)，选中旧文件。浏览器只下载约 429–562 KiB 的补丁，在本机校验并生成完整新版 ZIP。没有旧包可以直接下载上表中的文件。

**不用等它开口。** 等待第一句或正在播报时，点「打断」会忽略这次回复，操作仍然继续。「停止操作」同时停止回复和后续步骤，按 Esc 结束共享与通话。长时间没说话后，轻点会在下一条语音开始时重新预热本机识别器。

**升级后，Mac 提示没有权限？** 在权限向导核对版本，点「复制应用路径」。在系统设置中点「+」，按 ⇧⌘G，粘贴并选择当前轻点。保留其他软件的设置。[排查步骤](https://dive.infimind.com/help/troubleshooting/)

[**1.2.5 验证记录**](docs/validation-125.md)

**1.2.5 上手**　点「开始前检查」查看 AI-HIVE 账号、语音资源和系统权限，选择「测试实时连接」。确认后可直接选窗口，预览后再授权操作。网络不稳时可用[官网断点续传](https://dive.infimind.com/download/?utm_source=github-readme)，每段独立校验。

## 不安装也能先看效果

[**在网页上试试中途改口**](https://dive.infimind.com/help/chrome-voice-control/?utm_source=github-readme#try) · 点「向下滚动三次」，第一步后点「停一下，改成向上滚动」。复用主分支口令解析器，仅模拟列表滚动，不访问麦克风或电脑。

| 原速录像 | 值得看的瞬间 |
| --- | --- |
| [25 秒 · 打断正在执行的动作](https://dive.infimind.com/help/chrome-voice-control/?utm_source=github-readme) | [从第 18 秒看](https://dive.infimind.com/help/chrome-voice-control/?t=18&utm_source=github-readme#player)，改口后，剩下的滚动有没有取消？ |
| [36 秒 · 确认输入与定位](https://dive.infimind.com/help/qwen-screen-input/?utm_source=github-readme) | [从第 8 秒看](https://dive.infimind.com/help/qwen-screen-input/?t=8&utm_source=github-readme#player)，文字什么时候才会写进搜索框？ |

录像使用合成普通话和示例数据，轻点在 Chrome 中操作，测试程序完成确认。[打开相同练习表](https://dive.infimind.com/help/lab/?utm_source=github-readme) · [试试 12 句语音口令](https://dive.infimind.com/guides/voice-commands/?utm_source=github-readme) · [实测方法和限制](docs/realtime-120.md)

## 三分钟试试轻点

1. **问一问**　点击「＋」，加两份报价，问「哪些项目看起来便宜，算上运费反而更贵？」。发送前可以检查材料。
2. **指给我**　选一个 Chrome 窗口，问「下载记录在哪里？」。轻点标出位置，你来确认和点击。
3. **帮我做**　输入「计算 128 × 36 → WPS 表格 → Chrome 看板 → 飞书草稿」。核对计划后执行，最后检查表格结果 4608 和汇报草稿。需要安装相应应用，草稿由你确认发送。

## 三个案例

抱着纸飞机的小蓝兔叫**点点**。点击预览图，进入[官网交互演示](https://dive.infimind.com/?utm_source=github-readme#demo)。左右滑动切换案例，点开缩略图查看原图、表格和邮件。

| [AI 开店](https://dive.infimind.com/?utm_source=github-readme#shop) | [B 站追更](https://dive.infimind.com/?utm_source=github-readme#tim) | [游戏接管](https://dive.infimind.com/?utm_source=github-readme#game) |
| :--- | :--- | :--- |
| [![千牛与千川汇总到 WPS](docs/cases/shop.jpg)](https://dive.infimind.com/?utm_source=github-readme#shop) | [![用 Chrome 找到影视飓风 Tim 并整理简报](docs/cases/tim.jpg)](https://dive.infimind.com/?utm_source=github-readme#tim) | [![三角洲行动官方场景示意](docs/cases/game.jpg)](https://dive.infimind.com/?utm_source=github-readme#game) |
| 昨天多花的 400 元，带来了多少成交？把千牛与巨量千川分开核算，再看[示例表格](website/assets/shop-zh.xlsx)里的投产比。 | 打开 Chrome 查找影视飓风 Tim 最近一周的投稿，按日期和出处整理成邮件，核对后再发。 | 一位 Windows 用户反馈，轻点在《三角洲行动》中完成了行走和射击。[查看官方实机视频](https://www.bilibili.com/video/BV1X1421C7qJ/) |

前两例是分步工作流，表格使用示例数据，邮件仅展示草稿。游戏采用官方场景图，未取得该用户的操作录屏。第三方图像权利归原作者，各案例在官网标有来源。

[千牛与千川经营日报](https://dive.infimind.com/guides/qianchuan-wps/?utm_source=github-readme) · [B 站邮件模板](https://dive.infimind.com/guides/bilibili-digest/?utm_source=github-readme) · [游戏窗口兼容性](https://dive.infimind.com/guides/delta-force/?utm_source=github-readme)

## 1.2.5 · 边聊边做

[用语音连续点击两个按钮](https://dive.infimind.com/guides/computer-use/?utm_source=github-readme#live-drive)时，轻点从当前窗口定位目标，逐步检查变化。执行中可以改口，移动鼠标也能接管。实时工具建议与文字输入先让你确认。

在「实时对话 → 一起看窗口」选定目标，再开启「边聊边做」，点「允许操作并开始」。限定一个窗口，每次最多 3 分钟。[使用方法与边界](docs/live-drive.md) · [本地测试页](tests/live-drive-lab.html)

### 一句语音如何变成一次点击

| 环节 | 轻点怎样处理 | 实现 |
| --- | --- | --- |
| 通话 | 语音输入与回答并行。说话时按约 1 帧/秒发送已共享窗口的 JPEG。 | [AI-HIVE 与千问](app/duplex.cjs) |
| 定位 | 明确按钮名先用本机 OCR。语义指令可由千问建议控件原文，再核对唯一目标。 | [指令与定位](app/live-drive.cjs) |
| 授权 | 输入和模型建议需要单次确认。插话会取消未完成的步骤，迟到的回复不能沿用旧授权。 | [悬浮控制](app/drive-ui.js) |
| 复核 | 操作前重读窗口，操作后检查变化。用户仍需检查实际结果。 | [窗口采集](app/sight.js) · [测试](tests/live-drive.test.cjs) |

[用 3 条口令复现操作](https://dive.infimind.com/help/live-drive/?utm_source=github-readme) · [实测数据、限制与复现方法](docs/realtime-120.md)

## 窗口缩小，对话继续

按 **⌘ ⇧ 空格** 或 **Ctrl + Shift + 空格** 打开悬浮窗，点「实时对话」。边看一张报表边提问，想改口就直接说。点「打断」可以立即停止当前播报，再按快捷键展开工作台，继续同一通电话。

[体验悬浮窗演示](https://dive.infimind.com/?utm_source=github-readme#realtime) · [快捷键、测试与限制](docs/realtime-110.md)

## 绑定自己的 AI-HIVE 账号

[创建 API 密钥](https://ai-hive.cn/platform/keys) · [连接指南](https://dive.infimind.com/guides/hive-account/?utm_source=github-readme) · [查看源码](app/connections.cjs)

| 你要做的事 | 在轻点里怎么做 | 使用的能力 |
| --- | --- | --- |
| 读资料、问窗口、执行授权操作 | 添加附件或选择一个窗口 | GPT-6.3 Astra |
| 一边看图，一边说话 | 点击实时对话，可选择一起看窗口 | 千问 Omni 全双工语音 |
| 生成图片或视频 | 从创作菜单选模型，核对用量后提交 | 当前账号可用的图片与视频模型 |

安装包不含共享账号。云端模型权限与蜂蜜用量跟随当前绑定。切换账号会停止原实时会话。轻点首次启动会清除旧版单独保存的实时服务密钥与地址。仅使用 MCP 的用户需要切换到 API 才能使用实时对话及创作。

## 实时对话，想插话就插话

让轻点从一数到一百。它刚开口，你就说「停，改成只说 2947」。麦克风在轻点回答时保持接收，新语音会打断旧回答，清空待播声音。

1. 登录 [AI-HIVE](https://ai-hive.cn/platform/keys)，创建自己的 API 密钥。在「偏好设置 → API」点「绑定并连接」。已有 API 连接可直接点「测试实时连接」，确认语音权限。无需单独填写地址或第二把密钥。
2. 在输入框旁点「实时对话 → 开始语音」。纯语音不读取窗口或草稿。也可以选「一起看窗口」，核对问题与预览后确认。按 Esc 随时结束。
3. 每次最长 3 分钟。全双工语音通过 AI-HIVE 调用 `qwen3.8-omni-flash-realtime`。共享时，说话期间约每秒发送一张所选窗口画面，快速变化的细节可能遗漏。默认只回答。1.2.5 可显式开启「边聊边做」。模型消耗记入当前 AI-HIVE 账号。

[操作指南](https://dive.infimind.com/guides/realtime/?utm_source=github-readme) · [验收记录和限制](docs/realtime-120.md)

## 教程与免费工具

[全部中文教程](https://dive.infimind.com/guides/?utm_source=github-readme)　·　[Mac 授权排查](https://dive.infimind.com/guides/mac-permissions/?utm_source=github-readme)　·　[Windows 窗口操作](https://dive.infimind.com/guides/windows-desktop/?utm_source=github-readme)　·　[MCP 接入](https://dive.infimind.com/guides/mcp-server/?utm_source=github-readme)

在浏览器里试算[直播保本单量](https://dive.infimind.com/guides/live-break-even/?utm_source=github-readme)、[广告投产比](https://dive.infimind.com/guides/ad-roas/?utm_source=github-readme)和[折后毛利](https://dive.infimind.com/guides/discount-calculator/?utm_source=github-readme)，再把生成的中文指令复制到桌面端。试算数据仅在浏览器内处理。

## 技术报告

**[轻点 Qing 的桌面任务执行机制](docs/architecture.md)**　·　[网页版与打印](https://dive.infimind.com/guides/architecture/?utm_source=github-readme)　·　[English](docs/architecture.en.md)

一条操作从提出到执行，窗口可能已被遮挡，工具定义也可能更新。报告沿着任务的执行顺序，介绍轻点如何检查权限、选择工具、复核目标和回读文件。文中给出了判断条件、边界案例、实验脚本与源码入口。

[![图 1　轻点从授权到结果验证的执行流程](website/assets/architecture-zh.svg)](docs/architecture.md)

**验证范围**　1.2.5 通过了 371 项本地自动测试。Apple 芯片 Mac 和 Windows x64 的安装包分别通过 22 项与 24 项检查。下面的故障注入实验来自 0.9.0。3,200 次模拟请求中注入了 64 次故障，冷却期重复请求被拦截 64 次。[实验方法与限制](https://dive.infimind.com/guides/architecture/?utm_source=github-readme#sec-08)说明了模拟测试、平台发布检查和实际使用反馈的区别。

## 一条任务，怎么做？

| 做法 | 适合的步骤 | 代码入口 |
| --- | --- | --- |
| MCP 工具 | 发现已接入的工具，按定义传参并取得结果 | [工具桥接](app/bridge-tools.cjs) · [接入管理](app/directory.cjs) |
| CLI 命令 | 调用已适配的本机命令，例如使用 Prettier 格式化内容 | [调用入口](app/directory.js) · [本机工具](app/native-tools.cjs) |
| Computer Use | 在选定窗口识别按钮、指引、点击、输入和滚动 | [会话与校验](app/session.cjs) · [macOS](native/Window.m) · [Windows](native/Window.ps1) |
| 跨应用任务 | 解析支持的任务、预览计划、生成文件、检查结果 | [任务解析](app/routes.js) · [执行编排](app/conductor.cjs) |

传统 RPA 擅长固定规则下的大批量重复流程。轻点面向随时变化的任务，允许从一句描述、一份文件或一个窗口开始。目录收录 851 款软件与工具，接入状态以本机检测为准。只有已经适配的流程可以自动串联，复杂操作仍需分段确认。

<details><summary>查看软件与工具界面</summary>

![软件与工具，示例环境](website/assets/tools.png)

</details>

## 模型与记忆如何工作

- **连接 AI-HIVE**　在侧栏绑定自己的凭据。问答默认 GPT-6.3 Astra。模型调用使用自己的额度，服务商可能计费。[请求和限流处理](app/hive.cjs) · [模型输出解析](app/core.cjs) · [流式输出](app/stream.cjs)
- **创作图片与视频**　选择可用模型，核对参考素材、规格和预计用量后提交。[创作实现](app/creative.cjs) · [模型选择](app/media-models.cjs) · [参考材料](app/reference.cjs)
- **窗口与语音**　只选本次需要的窗口。实时对话使用全双工语音与选定窗口取样，说话期间向千问发送的画面约每秒一帧。[AI-HIVE 实时连接](app/duplex.cjs) · [音频播放与打断](app/duplex.js) · [感知逻辑](app/sight.cjs) · [语音](app/speech.cjs)
- **个人记忆**　按账户在本机保存偏好，可检查、修改、压缩、清空。云端个性化默认关闭。使用在线能力时所选材料和窗口内容可能发送至服务商。[记忆实现](app/memory.cjs) · [完整使用说明](docs/guide.md)

## 从源码构建

[源码导览](https://dive.infimind.com/guides/github/?utm_source=github-readme) · [参与贡献](CONTRIBUTING.md) · [报告问题](https://github.com/wubin1836/Qing/issues/new/choose)

以 macOS、Xcode 命令行工具、Node.js 22+ 和 Python 3.10+ 为构建环境。使用 Mac 可打包两种 Mac 架构与 Windows x64。源码内包含已构建的文档读取器与工具目录。开发启动会使用本机轻点配置，建议先退出其他版本。

```sh
git clone https://github.com/wubin1836/Qing.git
cd Qing
node --test --test-concurrency=3 tests/*.test.cjs
python3 -m unittest discover -s analytics
npm ci --prefix tools --ignore-scripts
python3 tools/vendor.py
bash tools/native.sh
node tools/start.cjs
```

1.2.5 的 Mac 版会在同一条连续指令中复用文字识别进程。每次仍识别新画面，取消指令或空闲 2.5 秒后退出。拉取源码后请重新编译原生组件，可运行 `node tools/check-mac-ocr.cjs` 对比两种读取方式。

退出开发版后生成安装包。请在干净的输出目录中运行。

```sh
python3 tools/package.py --zip darwin-x64 darwin-arm64 win32-x64
python3 tools/verify.py
```

输出在 `dist-125/`。构建脚本下载并校验 Electron、离线语音和 npm 依赖。Mac 使用本地临时签名。可查看[读取器构建源码](build/readers/fresh/)与[目录生成逻辑](tools/catalog070.py)，后者用于维护目录，依赖另行采集的上游快照，日常构建不需运行。

[官网源码](website/)可用 `python3 tools/site.py` 生成，下载文件单独提供。[统计后台](analytics/)只分析官网日志和公开的 GitHub 下载数，部署须单独保护。桌面端不需要连接此后台。

## 开源与更新

轻点独立开发，与 OpenAI、《三角洲行动》 及其他提及的品牌无隶属关系。自研代码采用 [Apache License 2.0](LICENSE)，客户端永久免费。仓库公开工具、模型接入、窗口控制、网站和统计实现。第三方模型权重、服务端和使用额度由各提供方管理。第三方组件按其各自条款分发，详见 [ThirdParty](app/ThirdParty.txt) 和 [许可证目录](app/licenses/)。

通过 [Releases](https://github.com/wubin1836/Qing/releases) 获取持续更新。欢迎在 [Issues](https://github.com/wubin1836/Qing/issues) 附系统、版本、复现步骤和脱敏错误。请勿上传密钥、私人文档或完整屏幕截图。
