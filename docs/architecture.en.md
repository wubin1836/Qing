# How Qing executes desktop tasks

A desktop assistant needs to know which tools are available, whether a target is still in the same place and whether an output can be opened again. This report follows those decisions through the open-source Qing 1.2.0 client.

[Website](https://dive.infimind.com/en/) · [Web edition](https://dive.infimind.com/en/guides/architecture/) · [中文](architecture.md) · [Release v1.2.0](https://github.com/wubin1836/Qing/releases/tag/v1.2.0)

## Abstract

Qing turns supported requests into reviewable steps. It checks user intent and available integrations, uses an MCP server, a command adapter or a native window operation, then checks the outcome. Multi-app recipes keep their own progress and support pauses. The report distinguishes implementation evidence, controlled tests and illustrative use cases.

![Figure 1. Inputs, routing, execution and verification](../website/assets/architecture-en.svg)

## 01 Tasks and authorization

Consider a request to multiply 128 by 36, create a WPS sheet and a Chrome dashboard, then draft an update for Lark. Seeing WPS launch is useful evidence. Verifying that 4608 reached the output requires a separate check.

Ask returns an answer. Guide points to a location for the user to click. Act can perform supported operations after authorization. OS permissions, service credentials and consent for the current task are separate concerns. A window request includes the goal, mode, window, preview and recent steps. Reopening a conversation requires checking the target again.

[01] [Desktop](../app/ui.js) · [Sessions](../app/session.cjs) · [Plan parsing](../app/core.cjs) · [Permissions](../app/permissions.cjs)

## 02 Three execution paths

Explicit tool requests, supported recipes, installation state, credentials and the selected window influence routing. The paths have separate entry points. Automatic fallback across all applications is not guaranteed.

| Path | Use case | Checks | Evidence |
| --- | --- | --- | --- |
| MCP | A service exposes a tool | Definition and required arguments | Tool result |
| CLI | A command adapter exists | Executable and argument list | Exit status and output |
| Window control | A visible UI needs input | Target identity, permission and current frame | Action receipt and subsequent view |
| Multi-app recipe | Supported inputs and outputs | Step order and task token | File, dashboard and draft status |

The local stdio client initializes a session and pages through `tools/list`. It compares the current tool name, description and schema with the reviewed snapshot, checks required fields and then issues `tools/call`. A definition change requires another review.

CLI adapters start a process with an argument array and `shell: false`. Supported examples include formatting JSON with Prettier and inspecting media with FFmpeg. The catalog has 851 entries. Installation, authorization and executable operations are tracked separately.

[02] [Matching](../app/directory.js) · [Catalog](../app/directory.cjs) · [Process bridge](../app/bridge-tools.cjs) · [Updates](../app/directory-sync.cjs)

## 03 Voice, windows and account isolation

A preview binds to a process and window. Local OCR can match an explicit button label. Duplicate labels may require user selection. When the task requires interpretation, the configured model can analyze the selected input.

A live request can include up to three prior frames in time order, one current frame and a voice segment. Earlier frames supply context. Coordinates refer to the latest frame. Local dictation also supports SenseVoice. The two input paths transmit different data.

Realtime voice opens an encrypted WebSocket with AI-HIVE. Microphone input continues during playback. Qing sends 16 kHz mono PCM in 64 ms blocks and schedules 24 kHz output with captions. On a new speech event the player clears queued audio and the session filters events by response ID. Window sharing adds at most one sampled image per second during speech, so rapid changes can be missed.

The floating bar and workspace share the same audio graph and WebSocket. Local speech energy reduces playback volume before server confirmation. One recent image of an approved window may be held locally for up to 1.4 seconds and sent only after voice detection. Short audio bursts during resize are merged in order.

Qing checks the active API connection at session start. Voice access is verified separately from the text catalog. Switching accounts ends the old session. Calls start in Q&A mode. Talk and Act requires fresh permission for a single selected window. Cross-app workflows use a separate approval flow.

The local detector analyzes 16 ms audio windows and interrupts pending work on new speech. Qing matches explicit labels with OCR. For inferred clicks, Qwen may suggest a label through `select_control` for an existing local utterance. It cannot specify coordinates or grant approval. Typing and model suggestions need review within 15 seconds.

Qing requests a fresh frame from the active video track and rechecks the target. Unresolved single steps may invoke GPT-6.3 Astra under the active account at extra cost. The client stops if a visible change after input cannot be confirmed. A visual change alone does not establish business success.

[Live command handling](../app/live-drive.cjs) · [Review controls](../app/drive-ui.js) · [Regression tests](../tests/live-drive.test.cjs)

[Realtime connection](../app/duplex.cjs) · [Playback](../app/duplex.js) · [Account changes](../app/connections.cjs) · [1.1.0 results](../docs/realtime-110.md)

[03] [Live requests](../app/sight.cjs) · [Speech](../app/speech.cjs) · [Streaming](../app/stream.cjs) · [Local matching](../app/local.cjs)

## 04 Rechecking before a click

A dialog can cover a button between recognition and input. Qing takes another image after activating the target. For each pixel p in two 96 × 96 bitmaps it computes `D(p) = |ΔR| + |ΔG| + |ΔB|`. A difference above 110 counts as changed. G counts changes across the frame. L counts changes within less than five sample pixels of the target on both axes.

`Stop if input is invalid, G > 320 or L > 6`

Seven local changes can stop a click even with little global change. A page transition with 321 changes can stop it even if the target is unchanged. Animation can trigger false stops, and subtle changes may escape detection.

```text
Receive the proposed action
Check its identifier, permission and age
Activate and verify the process and window
Compare the current frame and target neighborhood
Pause on mismatch and ask for a new review
Otherwise guide or dispatch the authorized action
Observe again before the next step
```

A normal preview expires after 180 seconds and a pending action after 60 seconds. The general window path has a six-step limit. Multi-app recipes use a separate execution state. OS focus rules affect the native implementation.

[04] [Image comparison](../app/session.cjs) · [macOS](../native/Window.m) · [Windows](../native/Window.ps1) · [Recheck tests](../tests/window-recheck.test.cjs)

## 05 Multi-app execution and readback

A recipe separates inputs from outputs. The current token, step, generated files and pause state are tracked together. Reentrant and stale execution requests are rejected.

For 128 × 36, the workflow checks 4608 and uses the result to create the requested outputs. Files are created exclusively and read back for byte comparison. A later request to reopen a file checks its identity and digest. Creating a file, launching a viewer and matching its window are separate results. Byte equality alone cannot establish business correctness.

[05] [Recipes](../app/routes.js) · [Orchestration](../app/conductor.cjs) · [Office output](../app/office.cjs) · [Window checks](../app/result-window.cjs)

## 06 Materials, models and memory

Files, pages and videos become labeled text or sampled frames for review. Attachment analysis and live control have separate entry points. Content on a page or in a document cannot independently authorize an action.

AI-HIVE supplies the default chat model and a catalog of media models. The client checks supported parameters and requests a quote. Confirmation submits a request with a business identifier. Subsequent checks use the task ID. An uncertain submission should be reconciled before retrying.

Each account has local Markdown memory. Short-term category history retains up to 32 entries from the last seven days. Long-term preferences cover address, background and style. Compression clears the short-term entries while preserving preferences and counts. Cloud personalization is off by default. Selected material can still be sent for online processing.

[06] [Readers](../app/file-reader.js) · [Materials](../app/materials.cjs) · [Models](../app/media-models.cjs) · [Generation](../app/creative.cjs) · [Memory](../app/memory.cjs) · [Credentials](../app/vault.cjs)

## 07 Network failures and duplicate requests

The gateway tracks pending requests, balance checks, the latest error and cooldown per account. It coalesces balance lookups and rejects concurrent submissions. It uses retry hints on 429 and distinguishes eligible read retries from submissions that might have side effects following a gateway error.

[07] [Gateway](../app/hive.cjs) · [Request journal](../app/health.cjs) · [Gateway tests](../tests/hive.test.cjs)

## 08 Evaluation and reproduction

Version 1.2.0 passed 344 local tests, 22 Apple silicon checks and 24 Windows x64 checks. On an Intel Mac the desktop test harness supplied synthetic Mandarin to a real AI-HIVE session. Qing operated a Chrome window. In one run it signaled local cancellation 147 ms after the new utterance began. A separate text field required 12.51 seconds from recognition to approval prompt. These measure different events. See [recordings, protocol and limits](https://dive.infimind.com/en/help/tests/).

The 1.1.0 suite covers 327 automated tests. With synthetic media and a real AI-HIVE account, we interrupted a spoken response with a request for 2947, then checked that the assistant distinguished 5 and 9 on screen from 7386 spoken aloud. See the [test record](../docs/realtime-110.md) for scope and failed attempts.

The following historical baseline uses v0.9.0. The first experiment runs the public Node.js tests. The second runs real session and gateway logic against a synthetic clock and injected HTTP responses. Requests 50 and 75 of every hundred receive 429 and 502 respectively. Each fault is followed by a duplicate attempt and another request after simulated time advances.

| Check | Result | Interpretation |
| --- | --- | --- |
| Client tests | 301 / 301 | Assertions passed |
| Simulated requests | 3,200 | 3,136 normal responses and 64 injected errors |
| Duplicates in cooldown | 64 / 64 | Blocked before dispatch |
| Next request after cooldown | 64 / 64 | Succeeded with the restored fixture |
| Apple silicon release checks | 22 / 22 | Platform-specific suite |
| Windows x64 release checks | 24 / 24 | Platform-specific suite |

These suites cover different behavior. Synthetic calls did not contact a live model, game or store. The results do not estimate production availability, overall task accuracy or comparative speed.

Run from the repository root with Node.js 22 or later. Neither command needs an AI-HIVE key.

```sh
node --test --test-concurrency=3 tests/*.test.cjs
node tests/soak090.cjs
```

[08] [Fault injection](../tests/soak090.cjs) · [Tests](../tests/) · [Artifacts](https://github.com/wubin1836/Qing/releases/tag/v0.9.0)

## 09 Scope of the examples

[Shop report](https://dive.infimind.com/en/#shop) separates Qianniu sales and Qianchuan attribution. Ad returns drop from 10,000 ÷ 2,000 = 5.0 to 10,800 ÷ 2,400 = 4.5. Access and field mapping require review.

[Creator digest](https://dive.infimind.com/en/#tim) turns public posts into a draft with dates and links. Sending requires checking the recipient and approving the message. No email was sent for this example.

[Game control](https://dive.infimind.com/en/#game) is a Windows user report illustrated with official imagery. No recording of the reported session is available. Fast-changing scenes can trigger the image guard. Continuous live control has not been validated by this example.
