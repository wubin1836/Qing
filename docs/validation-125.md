# 轻点 Qing 1.2.5 验证记录

2027 年 1 月 3 日　·　[English](#english)　·　[使用帮助](https://dive.infimind.com/help/)　·　[复现步骤](../CONTRIBUTING.md)

## 开口插话与主动停止

| 你想做什么 | 怎么做 | 当前操作 | 通话 |
| --- | --- | --- | --- |
| 换个问题 | 在等待或播报时点「打断」 | 只忽略本轮回复，操作继续 | 保留 |
| 让轻点停手 | 点「停止操作」 | 停止当前回复并取消待执行的步骤 | 保留 |
| 结束共享 | 按 Esc | 结束当前通话和操作 | 结束 |

已经点过的按钮、输入过的文字不会撤回。客户端停止播放也不保证云端停止计费。等待首段音频超过 2.5 秒和 8 秒时，客户端会更新提示，不会重新提交请求。

### AI-HIVE 实时回放

用 Intel Mac 发行包里的连接和插话模块连接 AI-HIVE 上的 Qwen Omni Realtime。每次让模型开始回答，再送入合成的第二段语音，同时切换至带新数字的测试图。三轮都在旧回答结束前打断，第二轮回答均包含新图中的正确数字。单位为毫秒。

| 新图数字 | 本机发出降音信号 | 本机发出停声信号 | 服务端确认中断 | 第二轮语音结束事件至首个音频包 |
| --- | ---: | ---: | ---: | ---: |
| 8147 | 35 | 205 | 1123 | 1336 |
| 3762 | 34 | 203 | 717 | 1366 |
| 9254 | 35 | 219 | 737 | 914 |

前三列以开始发送第二段语音为起点。这些数字只反映三轮采样，未测真人麦克风、设备回声和扬声器实际停声时间。语音双向传输，画面仍为所选窗口的间隔采样。

三种安装包分别运行播放队列测试。检查第一段声音到达前手动打断、停止操作、阻止迟到音频、下一轮恢复出声、连续释放两次和等待计时器清理。测试使用模拟音频设备。可运行 `node tools/check-local-interrupt.cjs`。

## 点击与识别

用 Intel Mac 发行包的中文识别、原生文字识别和指令执行模块，在无头 Chrome 内通过测试适配器执行「点击数据，然后点击筛选」。三次均点击两次，[样例表](https://dive.infimind.com/help/lab/) 从 35 行变为预期的 15 行，逐行核对通过。

| 次数 | 开始识别到理解指令 | 理解指令到核对完界面 |
| --- | ---: | ---: |
| 1 | 27.13 秒 | 9.60 秒 |
| 2 | 2.06 秒 | 5.27 秒 |
| 3 | 2.88 秒 | 5.45 秒 |

第一轮与其他测试并发，识别明显变慢。样本无法确定根因，也不能保证首次响应时间。语音开始时会尝试预热闲置的识别器。以上测试不依赖个人桌面的录屏和辅助功能授权。

## 系统权限和安装

- 在 Mac 模拟状态中验证了系统状态滞后、重复切回应用、真实读取被拒绝和系统限制。成功访问的状态最多保留 30 秒。真实拒绝或系统撤销会让成功状态立即失效。实际读取和操作仍由系统判断。
- 通过 820 和 1160 像素宽的权限向导测试。用模拟剪贴板检查版本、复制路径、被动刷新和已授权界面。升级后需核对当前安装副本。软件无法代替用户通过系统验证。
- 371 项 Node 测试和 28 项后台统计测试通过。Apple 芯片 Mac 与 Windows x64 在云端分别通过 22、24 项安装包检查，ZIP 校验值和待发布文件一致。云测使用合成样例，未安装 WPS，未登录个人账户。Mac 尚未公证，Windows 尚未签名。

## 下载与升级

- 中文下载页原始 HTML 从 104,668 字节缩至 34,472 字节。比较的是两个发布版本的文件大小，未统计压缩、图片和其他资源。
- 浏览器在本机按 4 MiB 分段读取旧包，按顺序连接每段的 SHA-256 原始摘要后再次计算 SHA-256。匹配后才请求补丁。随后核对补丁、每个新版分段和最终保存文件。旧包不会上传。
- 1.2.0 至 1.2.4 共 5 个旧版、3 个平台，15 条浏览器升级路径全部生成与新版正式 ZIP 相同的 SHA-256。另测了不匹配的文件、等长损坏文件、取消与损坏补丁。

## English

Qing 1.2.5 lets you dismiss a reply before playback starts. Stopping an operation also silences the current reply. Neither action reverses completed clicks or guarantees cancellation of billable inference. The Mac guide identifies the running copy and lets you copy its path.

Three synthetic interruptions on live AI-HIVE connections produced local stop decisions in 203–219 ms. All three follow-ups identified a new test image. These are software events, not acoustic latency measurements. On an Intel Mac, the packaged recognition and action modules drove a Chrome test adapter and filtered 35 rows to the expected 15 in all three runs. One run took 27.13 seconds just to recognize the command.

371 unit tests and 28 analytics checks passed. Packaged builds passed 22 checks on Apple silicon and 24 on Windows x64. All 15 upgrade paths from 1.2.0 through 1.2.4 reconstructed byte-identical archives in Chrome. No real microphone, third-party WPS installation, user account or interactive operating system permission grant was part of the hosted checks.
