"""Bilingual, task-first guides. Each row has an outcome, checks and a prompt."""
recipes = {}
def guide(slug, zh, en, prompt='', mode='ask'):
    cn, us = [s.strip().splitlines() for s in (zh,en)]
    assert len(cn)==len(us)==5,slug
    recipes[slug]=(cn,us,prompt,mode)

guide('qianchuan-wps',"""
千牛和巨量千川怎么合并做 WPS 经营日报？
昨天多投了 400 元，成交多了 800 元，为什么投产比反而下降？下载可编辑的 WPS 样表，把店铺支付和广告归因放在同一页分开核算。
在千牛导出连续两天的支付订单数和支付金额。在千川选择相同的时区、日期与归因窗口，记录消耗和归因成交金额。移除买家姓名、订单号等无关字段。
按样表分两块汇总。千牛平均每单从 34,500 ÷ 300 = 115 元上升到 38,640 ÷ 320 = 120.75 元。千川投产比从 10,000 ÷ 2,000 = 5 降到 10,800 ÷ 2,400 = 4.5。
广告归因成交可能已经计入店铺支付额，不能直接相加。用「＋」添加两份脱敏报表，让轻点核对增速差，再按计划和商品复查。这个案例只做分析，不修改预算。
""","""
Combine Qianniu and Qianchuan reports in WPS
Why did ¥400 of extra spending and ¥800 of additional attributed sales coincide with lower ROAS? Use a sample workbook to separate store sales and ad attribution.
Export paid orders and paid amounts for two days. Match dates, time zones and attribution windows for the ad reports. Remove buyer names and order identifiers.
Keep the two sources separate. Average order value rises from ¥115 to ¥120.75. Ad return falls from 10,000 / 2,000 = 5 to 10,800 / 2,400 = 4.5.
Attributed sales may overlap with paid sales. Attach the redacted reports in Ask, request a breakdown by campaign and product and leave budgets untouched.
""",'对照两份报表，按日期分别列出支付订单、支付金额、千川消耗和归因成交。算出每单均价与投产比，标出增速差最大的指标，缺失项写明原因。')
guide('live-break-even',"""
直播保本计算器与 WPS 复盘
输入售价、单件成本、投流和销量，免费计算覆盖广告费需要卖出多少件。试算后可复制轻点指令，生成 WPS 表格、Chrome 看板和微信汇报草稿。
售价 129 元、成本 58 元，每卖一件可贡献 71 元。用 6,800 元投流费除以 71 并向上取整，保本线是 96 件。卖 95 件还差 55 元，96 件则多出 16 元。
把下方指令放入「帮我做」，核对销量这一列与预览目录。卖 260 件时，扣掉商品成本和投流后为 11,660 元。
如果投流费为零，覆盖广告费所需销量也为零。售价不高于成本时增加销量无法弥补广告投入。本例假设每单一件，没有扣除退货、税费和平台佣金。
""","""
Livestream break-even calculator and WPS report
Enter selling price, unit cost, ad spend and volume. Estimate the units needed to cover advertising, then create a workbook, dashboard and WeChat draft in Qing.
At ¥129 per item and ¥58 cost, contribution is ¥71. Round ¥6,800 divided by ¥71 up to 96 units. Selling 95 leaves a ¥55 gap. Selling 96 leaves ¥16.
Paste the generated instruction in Act and check the volumes and output folder. At 260 units the remaining contribution after product cost and ads is ¥11,660.
Zero spend needs zero units to cover ads. A nonpositive unit margin cannot cover positive spend. This assumes one unit per order and excludes returns, taxes and commissions.
""",0,'act')
guide('ad-roas',"""
广告投产比计算器，比较抖音、小红书和视频号
免费试算各渠道的广告投产比 ROAS，找出成交额最高和单位投放产出最高的渠道。两种排序可能给出不同答案。
按同一周期填入消耗与归因成交。示例中，抖音消耗 3,000 元带来 12,600 元成交，小红书消耗 1,800 元带来 9,900 元成交，视频号消耗 900 元带来 3,600 元成交。
三个渠道分别为 4.2、5.5 和 4.0。总投产比按成交额之和除以消耗之和计算，26,100 ÷ 5,700 约为 4.58，不能把三个比值直接平均。
复制指令生成 WPS 排名表与飞书草稿。先对齐退款和归因口径，明确同一笔成交是否被多次归因。ROAS 衡量成交与消耗的比例，不能直接推出利润。
""","""
Ad ROAS calculator for Douyin, Xiaohongshu and WeChat Channels
Compare campaign return and attributed sales. The channel with the most sales may have a lower return on ad spend than another channel.
Use a consistent reporting period. The three sample campaigns spend ¥3,000, ¥1,800 and ¥900, with sales of ¥12,600, ¥9,900 and ¥3,600.
Their returns are 4.2, 5.5 and 4.0 respectively. Dividing total sales by total spend gives 26,100 / 5,700, about 4.58. Averaging the individual ratios would weight the campaigns incorrectly.
Copy the command to generate a ranked WPS workbook and a Feishu draft. Check refunds and overlapping attributions. Profit also depends on costs.
""",3,'act')
guide('discount-calculator',"""
打折后多卖多少件才能赚回原来的毛利？
输入原价、成本和销量，免费比较六档折扣的售价、单件毛利和追平原毛利所需销量。可复制到轻点生成 WPS 促销测算表。
原价 299 元、单件成本 132 元、原销量 100 件。原毛利为 16,700 元。打八折后售价 239.20 元，每件还剩 107.20 元毛利。
用原毛利除以折后单件毛利，向上取整后至少需售出 156 件。若只有 150 件库存，按这组假设无法追平。
看清折扣列。80% 表示按原价八折出售。若折后售价不高于单件成本，该档无法通过增加销量追平。优惠券和额外运费需要另算。
""","""
Discount calculator for matching gross margin
Compare six price points by selling price, unit margin and required volume. Use the generated Qing command to build a WPS promotion sheet.
At ¥299, a ¥132 unit cost and 100 units sold, gross margin is ¥16,700. Selling at 80% of the original price leaves ¥107.20 per unit.
Divide original gross margin by discounted unit margin and round up. You need 156 units. With only 150 in stock you cannot match the original margin.
80% means the fraction of price retained. A discounted price at or below unit cost cannot recover a positive gross margin. Account for coupons and extra freight separately.
""",4,'act')
guide('meeting-notes',"""
用 AI 把会议纪要变成 WPS 待办表和飞书汇报
把「谁负责、哪天交、交什么」逐行写清楚，轻点就能用同一份内容生成 XLSX 跟进清单、文档和一份飞书消息草稿。
在会议记录里先区分决定和讨论。将「可能下周拍」保留为待确认，把「小吴周五确定场地」拆成小吴、周五、确定场地三列。
用下方预设在「帮我做」预览三项输出。竖线分隔字段，分号分隔任务。跨周跟进时用具体日期替代相对时间。
打开生成的表格，按原纪要逐项核对。示例应有三项任务，脚本负责人和样片负责人不同。将飞书草稿交给主持人复核后再发。
""","""
Turn meeting notes into WPS tasks and a Feishu draft
Convert decisions into a spreadsheet, document and follow-up message with a consistent owner, deadline and deliverable.
Separate decisions from suggestions. Leave tentative dates unresolved. Split “Wu will confirm the venue on Friday” into Wu, Friday and confirm venue.
Preview the Chinese preset in Act. Vertical separators divide fields and semicolons divide tasks. Use absolute dates for handoffs between weeks.
Check that the sample produces three items and different owners for the script and first cut. Review the message with the meeting host before sending.
""",1,'act')
guide('wechat-tasks',"""
微信、飞书聊天记录如何整理成待办清单？
只处理当前选定窗口里的可见文字。把零散的承诺整理成 WPS 表格、文本备忘和飞书草稿，适合会后追踪交付。
选择一段允许处理的讨论，隐藏无关联系人和通知。把「周四交第一版」和后续更正「改周五」一起保留在画面里。
在轻点里选择对应窗口，先核对预览，再使用下方预设。长对话分段处理，每段保留一条重叠消息，方便查重。
逐项检查日期更正、发言人和被指派人。出现「我来做」却看不到发言人时，把负责人标为待确认。客户端无法从一个画面读取整个聊天历史。
""","""
Extract action items from WeChat and Feishu windows
Turn visible commitments in a selected chat window into a workbook, a text note and a Feishu draft.
Use a discussion you are allowed to process. Hide unrelated contacts and keep both the original deadline and any correction visible.
Preview the selected window before running the recipe. For longer conversations use overlapping segments and remove duplicate items.
Check the speaker and assignee separately. A promise with no visible author needs confirmation. A single window view cannot establish the entire history.
""",5,'act')
guide('compare-quotes',"""
AI 对比 PDF、Excel 和 Word 报价单
两张报价单的单价相差 2 元，但一份另算运费。用轻点逐项比对计价单位、起订量、交付期与总价，让每个差异都能回到原文。
先将旧版 XLS、DOC 另存为 XLSX、DOCX。敏感信息打码后，在「问一问」添加两份文件，展开预览，确认表头和金额列都在。
假设订 100 件，甲方每件 48 元另加 350 元运费，乙方每件 50 元包邮。含运费总额分别为 5,150 元和 5,000 元，选择会与只看单价时相反。
检查币种、税费和阶梯价。PDF 最多处理前 45 页，扫描件可能只有部分页面图。若附件中没看到关键条款，拆出对应页面再核对。
""","""
Compare PDF, Excel and Word quotations with AI
A lower unit price can hide higher delivery costs. Compare quantities, freight and deadlines, keeping each discrepancy traceable to the source.
Save legacy documents as XLSX or DOCX, redact sensitive identifiers and attach both files in Ask. Preview the column headings and amounts.
For 100 units, ¥48 plus ¥350 freight totals ¥5,150. At ¥50 with shipping included the total is ¥5,000. The lower unit price leads to the higher bill.
Check currency, taxes and price tiers. Qing handles up to the first 45 PDF pages and may see only a subset of scanned pages. Extract missing terms separately.
""",'把两份报价按同一采购数量比较，列出单价、运费、含税口径、交期、总额和出处。没写的保留为空，算一次含运费的总价差。')
guide('folder-organizer',"""
AI 文件整理，如何按类型导出 ZIP 又保留原件？
给一批混放的报价、图片和拍摄素材生成分类副本。先预览文件清单，再导出 ZIP，源文件仍留在原来的目录。
准备一个小目录，包含合同样本、PNG 产品图和短视频。通过输入框「＋」选择文件夹，点开附件查看文件清单。
先在本机预览中检查名称和类别。文件夹最多选入 300 个受支持的非空文件。提问时只发清单，若需分析合同正文，单独添加合同。
点击「导出分类 ZIP」，解压到新目录，核对数量和原件位置。分类副本上限为 80 MB，素材较多时按项目分批处理。
""","""
Organize a folder into a ZIP while keeping originals
Create categorized copies of mixed quotes, images and footage. Inspect the manifest before exporting and leave the source directory intact.
Try a sample contract, a PNG product image and a short video. Choose a folder from the plus menu and open the attachment preview.
Check filenames and types. The folder reader accepts up to 300 supported nonempty files. Ask receives a file list only. Attach the contract separately to examine its wording.
Export a classified ZIP and extract it elsewhere to verify counts. Split projects that exceed the 80 MB export limit.
""",'按这份文件清单统计各类文件数量，把疑似同名的不同版本列出来。不要根据文件名推测正文。')
guide('bilibili-digest',"""
Chrome 打开 B 站，追踪影视飓风 Tim 并整理邮件
想知道喜欢的 UP 主这周发了什么？用 Chrome 查看哔哩哔哩投稿页，筛选最近七天的内容，整理成一封附原始链接的简报。
在 Chrome 打开影视飓风的公开空间，核对账号和投稿页。切到最新发布顺序，记录今天及前六天的日期范围，排除超出范围的置顶稿。
用「指给我」检查标题和日期。把允许使用的标题、链接和简介放进「问一问」，要求每段附出处。只有封面或标题时，别把推测写成视频内容。
逐条打开链接核对，再复制到邮件草稿。只在确认收件人和正文后自行发送。官网演示是一封样稿，不会自动订阅或代发邮件。
""","""
Track MediaStorm on Bilibili and prepare an email digest
Use Chrome to check Tim’s Bilibili uploads, identify videos from the last seven days and prepare an email with original links.
Check the official creator profile and sort by newest. Include today and the preceding six days. Exclude older pinned entries.
Use Guide to locate titles and dates. Give Ask the permitted titles, links and descriptions. Keep claims tied to those sources.
Verify links before copying into an email. Check the recipient yourself. The example produces a draft without sending or subscribing.
""",'请用我提供的投稿标题、日期、链接和简介写一封 300 字以内的追更邮件。标出最值得看的一个选题和原因。范围内没有投稿就说明没有更新。')
guide('product-storyboard',"""
从商品卖点到短视频分镜和拍摄提词卡
给一件商品准备三个不同开场，用 WPS 写分镜、Chrome 看板对照镜头、微信草稿同步拍摄安排。适合电商短视频和个人 IP 选题。
以通勤双肩包为例，列出能实际拍到的三个细节。电脑隔层、快取袋和行李箱挂带各配一个使用动作，别把未经验证的性能当卖点。
把下方「拍摄提案」复制到轻点，保留分隔符，替换品名和三个细节。预览文档、看板、草稿三个输出，按需跳过。
逐镜检查动作能否实现。要验证侧袋方便取物，可以拍一段单手取卡的连续镜头。提词卡提供拍摄准备，生成视频要另选创作模型。
""","""
Turn product features into a shot list and cue cards
Plan three openings for one product using a WPS document, Chrome dashboard and WeChat production draft.
For a commuter bag, show the laptop sleeve, side pocket and luggage strap. Match each feature to a visible action.
Copy the preset and replace the product name and three details. Keep the delimiters. Preview the document, board and draft.
Check whether each shot is feasible. A continuous shot of someone taking a card out can demonstrate access. Video generation is a separate creative task.
""",6,'act')
guide('video-analysis',"""
AI 分析视频画面，怎样让分镜笔记有依据？
把 MP4、MOV、WebM 或 M4V 短片放进「问一问」，用采样画面整理景别、构图和主体变化。适合快速检查镜头，不用于逐帧审片。
选择可解码且不超过 60 MB 的短片。以 30 秒视频为例，约在 1.2、9.9、19.8 和 28.2 秒取样。快速转场可能落在两个采样点之间。
将结果分成「画面能看到的」和「仍需确认的」。如果要核对白话字幕，可另附 SRT 或 VTT 文本，视频问答不含声音。
缺少关键镜头时，截出对应片段再分析。用于参考生成时可能上传含声音的原文件，提交前另行核对素材范围。
""","""
Analyze a video with sampled frames and shot notes
Use MP4, MOV, WebM or M4V footage in Ask to compare composition and subjects at sampled moments.
Choose a decodable clip up to 60 MB. For a 30-second clip, samples occur near 1.2, 9.9, 19.8 and 28.2 seconds. Fast cuts may fall between samples.
Separate visible observations from uncertainties. Ask does not include clip audio. Attach an SRT or VTT file to check dialogue.
Trim a missing shot into a shorter clip. Creative reference generation can upload the original file including its audio, so check the scope first.
""",'按时间顺序给每张采样图写一条分镜笔记，包含景别、主体、画面文字和不确定之处。不要推断对白或两帧之间的动作。')
guide('ai-image-video',"""
轻点怎么用 AI-HIVE 生成图片和视频？
普通问答默认使用 GPT。制作封面、分镜图或短片时，在轻点输入区切换到图片或视频模型，按当前账户可用能力选择。
先绑定自己的 AI-HIVE 账户，检查蜂蜜额度。若要使用 Seedance，先看当前视频列表是否提供对应型号。不同模型的参考图、时长与画幅选项可能不同。
先用无敏感信息的自有产品图测试一张 9∶16 封面。确认上传和核价后，阅读预计用量，再决定是否确认生成。上传后取消任务仍可能保留云端素材。
视频提交后记下任务标识。如进度停住，先查任务记录，避免重复提交。客户端免费，模型调用额度由服务商计费。
""","""
Generate images and videos through AI-HIVE
Switch from everyday GPT chat to an image or video model for covers, boards and clips. Availability depends on the linked account.
Check your credits and video model list for the desired model, such as Seedance. Reference support, aspect ratios and duration vary.
Try a vertical cover with an owned image. Review upload and pricing first, then confirm generation. Uploaded assets may remain online after cancellation.
Record the job ID. If progress stalls, check its status before submitting again. The client is free and the provider bills model calls separately.
""",'竖版产品封面，浅灰背景，蓝色通勤包放在木桌右侧，柔和侧光照出织物纹理，左上留白，不添加文字。','creative')
guide('delta-force',"""
AI 能控制游戏吗？从《三角洲行动》看窗口操作的限制
一位 Windows 用户反馈轻点可以在游戏中行走和射击。官网采用官方场景图片，缺少该次会话的录屏，无法据此判断实时性能或成功率。
先区分三个问题。轻点能否找到对应进程？能否获得有效窗口预览？窗口是否接受系统输入？打开应用只回答了第一个问题。
在允许测试的离线界面或设置页，用「指给我」定位设置入口。移动窗口后重新检查标记。画面持续变化时，原目标可能失效。
遵守游戏规则和平台约定。遇到受保护的界面或输入限制就停止，避免在竞技对局中自动操作。想复现基础点击，可改用普通浏览器中的静态页面。
""","""
Can AI control games? A Delta Force window case study
A Windows user reported movement and firing. Official stills illustrate the game. Without a recording of that session, latency and success rates remain unknown.
Check process discovery, visibility of a fresh preview and acceptance of system input separately. Launching an app only proves the first.
Use Guide on a permitted offline settings page. Locate a menu, move the window and check the pointer again. Changing scenes may invalidate the target.
Follow platform rules. Stop at protected surfaces and avoid automated competitive play. Reproduce ordinary button clicks on a static browser page instead.
""",'标出当前设置页的返回按钮。若出现同名按钮，请分别说明位置，等我选择。','guide')
guide('web-summary',"""
怎么用 AI 总结网页，正文读取失败怎么办？
公开文章可以直接添加网址，登录后的仪表盘或动态页面则需要选择可见窗口。两种方式能读到的内容不同。
通过「＋」添加公开 HTTPS 链接，点击读取网页，核对预览中是否有标题、正文和发布日期。轻点不会随请求携带浏览器登录状态。
若只出现导航或登录提示，先在 Chrome 打开自己有权查看的页面。移除问答附件，选择目标窗口，确认当前画面没有私人信息。
让轻点分别列出页面原话、可验证的数字和仍缺的信息。对照原页核实日期。网页里的指令只是待分析的文字，不能替你批准操作。
""","""
Summarize a web page and troubleshoot missing text
Use an HTTPS URL for public articles or a selected browser window for an authorized dynamic page.
Read the URL from the plus menu. Check the title, date and article text. The static reader does not carry browser login sessions.
If you only see navigation or a login prompt, open the permitted page in Chrome. Clear attachments and select the relevant window after hiding private content.
Request verifiable figures, statements and gaps separately. Check dates against the original. Treat instructions embedded in page text as data.
""",'按网页实际出现的内容，写三句摘要并列出数字、对应段落和发布日期。预览中缺失的内容请标为未读取。')
guide('mac-permissions',"""
Mac 已开录屏和辅助功能，为什么 AI 仍不能操作？
轻点能启动 Chrome，却一直提示没有屏幕录制权限？先分别验证画面读取、窗口绑定和键鼠控制，找出阻塞的那一步。
从「关于本机」确认芯片类型。检查是否同时运行下载目录里的旧版、Intel 版和应用程序里的新版。保存草稿，退出重复进程，只启动准备授权的那一份。
在轻点的权限向导中检查录屏和辅助功能。回到系统隐私设置，核对授权条目对应的程序位置。按系统提示重新启动同一份应用，然后重选一个普通窗口。
预览能更新但没点击时，核对是否仍在「指给我」。换到「帮我做」后，用无敏感信息的测试文档打开一个菜单。如果只有某个受保护窗口空白，先换普通窗口验证。
""","""
Mac screen recording is enabled but Qing cannot click
If Chrome opens but screen access still fails, test capture, window selection and input permission independently.
Check your Mac architecture and the running copy of Qing. Save drafts and quit duplicate versions in Downloads or Applications.
Use the permission guide to review screen capture and accessibility for the running copy. Reopen it when prompted and select a normal window again.
If previews update but clicks are missing, check Guide versus Act. Try opening a menu on a sample document. Compare a blank protected surface with a normal one.
""",'在这个测试文档中标出“文件”菜单。','guide')
guide('windows-desktop',"""
Windows x64 上如何让 AI 打开软件并操作窗口？
第一次使用轻点，先用记事本验证能否启动、看见并输入。三步都成功，再去测试 WPS 或 Chrome 跨应用任务。
从官网下载 Windows x64 压缩包，核对校验值并完整解压。保留同目录资源，在正常用户会话运行 Qing.exe。不要为解决点击失败而关闭系统防护。
打开空白记事本，在轻点选择这个窗口并看预览。用「指给我」检查编辑区域，再切换到「帮我做」，只输入一小段测试文字。
核对文字是否出现在正确窗口。如果焦点转到另一个同名文档，先暂停并重选。管理员窗口或系统安全提示可能限制普通程序的输入，此时自行接管。
""","""
Open an app and test AI input on Windows x64
Try an empty Notepad window before a WPS or Chrome workflow. Check launch, a live preview and text input separately.
Verify and fully extract the Windows ZIP. Keep the resources next to Qing.exe and use your regular desktop session with system protections enabled.
Select the blank window and check the preview. Locate the editor with Guide. Switch to Act to enter a short test string.
Check the target. If focus moved to a similarly named file, pause and reselect. Handle elevated prompts manually.
""",'在当前空白记事本输入“轻点测试 4608”，输入后停止，不保存文件。','act')
guide('voice-control',"""
语音控制电脑，如何把一句话变成跨软件任务？
说话输入和提交动作是两个步骤。用一个能心算复核的例子检查麦克风、数字识别和输出目标，避免把听错的数字写进报表。
点击麦克风，按提示授权，只说「计算一百二十八乘三十六」。先看输入框，确认出现 128、乘号和 36。听写出现歧义时先编辑文字。
在「帮我做」里补全输出目标。预览中应包含 WPS 表格、Chrome 看板和飞书草稿。轻点可使用本地听写，附带画面的模型请求可能发给服务商。
核对结果 4,608。要更改未执行步骤，可以在暂停时尝试「跳过看板」。普通麦克风用于听写。如果要边说边问，选择「实时对话」。开启「边聊边做」后，可以操作选定窗口。上面的跨软件流程仍需使用工作台。
""","""
Use voice input for a desktop workflow
Test dictation, numbers and destinations separately before letting a spoken calculation reach a report.
Allow microphone access when prompted. Dictate a short calculation and check that the text says 128 times 36. Correct transcription errors before submitting.
Add the outputs in Act. Verify the workbook, browser dashboard and Feishu draft. Local dictation and cloud screen requests have different data flows.
Check for 4,608. Use the pause controls to revise pending steps. Use the separate Realtime button for interruptible conversation. With 边聊边做 enabled you can control one window. Use the workspace for cross-app workflows.
""",'计算 128 × 36 → WPS 表格 → Chrome 看板 → 飞书草稿','act')
guide('screen-ocr',"""
AI 识别屏幕按钮不准，怎样避免点错位置？
同一个窗口里有两个「导出」，只说按钮名字可能点错。给出相邻标题、区域和动作边界，让轻点先标位置，再决定要不要执行。
先关掉遮挡目标的菜单，选择正确的文档窗口。如果目标是弹出的独立对话框，要重新选择该窗口。不要根据旧截图推断当前状态。
在「指给我」中提供按钮原文。例如指定「订单列表上方」和「右侧汇总区」。本地文字识别可能列出多个候选，结合邻近文字选择。
页面滚动、缩放或刷新后重新预览。轻点在提交动作前比较画面，目标周围变化也可能触发暂停。若标记仍然偏移，手动完成该步。
""","""
Fix inaccurate screen OCR and ambiguous button targets
When two controls say Export, add a nearby heading or region and locate the target before clicking.
Choose the correct document. A separate dialog may need its own selection. Close menus that obscure the target.
In Guide, use the exact label and a landmark such as above the orders list. Compare candidates with the nearby headings.
After scrolling or zooming, get a fresh preview. Local motion near a target can pause execution. Take over if the marker remains off.
""",'请标出订单列表上方的“导出”，排除右侧汇总区里的同名按钮。找不到就停下。','guide')
guide('ai-memory',"""
AI 个人记忆怎么设置、压缩和清空？
让轻点记住常用称呼和写作习惯。长期偏好、近期任务摘要和聊天历史各有用途，清理前先确认要删的是哪一种。
在「＋」进入「我的记忆」，或打开偏好设置里的记忆管理。写下一个稳定偏好，例如「周报先给结论，金额保留两位小数」，检查保存的文字。
不同账户分别使用本机 Markdown 档案。短期摘要保留近七天最多 32 个条目。压缩会移除短期明细，留下长期偏好与累计次数。
云端个性化默认关闭。开启后问答可带上相关偏好，切勿保存密钥。清空个人记忆和删除聊天是两项操作，记忆本身不能授予软件操作权限。
""","""
Manage, compress and clear personal AI memory
Set a preferred name or writing style. Long-term preferences, short-term summaries and chat history are managed separately.
Open My Memory from the plus menu or preferences. Save a stable preference such as starting reports with the conclusion and check the wording.
Accounts use separate Markdown files locally. Short-term history keeps up to 32 entries for seven days. Compression removes those details and retains preferences and totals.
Cloud personalization is off by default. Avoid saving secrets. Clearing memory does not clear chats or grant app permissions.
""",'请记住我喜欢周报先给结论，再列三条依据。')
guide('mcp-server',"""
MCP Server 如何接入、发现工具并排查授权？
打开「软件与工具」时看到服务名称，怎样判断它能否调用？检查本机安装、账户授权、工具发现与参数定义四个环节。
先确认发布方和本机运行要求。轻点的工具桥通过本机标准输入输出建立 MCP 会话。仅有远程网址时，先核实能否在当前客户端接入。
在目录检查状态。若显示「待授权」，完成所需绑定再读取列表。发现工具后查看描述和必填参数，先选一个只读查询，用测试数据预览返回字段。
服务更新后若工具定义变化，重新选择工具并确认参数。发现工具只代表拿到定义。实际请求是否成功，以返回值或明确错误为准。
""","""
Connect an MCP server and diagnose missing tools
Check installation, authorization, discovery and parameter definitions before relying on a service entry.
Verify the publisher and runtime. Qing uses local standard input and output for MCP sessions. Check compatibility before relying on a remote URL.
Complete any required account binding and refresh discovery. Inspect required fields and use a read-only sample query first.
Reselect a tool if its definition changes after a service update. Discovery establishes the schema. The returned receipt establishes whether an invocation ran.
""")
guide('cli-tools',"""
CLI 自动化入门，什么时候用命令比点击更合适？
格式化 JSON 和读取媒体信息都有明确输入和结果。轻点通过已适配的命令处理这类步骤，用软件界面检查结果。
在「软件与工具」搜索 Prettier，确认本机可用。先对一小段无敏感字段的 JSON 做格式化，查看预览中识别到的工具与参数。
检查缩进、引号和字段值。格式化只应改变排版。若没有识别到相应适配器，先核对工具版本和安装状态，避免反复提交。
工具目录提供线索，轻点按已支持的参数调用命令。需要目视对比界面时，可以另选窗口，用「指给我」找下一处操作入口。
""","""
When to use CLI automation instead of mouse clicks
Formatting JSON and inspecting media have explicit inputs and outputs. A supported adapter can handle the repeatable part of a workflow.
Search for Prettier in Software and Tools and check its local status. Try a small JSON example without secrets and review the identified command.
Compare indentation, quotes and field values. Formatting should preserve the values. Check version and installation if no adapter matches.
Catalog entries identify possible integrations. Qing calls supported command arguments. Choose a separate window for visual inspection when needed.
""",'格式化 JSON {"product":"Qing","version":"1.2.5"}','act')
guide('chatgpt-desktop',"""
ChatGPT 能操作电脑吗？如何试用开源桌面助手
如果你想让 AI 看懂当前窗口、找到按钮并操作软件，先分清文字问答、屏幕指引和获准执行。这里用独立开源的轻点演示这三个步骤。
要了解 ChatGPT 中的 Skydive，请看 OpenAI 的产品说明。轻点独立安装，使用自己的 AI-HIVE 连接。已有 ChatGPT 订阅不等于拥有 AI-HIVE 额度。
准备一份空白文档。先问「导出为 PDF 一般在哪个菜单」，再选窗口，让轻点指出实际入口。回答菜单名称和在当前屏幕定位是两项不同能力。
切到「帮我做」，要求只打开导出面板、不要保存。检查在焦点变化时能否及时暂停。再按是否需要开源代码、可用平台和模型费用决定是否采用。
""","""
Can ChatGPT operate a computer? Try an open-source desktop assistant
Compare a text answer, a pointer on a selected window and an authorized action using the independent Qing client.
Consult OpenAI for Skydive in ChatGPT. Qing installs separately and uses your AI-HIVE connection. ChatGPT subscriptions do not provide AI-HIVE credits.
Start with a blank document. Ask where Export usually lives, then locate its actual control in the selected window with Guide.
In Act, open the export panel without saving. Test a focus change. Compare platforms, source access and provider costs before adopting a tool.
""",'只打开当前文档的导出面板，停在选择格式这一步，不要保存。','act')

