<div align="center">

[**Website**](https://dive.infimind.com/en/?utm_source=github-readme) · [**Download**](https://dive.infimind.com/en/download/?utm_source=github-readme) · [**Watch 25 seconds**](https://dive.infimind.com/en/help/chrome-voice-control/?utm_source=github-readme) · [**Help**](https://dive.infimind.com/en/help/?utm_source=github-readme) · [**中文**](README.md)

[![Qing · An open-source desktop agent for Mandarin voice control](website/assets/qing-share-en.png)](https://dive.infimind.com/en/?utm_source=github-readme#demo)

</div>

# Qing 轻点 · Control your computer in Mandarin

Ask Qing to scroll down three times in Chrome. After the first scroll, say “停一下，改成向上滚动” (wait, scroll up instead). Qing cancels the pending steps and changes direction. You can also take over with your mouse.

Qing is an independent **open-source desktop agent** from China for macOS and Windows. It combines full-duplex voice, Computer Use, MCP and CLI adapters. [Compare Qing, Skydive, Muse and MiniSkydive](https://dive.infimind.com/en/guides/desktop-agents/?utm_source=github-readme).

**Free client** · [Apache 2.0](LICENSE) · Chinese desktop interface and voice commands. Online models require [your own AI-HIVE account](https://dive.infimind.com/en/guides/hive-account/?utm_source=github-readme) and may incur charges.

| Platform | Download v1.2.5 | Mirror |
| --- | --- | --- |
| macOS 14+ · Apple silicon | [Apple silicon · 297 MiB](https://github.com/wubin1836/Qing/releases/download/v1.2.5/Qing-1.2.5-darwin-arm64.zip) | [Official site](https://dive.infimind.com/downloads/Qing-1.2.5-darwin-arm64.zip?utm_source=github-readme) |
| macOS 14+ · Intel | [Intel · 307 MiB](https://github.com/wubin1836/Qing/releases/download/v1.2.5/Qing-1.2.5-darwin-x64.zip) | [Official site](https://dive.infimind.com/downloads/Qing-1.2.5-darwin-x64.zip?utm_source=github-readme) |
| Windows · x64 | [Windows · 331 MiB](https://github.com/wubin1836/Qing/releases/download/v1.2.5/Qing-1.2.5-win32-x64.zip) | [Official site](https://dive.infimind.com/downloads/Qing-1.2.5-win32-x64.zip?utm_source=github-readme) |

Mac builds are not notarized. The Windows build is unsigned. [Verify SHA-256 before extraction](https://dive.infimind.com/en/download/?utm_source=github-readme) · [All releases](https://github.com/wubin1836/Qing/releases) · [Chinese PDF handbook](https://dive.infimind.com/assets/Qing-1.2.5-Guide-zh-CN.pdf?utm_source=github-readme)

**Kept your original ZIP from 1.2.0 through 1.2.4?** [Update on your computer](https://dive.infimind.com/en/download/?utm_source=github-readme#quickUpdate) with a 429–562 KiB patch. Your browser verifies the old archive locally and builds a full new ZIP. You can also use the full downloads above.

**Change your mind before the first sound.** Press 打断 to dismiss a pending or spoken reply. Actions continue. Press 停止操作 to stop the reply and remaining steps together. Esc ends sharing and the call. After a long pause, the local recognizer warms up again when speech starts.

**Mac permission issue after upgrading?** Check the version in the setup guide and click 复制应用路径. In System Settings, choose +, press Shift + Cmd + G and paste the path to select the running copy. [Troubleshooting](https://dive.infimind.com/en/help/troubleshooting/)

[**1.2.5 verification notes**](docs/validation-125.md#english)

**Start with 1.2.5**　Open 开始前检查 to review account access, voice resources and OS permissions. Test the connection, then choose and approve a window. The [website](https://dive.infimind.com/en/download/?utm_source=github-readme) supports resuming and verifying interrupted downloads.

## See it before installing

[**Try an interruption in your browser**](https://dive.infimind.com/en/help/chrome-voice-control/?utm_source=github-readme#try) · Start three downward scrolls and reverse after one. The simulation uses the parser on main without microphone or desktop access.

| Real-time recording | What to look for |
| --- | --- |
| [25 s · Interrupting an action](https://dive.infimind.com/en/help/chrome-voice-control/?utm_source=github-readme) | [At 0:18](https://dive.infimind.com/en/help/chrome-voice-control/?t=18&utm_source=github-readme#player), does the old scroll sequence stop? |
| [36 s · Text entry and grounding](https://dive.infimind.com/en/help/qwen-screen-input/?utm_source=github-readme) | [At 0:08](https://dive.infimind.com/en/help/qwen-screen-input/?t=8&utm_source=github-readme#player), notice the approval step before typing. |

Qing operates Chrome with sample data and synthetic Mandarin speech. The test harness approves the steps. [Practice table](https://dive.infimind.com/en/help/lab/?utm_source=github-readme) · [12 Mandarin commands](https://dive.infimind.com/en/guides/voice-commands/?utm_source=github-readme) · [Test conditions](https://dive.infimind.com/en/help/tests/?utm_source=github-readme)

## Get started

1. Move the Mac app to Applications or extract the complete Windows archive before running Qing.exe.
2. Use a sample window to test permissions. Ask answers questions, Guide shows where to click and Act runs authorized actions. Some steps need your confirmation. The desktop interface is in Chinese.
3. Connect your own AI-HIVE credentials for online chat, image or video generation. Content selected for online use may be sent to the provider. Local preferences are editable. Cloud personalization is off by default.

## Three use cases

Meet **Didi** (点点), the blue bunny holding a paper plane. Open a preview to explore the corresponding [interactive example](https://dive.infimind.com/en/?utm_source=github-readme#demo).

| [Store review](https://dive.infimind.com/en/?utm_source=github-readme#shop) | [Creator digest](https://dive.infimind.com/en/?utm_source=github-readme#tim) | [Game control](https://dive.infimind.com/en/?utm_source=github-readme#game) |
| :--- | :--- | :--- |
| [![Qianniu, Qianchuan and WPS](docs/cases/shop-en.jpg)](https://dive.infimind.com/en/?utm_source=github-readme#shop) | [![Researching Tim on Bilibili](docs/cases/tim-en.jpg)](https://dive.infimind.com/en/?utm_source=github-readme#tim) | [![Official Delta Force scene](docs/cases/game-en.jpg)](https://dive.infimind.com/en/?utm_source=github-readme#game) |
| What did an extra ¥400 in ad spend buy? Compare store sales and ad-attributed revenue separately in a [sample workbook](website/assets/shop-en.xlsx). | Use Chrome to look up Tim’s recent Bilibili posts. Draft an email with publication dates and links for review. | A Windows user reported movement and firing in Delta Force. [Official gameplay](https://www.bilibili.com/video/BV1X1421C7qJ/) illustrates the setting. |

The first two examples are staged workflows with sample data and an unsent draft. We have no recording of the reported game session. Third-party imagery belongs to the respective owners. Source links appear in each example on the website.

[Store report](https://dive.infimind.com/en/guides/qianchuan-wps/?utm_source=github-readme) · [Bilibili digest template](https://dive.infimind.com/en/guides/bilibili-digest/?utm_source=github-readme) · [Game window compatibility](https://dive.infimind.com/en/guides/delta-force/?utm_source=github-readme)

## One account for cloud models

Connect your own AI-HIVE API key for GPT-6.3 Astra, Qwen Omni and the available image and video models. Switching accounts stops the previous voice session. Qing ships without shared credentials. On first launch it removes the previous separate realtime key and host from your Qing profile. Use API mode for realtime voice and media. [Account setup](https://dive.infimind.com/en/guides/hive-account/?utm_source=github-readme)

## Talk and act in Qing 1.2.5

Choose 实时对话 → 一起看窗口, select a window and enable 边聊边做. You can interrupt a sequence by speaking or moving the pointer. The live model can suggest a visible label for a locally recognized command. Qing checks the target and requests approval for inferred actions and text entry. Ordinary calls remain read-only. [12 Mandarin commands with examples](https://dive.infimind.com/en/guides/voice-commands/?utm_source=github-readme) · [How it works](docs/live-drive.md) · [Offline test page](tests/live-drive-lab.html)

### From a voice turn to a click

1. [Qwen over AI-HIVE](app/duplex.cjs) streams audio both ways. During speech it receives about one shared-window JPEG per second.
2. [Local command handling](app/live-drive.cjs) checks the utterance and matches a unique label. Qwen may suggest a label for an existing command.
3. [The floating bar](app/drive-ui.js) requests approval for text entry and model proposals. New speech cancels pending steps.
4. [Window capture](app/sight.js) checks for changes before and after input. Verify the actual outcome yourself.

[Architecture and control boundaries](https://dive.infimind.com/en/help/engineering/?utm_source=github-readme) · [Test protocol and limitations](https://dive.infimind.com/en/help/tests/?utm_source=github-readme)

## Floating voice

Press Cmd + Shift + Space on Mac or Ctrl + Shift + Space on Windows. Select 实时对话. During a call, the same shortcut switches between the workspace and floating bar without reconnecting. Tap 打断 to stop playback locally. [Try the web demo](https://dive.infimind.com/en/?utm_source=github-readme#realtime).

Create your own [AI-HIVE API key](https://ai-hive.cn/platform/keys) and bind it in Preferences (偏好设置 → API). Choose 测试实时连接 to test voice access without audio or screen capture. Choose 开始语音 for voice alone or 一起看窗口 for one window. Interrupt by speaking. Press Esc to end the session.

The realtime path uses `qwen3.8-omni-flash-realtime`, with optional window sampling at about one frame per second during speech. Each session lasts up to three minutes. All model usage is charged to the active AI-HIVE account.

[Setup and privacy](https://dive.infimind.com/en/guides/realtime/?utm_source=github-readme) · [Verification notes](https://dive.infimind.com/en/help/tests/?utm_source=github-readme)

## Guides and free tools

[Browse all tutorials](https://dive.infimind.com/en/guides/?utm_source=github-readme) including [Mac permissions](https://dive.infimind.com/en/guides/mac-permissions/?utm_source=github-readme), [Windows control](https://dive.infimind.com/en/guides/windows-desktop/?utm_source=github-readme) and [MCP setup](https://dive.infimind.com/en/guides/mcp-server/?utm_source=github-readme).

Try [break-even volume](https://dive.infimind.com/en/guides/live-break-even/?utm_source=github-readme), [ad ROAS](https://dive.infimind.com/en/guides/ad-roas/?utm_source=github-readme) or [discount scenarios](https://dive.infimind.com/en/guides/discount-calculator/?utm_source=github-readme) in your browser. Copy the resulting Chinese prompt into Qing to create a workbook.

## Technical report

**[How Qing executes desktop tasks](docs/architecture.en.md)** · [Web and print edition](https://dive.infimind.com/en/guides/architecture/?utm_source=github-readme) · [中文](docs/architecture.md)

A target can move while the model is deciding where to click. A connected service might even change its tool definitions. Follow a request through routing, target validation, execution and file verification, with decision rules, experiments and links to the implementation.

[![Figure 1. From authorization to output verification](website/assets/architecture-en.svg)](docs/architecture.en.md)

Version 1.2.5 passed 371 local tests, 22 packaged checks on Apple silicon and 24 on Windows. The following fault-injection results are from 0.9.0. In a simulation of 3,200 requests with 64 injected faults, the client blocked all 64 duplicate attempts during cooldown. [Methods and limitations](https://dive.infimind.com/en/guides/architecture/?utm_source=github-readme#sec-08) distinguish this experiment from release checks and field reports.

## Architecture

[Tool bridge](app/bridge-tools.cjs) handles MCP tools and command adapters. [Window sessions](app/session.cjs) check the selected window before input. [Task orchestration](app/conductor.cjs) coordinates supported workflows across apps. The catalog lists 851 apps and tools. Capabilities vary by OS, installation and authorization. Screen understanding uses samples.

In 1.2.5, macOS can reuse a text recognition process within one live instruction. Each read uses a fresh frame. Cancellation or 2.5 seconds of inactivity ends the process. Rebuild native helpers after updating, then run `node tools/check-mac-ocr.cjs` to compare both readers.

See [model integration](app/hive.cjs), [image and video jobs](app/creative.cjs), [memory](app/memory.cjs) and [build instructions](README.md#从源码构建). The independent Qing project is unaffiliated with OpenAI. Original code is [Apache-2.0](LICENSE). The client is free forever. Third-party model services, weights and credits retain their own terms and may cost money. See [third-party notices](app/ThirdParty.txt). Follow [releases](https://github.com/wubin1836/Qing/releases) for updates.

[Source tour](https://dive.infimind.com/en/guides/github/?utm_source=github-readme) · [Contribute](CONTRIBUTING.md) · [Report a problem](https://github.com/wubin1836/Qing/issues/new/choose)
