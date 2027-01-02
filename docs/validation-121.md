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

## 补充实测

**AI-HIVE 实时通道。** 使用 Intel 安装包的实时模块连接千问，先让它从一开始报数。收到首段音频后，在三个不同时间点送入第二段合成普通话，同时把测试订单从 5326 切到新号码。每次都建立独立会话。四次连接检查中有一次在送入音频前失败，未取得可定位的错误原因。稍后重测成功。三次进入对话的测试均停止原回答，并正确说出新画面的号码。

| 新画面号码 | 送入第二段语音至服务返回中断 | 服务检出第二段语音结束至新回答首段音频 |
| --- | ---: | ---: |
| 8147 | 368 ms | 1,053 ms |
| 3762 | 377 ms | 977 ms |
| 9254（复测） | 333 ms | 1,017 ms |

这里测量客户端收到的事件。没有使用真人声音、麦克风、扬声器回录或个人桌面。测试发送语音和间隔采样的图像，未传输连续编码视频。小样本不能代表日常网络下的成功率和实际听感。

**语音到操作。** 在独立 Chrome 会话打开[示例表格](https://dive.infimind.com/help/lab/)。把合成指令送入安装包的本机语音识别、窗口文字识别及操作模块，测试适配器负责把画面和点击连接到页面。两次点击后，35 行变为 15 行，与进度大于 50 的预期记录逐条相符。识别出指令后至验证完成约 2.4 秒。这项测试没有覆盖真实桌面的权限弹窗和鼠标驱动。

**连续识别。** Intel Mac 用相同的中英文表格交替测试四轮。两帧合计耗时中位数由每帧重新启动的 4,125 ms 降至复用的 3,578.5 ms，文字与坐标一致。Apple 芯片的[发行提交](https://github.com/wubin1836/Qing/actions/runs/53283933261)单轮为 4,688 → 4,647 ms，另一次 [macOS 15](https://github.com/wubin1836/Qing/actions/runs/53285846611) 为 5,103 → 2,983 ms。两次运行环境不同，不能直接比较。

## 下载与隐私

直接下载和 GitHub 镜像仍可使用。可选的续传功能以 4 MiB 分段请求相同的 ZIP，逐段检查 SHA-256，刷新恢复时重新核对已存数据。进度和文件保留在当前浏览器，可点「清除分段」。超过 48 小时的分段在下一次进入下载页时清理。请在电脑上保存足够空间，并在保存后对照 [SHA256SUMS.txt](https://github.com/wubin1836/Qing/releases/download/v1.2.1/SHA256SUMS.txt) 核对文件。服务器发送完成与用户实际安装是两项不同的指标。

**弱网复测。** 旧的固定超时会打断仍在接收的分段。官网下载页现按连续 45 秒无数据判断超时。在不缩短计时器的测试里，持续约 51.7 秒的慢速分段只请求一次，真正停滞的分段重试一次后恢复。Intel 整包公网测试曾在 9 分钟触及测试工具的等待上限。修复后用已校验的三个安装包分别预填缓存，再从公网补齐各自末尾 3 段，三份完整 ZIP 均通过 SHA-256 对照。预填缓存的结果不用于评估完整公网下载速度。

## English

Qing 1.2.1 passed 354 Node.js checks. Hosted Apple silicon and Windows x64 machines ran 22 and 24 checks respectively against archives validated by SHA-256. These include first launch, setup without credentials and local document workflows. Windows also exercised calculation to XLSX and two real clicks across separate test origins in Chrome. The observed 6.68 s between clicks is a single measurement. Intel Mac checks covered archive contents, signature integrity and architecture, with UI tests in an isolated Electron development environment.

Synthetic tests exclude personal accounts, live microphone conversations, WPS installations and interactive system permission grants. They do not establish an availability guarantee. The public voice clips are from 1.2.0.

With Chrome and Playwright installed, run the transfer checks above to test pause, reload, resume, repair of corrupt blocks and rejection of invalid server responses. The second command checks complete saved archives against the release digests. Blocks are saved in the current browser only. Clear manually or revisit the download page to discard blocks older than 48 hours.


### Additional checks

Three synthetic speech interruptions were recognized by the live AI-HIVE service. One of four readiness probes failed before any audio was sent. A later attempt succeeded. The three successful sessions read the new order numbers from sampled test frames. From the beginning of the interrupting input to the service event, the client recorded 368, 377 and 333 ms. These are event timings, not speaker latency. Separate browser testing used the installed components for speech, OCR and planning, with a test adapter for screen input and clicks. The example table went from 35 to 15 rows as expected.

A 51.7-second block with steady progress survived without retries. A stalled stream retried once after 45 seconds of inactivity. After the initial Intel full transfer hit the test harness time limit, each package was checked by preloading verified blocks and fetching the last three from the production server. All three complete SHA-256 digests matched.