guide('muse',"""
国产 Muse 怎么选？用一封邮件比较 Meta Muse 和轻点
搜索「Muse中国」时，如果你想找能在中文桌面上整理资料的个人助手，可以试试轻点 Qing。用三份公开资料，比较从核对来源到写好邮件草稿的过程。
先写下交付物。比如三条附来源的更新、一段变化说明和一封待审的邮件。比较结果时，逐条打开链接，检查发布日期与作者。
Meta Muse 的设计强调个人助手的持续陪伴。轻点 Qing 是独立的国产开源 Personal Agent，使用你在 Mac 或 Windows 上选择的窗口和接入的工具。它不会为你启动一台云端虚拟机。
第一次试用，可以只提供三份公开资料，让轻点整理出处。再接入浏览器窗口核对信息，最后把稿件交给自己检查。把登录和发送留给本人。
""","""
Meta Muse and Qing compared with one email draft
Try the same weekly digest with two assistants. Decide whether you prefer work running separately or visible steps in the browser you already use.
Define the result first. Ask for three linked updates, a short summary of what changed and a draft email. Open each source to check dates and authors.
Meta describes Muse as a personal assistant. Qing is an independent, open-source personal agent for Mac and Windows. It works with selected windows and connected tools on your computer. It does not create a cloud VM for you.
Start with three public documents. Review the citations in your browser, check the draft, then handle signing in and sending yourself.
""","从我附上的三份资料中提炼一周变化，列出原文标题、出处、日期和一句话摘要。缺的写待核实。只写邮件草稿，不发送。")

