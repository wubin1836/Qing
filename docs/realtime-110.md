# Qing 1.1.0 · 悬浮通话与验证记录

## 怎么用

在「偏好设置 → API」绑定自己的 AI-HIVE 密钥，先点「测试实时连接」。默认快捷键为 Mac 的 ⌘ ⇧ 空格和 Windows 的 Ctrl + Shift + 空格。已自定义快捷键的用户沿用原设置。

1. 呼出悬浮窗，点「实时对话」。选择「开始语音」时不会读取屏幕或输入框。选择「一起看窗口」时先回工作台核对预览和问题，确认后回到悬浮窗。
2. 说到一半可以改口，也可以点「打断」立即停止当前播报。该按钮不会撤销已发往模型的内容或费用。「静音」关闭麦克风输入，仍能听到回答。
3. 点「展开工作台」或按同一快捷键。麦克风、播放队列、字幕和当前会话继续使用，原来的 3 分钟倒计时也会继续。
4. 按 Esc 或结束按钮关闭。切换到其他软件时可以保持悬浮。隐藏、最小化、锁屏或系统休眠会停止已经建立的采集。

只共享用户确认的窗口，语音活动期间约每秒一帧。短暂的画面变化可能遗漏。全双工通话用于问答，电脑操作仍需在工作台单独发起。客户端免费，AI-HIVE 按个人账号权限和用量计费。

## 修改依据

| 问题 | 处理 | 复核方式 |
| --- | --- | --- |
| 切成小窗就挂断 | 保留对话面板，活动通话优先处理快捷键，Esc 仍负责结束 | 比较会话对象和媒体轨道数量 |
| 识别到说话时，第一张画面已经过去 | 仅在授权窗口中暂存一张开口画面，超过 1.4 秒失效，仅在服务端确认语音后才能发送 | 在同一句语音中先后显示 5 和 9 |
| 等待网络确认期间仍有声音 | 连续两块语音能量超过阈值时，先降低本地播报音量。静音、播放结束或恢复安静时还原。也可以手动停止本轮播报 | 分别测量本地调整、服务端确认和按键处理 |
| 窗口缩放时音频突发导致断线 | 最多两次在途调用，连续样本可合并为最多三块。保留图像与音频的边界，静音和停止时清理待发数据。持续积压仍会停止 | 顺序、超时、拒绝、清队列和真实窗口切换测试 |
| 每个字幕片段都触发布局 | 每个渲染帧只提交最新文本，最终结果与插话立即更新 | 旧实现与新实现使用相同 DOM、内容和运行环境 |

[会话界面](../app/duplex.js) · [音频队列与首帧](../app/voice-frame.js) · [会话授权](../app/sight.cjs) · [快捷键](../app/main.cjs) · [回归测试](../tests/floating-call.test.cjs)

## 实测及限制

- 327 项本地自动测试通过。检查覆盖旧凭据清除、账号隔离、插话丢弃旧数据、音频顺序、画面限制、快捷键和字幕更新。
- Intel Mac 上使用 Electron、合成麦克风和测试窗口，连接真实的 AI-HIVE 千问 Omni。一次复测先发出数数请求，随后改口要求读 2947。模型回复 2、9、4、7。测试语音开始至本地降低音量约 121 毫秒，至清空已排队声音约 1,342 毫秒。随后正确区分画面 5、9 与语音 7、3、8、6，停止后音视频轨道均已释放。
- 单独使用模拟通话，在 500 × 190 至 840 × 300 四种窗口尺寸下检查长字幕、打断、静音和结束按钮，连续切换视图 12 次后只有一条麦克风轨道。8 次重新开始和结束后均释放轨道。一次手动打断事件处理约 2.2 毫秒，不包含扬声器缓冲。
- 字幕压力测试使用同一窗口内连续 240 次文本更新。五轮同步处理耗时中位数从 303.9 毫秒降至 1.1 毫秒。该实验刻意制造同一帧内密集更新，仅测脚本和强制布局耗时，不能据此推算整机、语音链路或模型的速度。
- 官网首屏蓝兔展示图由 202,529 字节降至 19,088 字节。三张桌面预览由 1,734,772 字节降至 209,162 字节。保留原图链接。
- 早期测试曾只读出第二张画面，打包负载下也曾因音频突发停止。已针对两类问题修改实现和复测。部分早期通话清空旧音频需 8 秒以上。连接、模型输出和回声会影响体验。没有通过实体麦克风、扬声器和多种网络进行长期测量，不能据此承诺生产可用率。

## English summary

Open the floating bar with Cmd + Shift + Space on macOS or Ctrl + Shift + Space on Windows. Select 实时对话 and then 开始语音. To include one window choose 一起看窗口 and approve the preview. During a call the shortcut switches views without reconnecting. Speak to interrupt or click 打断 to stop playback locally. Esc ends the call.

Live voice is read-only. Window sharing sends about one frame per second during speech. The session limit is three minutes. The tests used synthetic input, including one real AI-HIVE connection path and a separate simulated UI stress test. Local audio ducking and server interruption are separate events. Neither measures time to a new answer.
