# Qing · 轻点

**A free, open-source Chinese desktop assistant in the style of Skydive.** Combine MCP tools, CLI adapters and window control in a single conversation.

[Website](https://dive.infimind.com/en/?utm_source=github) · [Windows case study](https://dive.infimind.com/en/?utm_source=github#demo) · [Download](https://github.com/wubin1836/Qing/releases/latest) · [中文说明](README.md)

![Qing desktop workflow with sample data](website/assets/plus.png)

## Get started

1. On macOS 14+ pick [Apple silicon](https://github.com/wubin1836/Qing/releases/download/v0.9.0/Qing-0.9.0-darwin-arm64.zip) or [Intel](https://github.com/wubin1836/Qing/releases/download/v0.9.0/Qing-0.9.0-darwin-x64.zip). On [Windows x64](https://github.com/wubin1836/Qing/releases/download/v0.9.0/Qing-0.9.0-win32-x64.zip) extract the entire folder before running Qing.exe. These are preview builds. Mac builds are not notarized and Windows builds are unsigned. [Verify checksums](https://github.com/wubin1836/Qing/releases/download/v0.9.0/SHA256SUMS.txt).
2. Use a sample window to test permissions. Ask answers questions, Guide shows where to click and Act runs authorized actions. Some steps need your confirmation. The desktop interface is in Chinese.
3. Connect your own AI-HIVE credentials for online chat, image or video generation. Content selected for online use may be sent to the provider. Local preferences are editable. Cloud personalization is off by default.

## Architecture

[Tool bridge](app/bridge-tools.cjs) handles MCP tools and command adapters. [Window sessions](app/session.cjs) check the selected window before input. [Task orchestration](app/conductor.cjs) coordinates supported workflows across apps. The catalog lists 851 apps and tools. Capabilities vary by OS, installation and authorization. A Windows user reported movement and firing in Delta Force. Official game images illustrate the setting. We have no recording of that session. Screen understanding uses samples.

See [model integration](app/hive.cjs), [image and video jobs](app/creative.cjs), [memory](app/memory.cjs) and [build instructions](README.md#从源码构建). The independent Qing project is unaffiliated with OpenAI. Original code is [Apache-2.0](LICENSE). The client is free forever. Third-party model services, weights and credits retain their own terms and may cost money. See [third-party notices](app/ThirdParty.txt). Follow [releases](https://github.com/wubin1836/Qing/releases) for updates.