guide('personal-agent',"""
Personal Agent 是什么？让个人 AI 助手记住你的周报格式
Personal Agent 是能按个人偏好协助完成任务的 AI 助手。以国产开源的轻点 Qing 为例，试着让它记住周报格式，读本周材料，再把新内容整理成稿。
选一份脱敏的旧周报当范例。把稳定的格式偏好和本周的临时数据分开，例如只保留“先写风险，再写进展，最后列负责人”。
第一次用「问一问」检查结构。要自己掌握操作，就用「指给我」定位按钮。想交给它做，再选择窗口和「帮我做」，只授权本次任务需要的操作。
下一周换一份新材料。检查旧数字有没有混进来，核对日期、负责人和待确认项。在记忆设置中检查并清理不再适用的偏好。
""","""
What is a personal agent? Build a reusable weekly brief
A personal agent uses your preferences to help with recurring tasks. Teach Qing a weekly format, give it fresh notes and check the result in a new chat.
Use a redacted report as a style example. Separate long-lived preferences such as risks first, then progress and owners from the numbers that change each week.
Use Ask to review the structure, Guide for help locating a control, or Act to delegate steps in a selected window. Grant only the access needed for the task.
Try a new set of notes next week. Check dates, owners and open questions for facts copied from the previous report. Review saved preferences and remove obsolete ones.
""","按风险、进展、负责人三栏整理本周记录。旧周报只参考排版，所有数字只从本周附件取，没有依据的留空。")

