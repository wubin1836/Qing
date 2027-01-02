# 轻点 Qing 1.2.2 验收记录

[English](#english) · [下载](https://dive.infimind.com/download/) · [发行文件和 SHA-256](https://github.com/wubin1836/Qing/releases/tag/v1.2.2)

## 从 1.2.1 升级

在桌面版 Chrome 中打开官网下载页，选择上次保留的原版 ZIP。旧文件的分段校验在本机完成。校验通过后，浏览器请求一个同源补丁，检查其摘要和展开长度，按顺序复用旧文件的字节，逐段核对新文件后再允许保存。原文件不上传、不修改。保存后仍需退出旧版并手动安装。已解压的应用不能替代旧 ZIP。

| 平台 | 1.2.2 ZIP 字节 | 补丁字节 | 完整包大小 ÷ 补丁大小 |
| --- | ---: | ---: | ---: |
| Mac · Apple 芯片 | 311,642,298 | 450,801 | 691.3 |
| Mac · Intel | 321,463,053 | 450,713 | 713.2 |
| Windows x64 | 347,093,453 | 532,977 | 651.2 |

仅比较这两版的文件传输量，未计页面、请求头和本地读写。三个生成的 ZIP 保存到磁盘后，整包 SHA-256 都与正式包一致。错误文件、等长损坏包、中途取消和损坏补丁均未生成可保存的文件。后台单独统计成功传输的补丁，无法据此确认安装或活跃人数。

## 实时语音和操作

- AI-HIVE 实际连接使用 qwen3.8-omni-flash-realtime。一次合成中文语音测试中，第一轮回答未结束时插话并切换测试画面。服务在插话开始 686 毫秒后发出中断事件。第二轮语音结束事件到首段返回音频用时 1,006 毫秒。回答读到了新数字 8147，未沿用旧数字 5326。单次结果受网络、服务状态影响，未测扬声器实际停声时间。
- 用 Intel 发行包的本地语音识别、文字识别和连续操作模块测试 [Chrome 示例表格](https://dive.infimind.com/help/lab/)。按 32 毫秒送入合成语音「点击数据，然后点击筛选」，每次点击后取新画面。连续三次均从 35 条变成预期的 15 条，逐行验证一致。识别完成至第二次画面核对分别用时 2,253、2,226、2,220 毫秒，不含说话和识别时间。
- 上述网页测试用测试适配器向无头 Chrome 传递画面与鼠标事件。未覆盖用户本机麦克风、扬声器回声、系统授权或真实 WPS 业务数据。画面变化只能说明界面已有响应，重要操作仍需核实最终结果。
- 连接建立前只对暂时性故障重试一次。进入会话后断线停止共享和操作，不重放动作。已识别的限流、余额不足或授权失败直接提示。

## 测试范围与复现

本地 Node 测试 360 项，后台 Python 测试 28 项。正式安装包另在 Apple 芯片 Mac 和 Windows x64 分别通过 22 项和 24 项云端检查，采用合成样例。Mac 版尚未公证，Windows 版尚未签名。

在源码根目录运行下列命令。浏览器测试需要 Chrome 和 Playwright。差分测试请使用两个版本分别发布的三个 ZIP，并核对发行版校验值。重新压缩的文件字节可能不同。

```sh
node --test --test-concurrency=3 tests/*.test.cjs
python3 -m unittest discover -s analytics
python3 tools/build-upgrade.py 1.2.1 dist-121 dist-122
python3 tools/site.py
python3 tools/check-site.py
node tools/check-transfer.cjs dist-122
node tools/check-upgrade.cjs dist-121 dist-122
node tools/check-versions.cjs
```

## English

With an unchanged 1.2.1 ZIP, [the download page](https://dive.infimind.com/en/download/) checks the old file on your device, fetches one patch, then verifies every block before offering a new ZIP. The table compares file bytes only. All three saved archives matched the full release SHA-256. A patch transfer cannot confirm installation.

There were 360 local Node checks, 28 analytics tests and 22 Apple silicon plus 24 Windows x64 packaged checks. Mac builds are not notarized. Windows is unsigned.

One live AI-HIVE test with synthetic speech and two test frames interrupted the first response and correctly read the new number. The interruption event took 686 ms from the start of the second utterance. First audio arrived 1,006 ms after the second speech-end event. Three Intel package module tests filtered 35 rows to the expected 15 in headless Chrome using a test adapter. The median from recognized instruction to the second screen check was 2,226 ms. Physical microphone, speaker, OS permissions and real WPS workflows were outside these tests.
