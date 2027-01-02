# 轻点 Qing 1.2.1 验证记录

[English](#english) · [下载与校验](https://dive.infimind.com/download/?utm_source=github-readme)

## 如何复现

先按[构建说明](../README.md#从源码构建)安装依赖。以下检查无需账号或 API 密钥。

```sh
node --test --test-concurrency=3 tests/*.test.cjs
python3 -m unittest discover -s analytics
python3 tools/site.py
python3 tools/check-site.py
node tools/check-voice-guide.cjs
```

浏览器检查需要 Chrome 和 Playwright。先用合成数据验证暂停、刷新续传、损坏分段恢复、异常响应拒绝与最终文件摘要。可选的第二条命令读取你构建的 ZIP，按版本清单核对三个真实包。服务只在测试期间监听本机回环地址。

```sh
node tools/check-transfer.cjs
node tools/check-transfer.cjs dist-121
```

## 本次结果

| 检查对象 | 结果与适用范围 |
| --- | --- |
| 代码 | 354 项 Node.js 测试通过。含合成语音、确认、取消、并发和网络错误处理。 |
| Apple 芯片 Mac | 22 项安装包检查通过。包含程序启动、首次使用、权限状态、未登录时的检查页和本机文档。 |
| Windows x64 | 24 项安装包检查通过。另测计算到 XLSX 和 Chrome 中跨两个测试站点的连续点击。 |
| Intel Mac | 安装包文件、架构、签名完整性和校验值检查通过。交互在隔离的 Electron 开发环境验证。 |
| 浏览器下载 | 两个 Mac 版本和 Windows 版本分段保存后，完整 ZIP 的 SHA-256 都与发行清单一致。 |

云测在隔离环境用合成样例运行，先核对 ZIP 摘要。没有测试个人账号、真实麦克风对话、第三方 WPS 安装或交互式系统授权。Windows 浏览器案例中，两次点击事件间隔 6.68 秒。此数据只来自一次操作，不能推出稳定延迟或可用率。官网保留的实时语音录像录制于 1.2.0。

## 下载与隐私

直接下载和 GitHub 镜像仍可使用。可选的续传功能以 4 MiB 分段请求相同的 ZIP，逐段检查 SHA-256，刷新恢复时重新核对已存数据。进度和文件保留在当前浏览器，可点「清除分段」。超过 48 小时的分段在下一次进入下载页时清理。请在电脑上保存足够空间，并在保存后对照 [SHA256SUMS.txt](https://github.com/wubin1836/Qing/releases/download/v1.2.1/SHA256SUMS.txt) 核对文件。服务器发送完成与用户实际安装是两项不同的指标。

## English

Qing 1.2.1 passed 354 Node.js checks. Hosted Apple silicon and Windows x64 machines ran 22 and 24 checks respectively against archives validated by SHA-256. These include first launch, setup without credentials and local document workflows. Windows also exercised calculation to XLSX and two real clicks across separate test origins in Chrome. The observed 6.68 s between clicks is a single measurement. Intel Mac checks covered archive contents, signature integrity and architecture, with UI tests in an isolated Electron development environment.

Synthetic tests exclude personal accounts, live microphone conversations, WPS installations and interactive system permission grants. They do not establish an availability guarantee. The public voice clips are from 1.2.0.

With Chrome and Playwright installed, run the transfer checks above to test pause, reload, resume, repair of corrupt blocks and rejection of invalid server responses. The second command checks complete saved archives against the release digests. Blocks are saved in the current browser only. Clear manually or revisit the download page to discard blocks older than 48 hours.