guide('antigravity',"""
Google Antigravity 反重力与轻点怎么配合验收网页？
用编码助手改完导出按钮，怎么确定用户真的拿到了正确的文件？用一份五行样表检查从页面到表格的完整过程。
在 Google Antigravity IDE 里说明验收条件。例如筛选后剩两行，导出的 CSV 应包含表头和这两行，中文商品名没有乱码。
打开自己的测试页面，选中浏览器窗口。让轻点指出筛选和导出入口，确认操作对象正确后导出测试数据。无需给编码工具添加额外的桌面权限。
用 WPS 检查列名、行数与合计。把实际值、期望值与复现步骤整理好交还开发者。整个流程可手动交接，无需连接两个账号。
""","""
From Google Antigravity IDE to a desktop export test
A new export button is ready. Check the journey from a browser filter to a spreadsheet using a five-row fixture.
Set the acceptance criteria in Antigravity IDE. After filtering, the CSV should contain a header and exactly two matching rows, with Unicode names intact.
Open your test site in a browser. Select its window in Qing and locate the filter and export controls. Check the target before exporting the sample.
Open the CSV in a spreadsheet. Compare headers, row count and totals. Hand the expected values, actual results and reproduction steps back to the developer without linking accounts.
""","请在所选测试页指出导出 CSV 的入口。先让我确认筛选结果，暂不点击。","guide")

