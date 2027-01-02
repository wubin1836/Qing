# 轻点 Qing 1.2.3 实测记录

[English](#english) · [下载](https://dive.infimind.com/download/) · [正式包、校验值和使用手册](https://github.com/wubin1836/Qing/releases/tag/v1.2.3)

## 共享窗口时，模型看的是哪一轮画面？

用 1.2.2 做补充测试时，有两轮插话的开始信号分别晚到 11,073 和 13,729 毫秒。客户端随后只隔了 107 和 47 毫秒就收到了语音结束信号。两次回答都沿用了旧画面的 5326。

1.2.3 在共享窗口时为每轮语音分别记录图像发送时间。若该轮没有发出图像、首帧发出不足 250 毫秒语音就结束、末帧超过 2,450 毫秒，或回答早于本轮结束事件，客户端会断开共享，拦下该轮模型回答和工具请求。看到「这轮语音没赶上最新画面」请重新选定窗口再问。纯语音通道无需图像。

这是本机可以测到的时间差。客户端不能据此确认服务端看到了哪一帧，也无法消除所有误读。短促指令或网络拥堵可能触发保护。涉及金额、账号或收件人时请自己核实。

### 真实 AI-HIVE 连接

通过 Intel 安装包的实时模块，分别建立三个独立连接。给 qwen3.8-omni-flash-realtime 输入合成普通话，请它从一开始报数。收到第一段音频后插话，同时将订单号切换到新数字。下表记录客户端收到的事件，时间单位为毫秒。

| 新订单号 | 插话到中断事件 | 语音结束事件到第二轮首段音频 | 返回新号码 |
| --- | ---: | ---: | --- |
| 8147 | 501 | 1,318 | 是 |
| 3762 | 1,075 | 1,339 | 是 |
| 9254 | 961 | 984 | 是 |

三个样本都在前一次回答结束前中断，并读出当前数字。插话延迟中位数 961 毫秒，高于 [1.2.1 的三次记录](validation-121.md)。真实复测没有复现前述极端延迟。另用合成事件重放两个失败时序，旧回答和模型工具请求均被拦截。没有使用真人麦克风、扬声器回录或个人屏幕。共享画面在说话时按间隔采样，未传输连续编码视频。

## 连续操作

使用 Intel 包的语音识别、原生文字识别和操作模块，用 32 毫秒音频块输入「点击数据，然后点击筛选」。测试适配器负责传递无头 Chrome 的画面和点击。三轮均从 [35 条示例数据](https://dive.infimind.com/help/lab/) 得到预期 15 条，逐行比对一致。

| 本地用时，毫秒 | 第一轮 | 第二轮 | 第三轮 |
| --- | ---: | ---: | ---: |
| 开始识别到获得文字 | 20,097 | 823 | 304 |
| 获得文字到第二步画面核对 | 7,468 | 3,112 | 3,229 |

第一轮与打包后的浏览器测试并行，识别明显慢。三轮数据不能证明原因。画面变化只说明界面有响应，业务结果还需单独核实。测试未覆盖用户系统授权、真实 WPS 环境和任意跨软件连续语音任务。

## 官网小包升级

选择上次保留的官方 ZIP。浏览器先在本机检查原始文件，再请求一份补丁。合成后逐段核验，成功才可保存。没有可用 ZIP 时直接下载完整包。旧文件不会上传或被改写。

| 平台 | 1.2.3 ZIP 字节 | 从 1.2.1 更新的字节数 | 从 1.2.2 更新的字节数 |
| --- | ---: | ---: | ---: |
| Apple 芯片 | 311,642,657 | 456,223 | 425,992 |
| Intel Mac | 321,463,408 | 456,177 | 425,990 |
| Windows x64 | 347,093,790 | 537,833 | 508,017 |

六份补丁均在桌面 Chrome 中合成、保存，并核对整包 SHA-256。错误旧包、等长损坏包、中断和损坏补丁均不会产生可保存的文件。表中只统计传输的文件大小，不包含页面请求、本机读写或安装时间。后台单独统计补丁传输，无法据此推断安装人数。

## 验收范围

- 本地 364 项 Node 测试和 28 项后台测试通过。三个包的共享窗口和纯语音代码通过 10 组授权、传输和关闭流程检查。
- 正式 ZIP 的 Apple 芯片 Mac 云测通过 22 项，Windows x64 通过 24 项。包含应用启动、语音、文档和加密历史等合成任务。Windows 另测 Chrome 跨站和计算结果写入 XLSX。Mac 应用尚未公证，Windows 应用尚未签名。
- 可在根目录复现下列离线检查。打包、浏览器校验和依赖见[贡献指南](../CONTRIBUTING.md)。真实服务耗时随账号、网络及设备状态改变。

```sh
node --test --test-concurrency=3 tests/*.test.cjs
node tools/check-screen-turn.cjs
python3 -m unittest discover -s analytics
python3 tools/site.py
python3 tools/check-site.py
```

## English

Two additional 1.2.2 tests returned the previous screen number after large delays. Version 1.2.3 ends window sharing when a frame is missing, too late or too old. The client also rejects early replies. This local timing check cannot confirm which frame the model actually processed. Select the window again if prompted. Audio-only calls are unaffected.

Three new AI-HIVE calls with synthetic speech and test images interrupted the previous answer and read the correct new number. Median interruption latency was 961 ms. Separate simulated events reproduced the 47 and 107 ms speech-event gaps and verified that stale replies and tool calls were blocked.

The shipped Apple silicon and Windows archives passed 22 and 24 checks respectively. Six browser updates from the original 1.2.1 and 1.2.2 archives matched the full ZIP digests. Physical audio, interactive OS grants and third-party WPS workflows remain unverified. Mac builds are not notarized and Windows is unsigned.
