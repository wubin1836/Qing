# Qing · 轻点

**An independent, open-source personal agent from China for macOS and Windows.** Combine MCP tools, CLI adapters and window control in a single conversation.

[Website](https://dive.infimind.com/en/?utm_source=github) · [Cases](#three-use-cases) · [Technical report](docs/architecture.en.md) · [Download](https://github.com/wubin1836/Qing/releases/latest) · [中文说明](README.md)

Meet **Didi** (点点), Qing’s little blue bunny with a paper plane. Explore a store report, a Bilibili video digest and game controls.

[![Explore three use cases, starting with a store report](docs/cases/shop-en.jpg)](https://dive.infimind.com/en/?utm_source=github#demo)

[Choose and verify your download](https://dive.infimind.com/en/download/) · [Help center](https://dive.infimind.com/en/help/) · [Practice in Chrome](https://dive.infimind.com/en/help/lab/) · [Watch both tests](https://dive.infimind.com/en/help/tests/) · [Chinese PDF handbook](https://dive.infimind.com/assets/Qing-1.2.0-Guide-zh-CN.pdf)

[Compare Skydive, Muse, MiniSkydive and Qing](https://dive.infimind.com/en/guides/desktop-agents/) · [Build a weekly brief](https://dive.infimind.com/en/guides/personal-agent/)

## Get started

1. On macOS 14+ pick [Apple silicon](https://github.com/wubin1836/Qing/releases/download/v1.2.0/Qing-1.2.0-darwin-arm64.zip) or [Intel](https://github.com/wubin1836/Qing/releases/download/v1.2.0/Qing-1.2.0-darwin-x64.zip). On [Windows x64](https://github.com/wubin1836/Qing/releases/download/v1.2.0/Qing-1.2.0-win32-x64.zip) extract the entire folder before running Qing.exe. Mac builds are not notarized and Windows builds are unsigned. [Verify checksums](https://github.com/wubin1836/Qing/releases/download/v1.2.0/SHA256SUMS.txt).
2. Use a sample window to test permissions. Ask answers questions, Guide shows where to click and Act runs authorized actions. Some steps need your confirmation. The desktop interface is in Chinese.
3. Connect your own AI-HIVE credentials for online chat, image or video generation. Content selected for online use may be sent to the provider. Local preferences are editable. Cloud personalization is off by default.

## One account for cloud models

Connect your own AI-HIVE API key for GPT-6.3 Astra, Qwen Omni and the available image and video models. Switching accounts stops the previous voice session. Qing ships without shared credentials. On first launch it removes the previous separate realtime key and host from your Qing profile. Use API mode for realtime voice and media. [Account setup](https://dive.infimind.com/en/guides/hive-account/)

## Talk and act in Qing 1.2.0

Choose 实时对话 → 一起看窗口, select a window and enable 边聊边做. You can interrupt a sequence by speaking or moving the pointer. The live model can suggest a visible label for a locally recognized command. Qing checks the target and requests approval for inferred actions and text entry. Ordinary calls remain read-only. [12 Mandarin commands with examples](https://dive.infimind.com/en/guides/voice-commands/) · [How it works](docs/live-drive.md) · [Offline test page](tests/live-drive-lab.html)

### From a voice turn to a click

1. [Qwen over AI-HIVE](app/duplex.cjs) streams audio both ways. During speech it receives about one shared-window JPEG per second.
2. [Local command handling](app/live-drive.cjs) checks the utterance and matches a unique label. Qwen may suggest a label for an existing command.
3. [The floating bar](app/drive-ui.js) requests approval for text entry and model proposals. New speech cancels pending steps.
4. [Window capture](app/sight.js) checks for changes before and after input. Verify the actual outcome yourself.

[Architecture and control boundaries](https://dive.infimind.com/en/help/engineering/) · [Test protocol and limitations](https://dive.infimind.com/en/help/tests/)

## Floating voice

Press Cmd + Shift + Space on Mac or Ctrl + Shift + Space on Windows. Select 实时对话. During a call, the same shortcut switches between the workspace and floating bar without reconnecting. Tap 打断 to stop playback locally. [Try the web demo](https://dive.infimind.com/en/#realtime).

Create your own [AI-HIVE API key](https://ai-hive.cn/platform/keys) and bind it in Preferences (偏好设置 → API). Choose 测试实时连接 to test voice access without audio or screen capture. Choose 开始语音 for voice alone or 一起看窗口 for one window. Interrupt by speaking. Press Esc to end the session.

The realtime path uses `qwen3.8-omni-flash-realtime`, with optional window sampling at about one frame per second during speech. Each session lasts up to three minutes. All model usage is charged to the active AI-HIVE account.

[Setup and privacy](https://dive.infimind.com/en/guides/realtime/) · [Verification notes](https://dive.infimind.com/en/help/tests/)

## Guides and free tools

[Browse all tutorials](https://dive.infimind.com/en/guides/?utm_source=github) including [Mac permissions](https://dive.infimind.com/en/guides/mac-permissions/?utm_source=github), [Windows control](https://dive.infimind.com/en/guides/windows-desktop/?utm_source=github) and [MCP setup](https://dive.infimind.com/en/guides/mcp-server/?utm_source=github).

Try [break-even volume](https://dive.infimind.com/en/guides/live-break-even/?utm_source=github), [ad ROAS](https://dive.infimind.com/en/guides/ad-roas/?utm_source=github) or [discount scenarios](https://dive.infimind.com/en/guides/discount-calculator/?utm_source=github) in your browser. Copy the resulting Chinese prompt into Qing to create a workbook.

## Three use cases

Open a preview to explore the corresponding [interactive example](https://dive.infimind.com/en/?utm_source=github#demo).

| [Store review](https://dive.infimind.com/en/?utm_source=github#shop) | [Creator digest](https://dive.infimind.com/en/?utm_source=github#tim) | [Game control](https://dive.infimind.com/en/?utm_source=github#game) |
| :--- | :--- | :--- |
| [![Qianniu, Qianchuan and WPS](docs/cases/shop-en.jpg)](https://dive.infimind.com/en/?utm_source=github#shop) | [![Researching Tim on Bilibili](docs/cases/tim-en.jpg)](https://dive.infimind.com/en/?utm_source=github#tim) | [![Official Delta Force scene](docs/cases/game-en.jpg)](https://dive.infimind.com/en/?utm_source=github#game) |
| What did an extra ¥400 in ad spend buy? Compare store sales and ad-attributed revenue separately in a [sample workbook](website/assets/shop-en.xlsx). | Use Chrome to look up Tim’s recent Bilibili posts. Draft an email with publication dates and links for review. | A Windows user reported movement and firing in Delta Force. [Official gameplay](https://www.bilibili.com/video/BV1X1421C7qJ/) illustrates the setting. |

The first two examples are staged workflows with sample data and an unsent draft. We have no recording of the reported game session. Third-party imagery belongs to the respective owners. Source links appear in each example on the website.

## Technical report

**[How Qing executes desktop tasks](docs/architecture.en.md)** · [Web and print edition](https://dive.infimind.com/en/guides/architecture/?utm_source=github) · [中文](docs/architecture.md)

A target can move while the model is deciding where to click. A connected service might even change its tool definitions. Follow a request through routing, target validation, execution and file verification, with decision rules, experiments and links to the implementation.

[![Figure 1. From authorization to output verification](website/assets/architecture-en.svg)](docs/architecture.en.md)

Version 1.2.0 passed 344 local tests, 22 packaged checks on Apple silicon and 24 on Windows. The following fault-injection results are from 0.9.0. In a simulation of 3,200 requests with 64 injected faults, the client blocked all 64 duplicate attempts during cooldown. [Methods and limitations](https://dive.infimind.com/en/guides/architecture/#sec-08) distinguish this experiment from release checks and field reports.

## Architecture

[Tool bridge](app/bridge-tools.cjs) handles MCP tools and command adapters. [Window sessions](app/session.cjs) check the selected window before input. [Task orchestration](app/conductor.cjs) coordinates supported workflows across apps. The catalog lists 851 apps and tools. Capabilities vary by OS, installation and authorization. Screen understanding uses samples.

See [model integration](app/hive.cjs), [image and video jobs](app/creative.cjs), [memory](app/memory.cjs) and [build instructions](README.md#从源码构建). The independent Qing project is unaffiliated with OpenAI. Original code is [Apache-2.0](LICENSE). The client is free forever. Third-party model services, weights and credits retain their own terms and may cost money. See [third-party notices](app/ThirdParty.txt). Follow [releases](https://github.com/wubin1836/Qing/releases) for updates.