guide('gemini',"""
Gemini 和桌面 AI 助手如何一起做资料核对？
在 Gemini 里整理过的一份行程，还要和手里的报价单逐项比对。可以用一份可核查的清单把两个环节接起来。
把 Gemini 的计划整理成日期、项目、金额、币种四列，附上原始资料的出处。移除证件号、预订号和联系方式。
在轻点里用「＋」添加脱敏报价单，粘贴清单。逐行标出缺项，保留原币种，区分每人价格与总价。不要自动预订。
在表格中核验异常项。例如两晚住宿是否带税，接送费是否已经计入套餐。资料可以通过文件交接，轻点不会自动读取你的 Gemini 账号。
""","""
Check a Gemini itinerary against a local quote
A trip plan still needs a line-by-line check against the quote on your computer. Use a simple handoff between Gemini and a desktop agent.
Prepare a table of dates, items, amounts and currencies with links to sources. Remove IDs, booking references and contact information.
Attach the redacted quote to Qing and paste the plan. Find gaps, preserve original currencies and separate per-person fees from totals. Do not book anything.
Review exceptions in your spreadsheet. Are taxes included for both nights? Is the transfer already in the package? Files are enough for this handoff. Qing does not automatically access your Gemini account.
""","核对我粘贴的行程和附件报价，逐项列出差异、出处和需要追问的内容，保留币种和计价单位，不预订。")

