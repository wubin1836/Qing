# Qing 1.0.1 · AI-HIVE 账号与实时对话

## 连接和计费

打开 [AI-HIVE 密钥管理](https://ai-hive.cn/platform/keys)，登录自己的账号并创建 API 密钥。在轻点「偏好设置 → API」绑定。已有 API 连接可直接使用。客户端开源免费，模型授权及蜂蜜用量由当前账号承担。不要在聊天或截图中分享密钥。

| 功能 | 账户与输入 | 操作范围 |
| --- | --- | --- |
| 日常对话与电脑操作 | 当前 AI-HIVE 连接，GPT-6.3 Astra | 按模式与授权执行，MCP 连接使用提取的文字 |
| 实时语音 | 当前 AI-HIVE API，千问 Omni | 仅麦克风，不带输入框草稿 |
| 一起看窗口 | 同一实时连接，额外发送问题和所选窗口取样 | 只回答，单次最多 3 分钟 |
| 图片和视频 | 当前 AI-HIVE API 的创作目录 | 核对素材、规格和预计蜂蜜后确认 |

「测试连接」读取模型目录和余额。「测试实时连接」建立并关闭一条 WebSocket，会话验证通过后才提示可用。该测试不请求麦克风或录屏权限。账户切换会中断旧连接，已经提交到服务端的创作任务可能仍会完成。

## 升级时的数据处理

首次启动删除旧实时配置，包含独立的业务空间地址与加密密钥。迁移不解密旧值。正常的 AI-HIVE 绑定、记忆和历史设置保留。正式安装包不使用运行环境的默认密钥，也没有共享账号。清除范围限于轻点的配置文件。旧服务商处的凭据需要在该服务商控制台单独撤销。

## 工作原理

1. [连接管理](../app/connections.cjs)在每次使用时读取当前绑定，验证异步解锁过程中账号没有变化。[凭据存储](../app/vault.cjs)通过 Electron 的系统加密能力保存用户自己的密钥。
2. [主进程](../app/duplex.cjs)只向 AI-HIVE 的固定加密 WebSocket 地址发出请求，使用授权请求头。实时模型为 qwen3.8-omni-flash-realtime。完成模型和服务端语音检测确认后，才开始传输音频。
3. [录音](../app/duplex-mic.js)每 64 毫秒发送 16 kHz 单声道样本。[播放器](../app/duplex.js)同时接收 24 kHz PCM 和文字。打断时清空待播音频，按回答编号丢弃过期片段。静音保留连接，要结束整个会话请按 Esc。
4. [窗口会话](../app/sight.cjs)只接受用户选定的窗口。说话期间约每秒发送一张 JPEG，快速变化可能遗漏。新会话需要重新选择共享范围。实时语音不会自行授予键鼠权限。

## 发布验证

| 环境 | 结果 | 覆盖范围 |
| --- | --- | --- |
| 本地 | 318 项通过 | 含旧配置清理、账号切换、旧事件过滤、错误脱敏、选窗限制 |
| Apple 芯片 Mac | 22 项通过 | 启动实际 ZIP 中的应用，测试首次打开、绑定入口、Chrome、文档、历史等 |
| Windows x64 | 24 项通过 | 同上，另含计算写入 XLSX 等系统用例 |
| Intel Mac | 真实 AI-HIVE 实时会话复测通过 | Electron 客户端、合成声音与测试窗口、静音播放、打断、释放媒体轨道 |

桌面测试让轻点从一数到一百，在回答途中插话要求只读 2947。随后共享一个测试窗口，依次显示 5 和 9，同时播放 7386。最终两轮都读对了新数字、画面顺序和语音。插入测试语音到清空已有 Web Audio 播放队列分别约为 458 和 653 毫秒。这个时间不含实体扬声器缓冲，也不代表新答案到达时间。

初测发现网关音频事件名与旧接入不同，现已增加回归测试。压力较高时出现过一次测试窗口就绪超时，另一轮等待视听回答超时。调整合成画面的变化与等待时间后连续复测通过，尚未确认超时的全部原因。云测首次因提示文案已改变而中止，更新断言后用相同安装包复测通过。云测不携带用户凭据。没有用真人麦克风、私人桌面或真实商家账号做压力测试，以上数据无法证明生产可用率。

三个安装包均通过源码比对、压缩流和 SHA-256 核验。Mac 本地签名，未公证。Windows 未签名。[下载校验值](https://github.com/wubin1836/Qing/releases/download/v1.0.1/SHA256SUMS.txt)

## English summary

Qing 1.0.1 uses your own AI-HIVE account for cloud models. In API mode, test voice independently of the text catalog. The old separate realtime key and host are removed from Qing’s profile on launch. No shared key ships with the app. Realtime is read-only with optional window sampling during speech. Use Esc to end the session.

318 local checks and 22 Apple silicon and 24 Windows x64 packaged checks passed. Intel Mac testing used a real AI-HIVE session with synthetic voice and window inputs. Two earlier window tests timed out. Both final repetitions passed after adjusting the simulated scene and test timeouts. Observed playback queue clears of 458 and 653 ms are examples, not a service guarantee.
