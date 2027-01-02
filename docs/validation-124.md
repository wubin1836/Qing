# 轻点 Qing 1.2.4 发布验收

[English](#english) · [官网下载](https://dive.infimind.com/download/) · [发行包和校验值](https://github.com/wubin1836/Qing/releases/tag/v1.2.4)

## 开口插话多久能停声？

1.2.4 在客户端处理两件事。检测到连续的响亮声音时先压低音量。持续时间、能量变化和波形过零次数都满足条件后，停止当前播报并丢弃后续旧音频。下一轮由 AI-HIVE 确认语音开始后恢复。这个判断只负责停声，不能授权点击和输入。

- **打断**只停止本次播报。背景人声也可能触发本地停声。
- **停止操作**取消余下动作，通话继续。已完成的动作不会撤销。
- **Esc** 结束共享和通话。

### 真实 AI-HIVE 连接

使用 Intel 包的实时模块、合成普通话和两张测试订单画面。模型从一开始报数，收到音频后插话并切换画面。下面三次各自建立连接。计时从送入第一块插话音频开始，单位为毫秒。

| 新画面号码 | 本地降低音量判断 | 本地停声判断 | 服务端中断事件 | 返回号码正确 |
| --- | ---: | ---: | ---: | --- |
| 8147 | 34 | 200 | 2,082 | 是 |
| 3762 | 38 | 208 | 3,660 | 是 |
| 9254 | 35 | 205 | 2,222 | 是 |

三次均在第一轮完成之前打断。服务端判定第二轮语音结束至收到新回答首段音频分别用了 1,526、1,398、1,575 毫秒。本地停声的中位数为 205 毫秒。时间点来自程序事件，未录制真实扬声器或麦克风。计算时首个 32 毫秒音频块已就绪。网络、机器负载和背景声音都会影响结果。

### 播放器验证

从 Apple 芯片、Intel、Windows 三个包中加载渲染代码，模拟音频设备。在排队播放 50 段音频时分别注入三段合成语音，以音频长度计，在 256、224、160 毫秒清空播放队列。旧音频未恢复，新一轮可以播放。另测试短脉冲、恒定信号、静音和关闭资源。模拟结果不能代表真实环境的误触率。

## 第一句指令的等待

进入「边聊边做」选窗口时就启动本地识别进程。预热不启动麦克风、不读取窗口、不连接模型。空闲 90 秒后释放。首次识别超过 1.8 秒时显示等待和停止提示。

在 Intel Mac 用发行包中的语音识别、文字识别、操作模块和无头 Chrome 测试适配器运行「点击数据，然后点击筛选」。每次都核对 [示例表](https://dive.infimind.com/help/lab/) 中的每一行。四次均从 35 条筛到正确的 15 条。单位为毫秒。

| 加载方式 | 开始识别至获得文字 | 获得文字至完成两步核对 |
| --- | ---: | ---: |
| 只在通话开始后加载 | 27,375 | 7,427 |
| 提前加载，第一次 | 561 | 5,396 |
| 提前加载，第二次 | 505 | 4,293 |
| 提前加载，第三次 | 680 | 6,362 |

测试在同一台电脑上依次运行，期间有其他打包验收任务。磁盘缓存、系统负载和选择窗口花费的时间不同。第一轮慢样本无法单独证明预热带来的加速倍数。表中时间不含用户说话时间。

## 小包升级

桌面浏览器选择旧版原始 ZIP 后在本机核对分段摘要，获取一份补丁并合成新文件。没有旧包可以直接完整下载。下表为各文件的字节数。

| 系统 | 1.2.4 完整包 | 从 1.2.0 | 从 1.2.1 | 从 1.2.2 | 从 1.2.3 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Apple 芯片 | 311,643,478 | 516,223 | 465,271 | 457,616 | 446,330 |
| Intel Mac | 321,464,239 | 518,096 | 465,165 | 457,464 | 446,203 |
| Windows x64 | 347,094,621 | 570,695 | 546,981 | 539,166 | 528,456 |

12 种组合保存后的 ZIP 与正式包 SHA-256 一致。旧文件不上传。浏览器测试也覆盖损坏文件、中途取消、断点续传和错段修复。文件大小不代表整体安装时间或应用速度。

## 自动测试与复现

- 368 项本地 Node 测试、28 项后台统计测试通过。正式包在 Apple 芯片 Mac 和 Windows x64 分别完成 22 和 24 项检查。Windows 另测了 Chrome 跨站和计算结果写入 XLSX。
- 三个包分别完成 10 组窗口及纯语音时序检查。共享内容以间隔画面发送。没有测试真人声学回声、任意第三方软件或真实 WPS 业务数据。
- Mac 版本尚未公证，Windows 版本尚未签名。解压前核对完整包 SHA-256。

```sh
node --test --test-concurrency=3 tests/*.test.cjs
node tools/check-local-interrupt.cjs
node tools/check-screen-turn.cjs
python3 -m unittest discover -s analytics
python3 tools/site.py
python3 tools/check-site.py
```

[构建与浏览器验证](../CONTRIBUTING.md)

## English

Qing 1.2.4 lowers playback volume and can stop the current reply on sustained speech-like input. This local decision never authorizes actions. Background speech may also interrupt a reply. Use 打断 to silence playback, 停止操作 to cancel remaining actions, and Esc to end the session.

Across three synthetic interruptions on real AI-HIVE connections the median local decision was 205 ms, compared with 2,222 ms for the service event. These timings measure callbacks, excluding physical audio hardware. The next response still depends on the network and model. Three prewarmed local recognition runs took 505–680 ms after speech segmentation. A slower first run occurred under different cache and load conditions.

All 12 browser updates from the 1.2.0 through 1.2.3 ZIPs matched the full release bytes by SHA-256. Packaged checks passed on Apple silicon (22) and Windows x64 (24). Mac builds are not notarized and the Windows build is unsigned.