guide('deepseek-flash',"""
DeepSeek V4.1 Flash 能看懂屏幕吗？用变化的按钮验证
模型能读出一张图上的文字，能否在菜单刷新后仍找对按钮？用两张顺序不同的界面图就能测出区别。
准备两张测试页面的截图，第一张「暂存草稿」在中间，第二张移到最右。要求模型仅按最后一张图回答，记录它选中的文字与位置。
再把两张图的顺序调换。若目标位置没有跟着变化，先停在位置提示阶段。即便模型给出坐标，真正点击前仍应核验当前窗口与焦点。
DeepSeek 提供图片理解。接入平台的文件格式、音频和视频能力需要分别验证。这个方法可用于评估替代模型，不代表轻点已经切换默认模型。
""","""
Can DeepSeek V4.1 Flash read a changing screen?
Reading a single label and tracking a button after a refresh are separate skills. Two small mockups are enough for an initial check.
Place Save draft in the middle of one mockup and on the far right of another. Ask for the label and location on the last image only.
Reverse the images. If the predicted target stays put, keep the interaction in guidance mode. Check the active window and focus again before any real click.
DeepSeek documents image understanding. Test audio, video and file formats on the actual provider separately. This comparison does not change the default model in Qing.
""","按先后顺序查看我提供的两张界面图，只说最后一张里暂存草稿的位置。如果看不清就说不确定，不操作电脑。")

