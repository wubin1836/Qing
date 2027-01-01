# 轻点 Qing 0.99.0 · 实时对话与发布验证

> 历史版本记录，仅适用于 0.99.0。当前版 1.0.1 已统一使用个人 AI-HIVE 账号，请阅读[新版连接与测试说明](realtime-101.md)。

## 这条连接处理什么

在偏好设置里验证阿里云百炼北京业务空间的 API Host 和自己的 API Key。验证只建立模型会话。进入「实时对话」后选择「开始语音」或「一起看窗口」。按 Esc 或「结束对话」停止，最长 3 分钟。语音对话没有桌面操作权限。其他云端任务沿用 AI-HIVE。

| 入口 | 发送给百炼的内容 | 何时结束 |
| --- | --- | --- |
| 开始语音 | 本次麦克风音频，不带输入框草稿 | 主动停止、断线、设备中断或到时 |
| 一起看窗口 | 本次问题、麦克风音频和所选窗口的采样图像 | 同上，窗口身份变化也会停止 |

## 语音为何可以打断

[采集线程](../app/duplex-mic.js)每 64 毫秒提交一块 16 kHz 单声道 PCM。[主进程](../app/duplex.cjs)用单条加密 WebSocket 连接 `qwen3.8-omni-flash-realtime`，同时发送输入和接收 24 kHz 音频与字幕。服务端检测到新语音时，[播放器](../app/duplex.js)清空已排队的声音。主进程按回答编号丢弃过期数据。播放期间仍在听，因此可以改口。

[窗口会话](../app/sight.cjs)验证窗口身份。检测到用户开口后，每秒最多发送一张所选窗口 JPEG。没有整桌面回退。静音会关停麦克风轨道的有效输入，连接保持打开。语音静音与停止共享用途不同，结束共享请按 Esc。传输方式见[百炼客户端事件](https://help.aliyun.com/zh/model-studio/client-events)。快速滚动或只出现一瞬间的内容可能漏读。

## 验证范围

| 环境 | 结果 | 验证内容 |
| --- | --- | --- |
| 自动测试 | 312 项通过 | 包括插话、延迟音频丢弃、账号隔离、超时、断网与窗口授权 |
| Intel Mac | 通过 | 用实际百炼服务和合成信号，在 Electron 中走过输入、工作线程、进程间传输、流式回复与播放器 |
| Apple 芯片 Mac | 22 项通过 | 在私有云测环境启动、操作并核对将发布的安装包 |
| Windows x64 | 24 项通过 | 在私有云测环境启动、操作并核对将发布的安装包 |
| 中英网站与后台 | 88 页与 8 项统计测试通过 | 页面元数据、链接、资源、站点地图和统计逻辑 |

在 Intel Mac 的两次桌面端试验中，用户合成语音要求从一数到一百。回复开始播放后插入新问题，约 409 毫秒和 466 毫秒后播放器队列清空，新回答均为 2947。计时从插入合成波形到清空 Web Audio 队列，不包含实体扬声器的硬件缓冲。两次视听试验分别展示 5、9 并读出 7386，得到正确顺序和语音数字。结束后检查媒体轨道已释放。

桌面测试替换了麦克风与窗口来源，使用测试存储，输出静音。没有上传真实屏幕或谈话。云测不含个人 API Key，未测试真实百炼通话、第三方 WPS 账户或交互式系统授权。网络、口音、麦克风回声与系统权限会影响实际体验。两次测量不能代表服务可用率或其他设备的延迟。

## 安装包完整性

三个 ZIP 均按源码逐个核对文件、检查压缩流及其校验值。对两份 macOS 安装包在独立目录解压验证签名。macOS 使用本地临时签名，未经 Apple 公证。Windows 包未签名。请核对 [SHA256SUMS.txt](https://github.com/wubin1836/Qing/releases/download/v0.99.0/SHA256SUMS.txt)。

## English summary

Qing uses a dedicated Beijing Model Studio WebSocket for interruptible voice conversations. The microphone remains active during playback. Selected-window mode adds sampled JPEG frames at up to one per second during speech. The session is read-only and ends after three minutes or on request. Other cloud tasks still use AI-HIVE.

All 312 automated tests passed. The Apple silicon and Windows packages passed 22 and 24 checks respectively. Two Intel Mac desktop runs with real inference and synthetic input cleared the audio queue about 409 and 466 ms after a spoken interruption. These times exclude physical speaker latency. Cloud runners had no personal credentials and did not test live calls.
