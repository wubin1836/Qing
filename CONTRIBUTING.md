# 参与轻点 Qing · Contributing

一个能重复的问题、一条更自然的中文口令或一条文档修正，都可以从这里开始。中文和英文都欢迎。

## 复现一个问题

1. 在独立浏览器窗口打开[练习表](https://dive.infimind.com/help/lab/?utm_source=github-issues)。只使用示例数据。
2. 记录系统、轻点版本、模式、目标窗口和口令。比如「向下滚动三次」，第一步后说「停一下，改成向上滚动」。预期剩余两步取消。
3. 在 [Issues](https://github.com/wubin1836/Qing/issues/new/choose) 写清实际结果、复现频率和最少步骤。请勿上传账号、密钥、完整日志、私人文件或真实工作屏幕。涉及安全风险的细节请勿公开。

## 第一次提交代码

- **语音控制**　从 [command](app/live-drive.cjs) 和[测试](tests/live-drive.test.cjs)开始。用合成数据覆盖改口、同名按钮或过期确认。
- **软件适配**　写出软件版本、支持平台和最小任务。说明如何识别成功，怎样让用户取消。请保留权限校验与操作前复核。
- **文档与网站**　编辑 [tools](tools/) 中的生成源。中英文一起检查，提交对应的静态页面。下载包单独发布。

Node.js 22+ 与 Python 3.10+ 可运行以下检查。单独执行这些测试无需提供 AI-HIVE 密钥。

```sh
node --test --test-concurrency=3 tests/*.test.cjs
python3 -m unittest discover -s analytics
python3 tools/site.py
python3 tools/check-site.py
node tools/check-voice-guide.cjs
```

桌面端编译请按[构建指南](README.md#从源码构建)准备 macOS 工具链。提交时说明用户看到的改变、复现方法和测试环境。区分模拟测试和真实设备结果。

## English

Report a [bug or workflow request](https://github.com/wubin1836/Qing/issues/new/choose) in English or Chinese. Reproduce it with the [sample window](https://dive.infimind.com/en/help/lab/?utm_source=github-issues). Include the app and OS versions, mode, expected result and what happened. Never post access keys, private logs or user data.

For your first patch, try a focused parser regression, a tested software adapter or a bilingual guide correction. Keep authorization, cancellation and result checks intact. Run the checks above and say which tests used real devices. Change the website sources in tools first, regenerate the static pages and include them in your pull request. See the [source tour](https://dive.infimind.com/en/guides/github/?utm_source=github-issues).

### 可选浏览器检查 / Optional browser checks

本地装有 Playwright 和 Chrome 时，在仓库根目录启动静态服务器，用另一个终端运行浏览器测试。脚本使用独立的无头浏览器和模拟剪贴板，检查两种语言、三种屏宽、口令中断、练习表结果和校验值提示。

With Playwright and Chrome available, serve the static build from the repository root. Run the second command in another terminal. The test uses isolated browser contexts, a stub clipboard and no third-party requests.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory website
node tools/check-permission-guide.cjs
node tools/check-browser.cjs
```

### 发行包与断点续传 / Release downloads

用已验证的安装包生成分段校验清单，重新构建官网，再用 Chrome 和 Playwright 测试暂停、续传与文件完整性。分段下载只需下载页访问同源的 `/downloads/`，部署时应保留其他页面的连接限制。

Generate block digests from verified archives, rebuild the website and test the saved files. Only the download page needs access to same-origin `/downloads/` through its connection policy.

```sh
python3 tools/release-manifest.py dist-125
python3 tools/build-upgrade.py 1.2.4 dist-124 dist-125
python3 tools/build-upgrade.py 1.2.3 dist-123 dist-125 --extra
python3 tools/build-upgrade.py 1.2.2 dist-122 dist-125 --extra
python3 tools/build-upgrade.py 1.2.1 dist-121 dist-125 --extra
python3 tools/build-upgrade.py 1.2.0 dist-120 dist-125 --extra
python3 tools/site.py
node tools/check-transfer.cjs dist-125
node tools/check-upgrade.cjs dist-124 dist-125
node tools/check-upgrade.cjs dist-123 dist-125 --from=1.2.3
node tools/check-upgrade.cjs dist-122 dist-125 --from=1.2.2
node tools/check-upgrade.cjs dist-121 dist-125 --from=1.2.1
node tools/check-upgrade.cjs dist-120 dist-125 --from=1.2.0
```

本次差分测试依赖六版未经修改的正式 ZIP，旧版放入 dist-120 至 dist-124。详见[验收方法](docs/validation-125.md)。

Delta tests require unmodified official ZIPs from all six versions. Place the older files in dist-120 through dist-124. See [verification notes](docs/validation-125.md#english).