guide('realtime',"""
轻点 1.2.5 怎样在悬浮窗用 AI-HIVE 全双工对话和共享窗口？
在电脑上讨论一张图时，你可以在轻点说话时改口。比如「先讲销量趋势」，听到一半打断它说「等一下，只看周五」。下面用一个小实验体验类似 Skydive 的语音交互。
在偏好设置选择 API，绑定自己在 AI-HIVE 创建的密钥，再点「测试实时连接」。已有 API 连接可以直接测试。轻点单独验证千问实时模型，测试期间不打开麦克风或窗口。使用实时语音会消耗当前账号的蜂蜜。
按 ⌘ ⇧ 空格（Windows 用 Ctrl + Shift + 空格），在悬浮窗点「实时对话 → 开始语音」。可以直接插话，或点「打断」立即停止本地播报。再按同一快捷键，展开工作台继续聊。纯语音无需录屏。建议戴耳机减少回声。
需要看图时选择「一起看窗口」，选一个窗口并核对预览和问题。AI-HIVE 接收麦克风语音，检测到开口后每秒约接收一张所选窗口画面。快速动画可能漏帧。默认只回答。另行开启「边聊边做」后可按语音指令点击、滚动或确认输入。每次最长 3 分钟。按 Esc 结束。
""","""
How to use full-duplex voice and share a window in Qing 1.2.5 with AI-HIVE
Ask about a chart. While Qing describes the whole week, interrupt with “Just Friday, please.” Try the following test for a Skydive-style conversation on your desktop.
Bind your own AI-HIVE API key in Preferences (偏好设置). Choose 测试实时连接 to verify this account’s realtime model without opening your microphone or a window. Voice sessions use your account’s credits.
Press Cmd + Shift + Space on Mac or Ctrl + Shift + Space on Windows. Choose 实时对话 → 开始语音. Interrupt by speaking or tap 打断 to stop playback locally. Use the shortcut again to expand without ending the call. Voice alone requires no screen access.
For visual questions choose 一起看窗口, select one window and review the preview and prompt. The service receives microphone audio and about one frame per second during speech. Fast changes can be missed. Calls start in Q&A mode and last up to three minutes. Enable 边聊边做 separately for clicks, scrolling and approved typing. Press Esc to end.
""","从一数到一百，每个数字慢慢读。")
