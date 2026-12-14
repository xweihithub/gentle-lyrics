# 2026-12-14 《倔强（治愈版）》花开、黑胶、弦光

从[工作台第 12 句](http://127.0.0.1:3030/?pane=style&line=line12&style=bloom)可以切换十种整曲画面。[同帧对照](exports/bloom-vinyl-strings.jpg)取自第 43.9 秒。保留原有七套、当前歌曲的自动匹配和根目录夜航示例。用 SHA-256 核对过全曲编排与示例配置，两个文件均未改动。

旧工程「失重花园」的花随音乐生长，这次保留这个想法，把镜头留给歌词。看[花开的八帧](.hyperframes/verification/stage-collection/bloom-move/contact-sheet.jpg)能看到花瓣在第一次副歌舒展。黑胶把歌曲进度交给唱针，弦光把低音和起音分别画成起伏和沿弦传播的亮点。三套都使用同一份混音分析，不做分轨或音符识别。

- 第 32.432 秒和 50.6 秒，花枝为「疯狂」的旋转和「天堂」上方的云让出位置。第 43.9 秒，唱机下移，给放大的「倔强」留出暗色底。最难读的仍是第 32.432 秒，「疯」转过时和「最」短暂相碰。第 9 句已锁定，保留原动作。如要改这句，可以单独缩小旋转半径。
- Chrome 桌面及 390 像素宽的手机布局都能切换十种风格。在播放页暂停于 43.9 秒切换，时间保持不变。另用独立浏览器环境导出三种配置和一个自建副本，逐项核对 55 句歌词、10 句锁定和音频配置，重新打开页面能恢复选择。每种风格抽测约两秒，画布重绘 58–60 次，播放器与音频时钟读数最大相差约 50 毫秒。未逐句听审全曲，未渲染 MP4。
- `npm test` 通过 223 项。[根目录检查](.hyperframes/artifacts/checks/cc0e4cb4-0ecb-41e5-bd6c-544fd80bd522.json)、[花开](.hyperframes/verification/stage-collection/bloom/.hyperframes/artifacts/checks/1ac1f072-09e5-4e2f-bdd5-5250293601cf.json)、[黑胶](.hyperframes/verification/stage-collection/vinyl/.hyperframes/artifacts/checks/be8300fb-5558-4fad-a5e3-eb9044f41ebb.json)和[弦光](.hyperframes/verification/stage-collection/strings/.hyperframes/artifacts/checks/d471c481-0238-4761-b53a-a2cb1987cf80.json)均通过，各有 44 项文字对比度通过。全曲检查保留 4 条关于生成文件长度和轨道密度的提示，方便工作台继续按一条时间线编辑全曲。
- 审阅了[花开](.hyperframes/verification/stage-collection/bloom-review.jpg)、[黑胶](.hyperframes/verification/stage-collection/vinyl-review.jpg)、[弦光](.hyperframes/verification/stage-collection/strings-review.jpg)各 16 张定点抽帧和手机预览。对三处静止警告，从 69.85、115.8、159.9 秒起各对比相隔 0.45 秒的两帧。九组画面下半部均有变化，RGB 平均绝对差为 9.71–21.88（每通道满值 255）。

---

# 2026-12-13 水母展缸

[整首播放页](http://127.0.0.1:3030/?watch=41.1&style=reef) 从第一次副歌开始。[新版小样](exports/reef-aquarium.mp4) 和 [左旧右新对照](exports/reef-before-after.mp4) 截取 41.1 至 51.1 秒。已同步更新下方三种风格的并排视频。

造型参考了[墨田水族馆的赤水母](https://www.sumida-aquarium.com/about/animals/akakurage/)。水母由程序绘制。两侧的灯分别照亮伞体和卷曲的口腕，远处的水母稍早或稍晚换色。预览每秒绘制 30 帧水母，歌词沿用原时间线。没有改动 55 句编排文件。

- 在 Chrome 中回放、拖动和重复定位，检查了[手机布局](.hyperframes/artifacts/aquarium/mobile.png)。2.7 秒内记录到 81 次水母绘制和 163 次浏览器动画回调。另一次 2.9 秒抽测里，时间线与音频读数最大相差约 21 毫秒。
- `npm test` 通过 199 项。根目录检查和[全曲水母检查](.hyperframes/demos/look-reef/.hyperframes/artifacts/checks/af317502-20e9-4b51-98cf-d22c6096afe1.json) 均通过。全曲有 4 条生成文件长度与轨道密度警告，文字对比度通过 44 项。看过[全曲抽帧](.hyperframes/artifacts/aquarium/frames/contact-sheet-1.jpg)、[尾段](.hyperframes/artifacts/aquarium/frames/contact-sheet-2.jpg) 以及 [32.432 秒的文字重叠提示](.hyperframes/artifacts/aquarium/overlap.png)，该处为原有的“疯狂”动效。
- 新版竖屏视频为 1080×1920，30 fps，共 300 帧。逐对比较画面下半部的 299 对相邻帧，均有变化。新版、旧版和对照视频的 AAC 音轨哈希一致。整首已接入播放器，本次仅导出副歌小样。

---

# 2026-12-13 《倔强（治愈版）》四种画面风格

本次读取用户新调整的 55 句编排，含 10 句锁定。第 52 句以当前的手动设置为准。开始和收尾时逐字节对比了 `.hyperframes/arrangement/current.json`，文件未变，撤销记录仍可用。参考视频只用于观察空间透视、黑银红配色和造型变化。三套新场景由程序绘制。

- [10 秒并排预览](exports/three-styles.mp4) 取自 41.1 至 51.1 秒，从左到右为 [银翼](exports/alloy.mp4)、[绯缎](exports/satin.mp4)、[水母](exports/reef.mp4)。三段竖屏小样各 300 帧，1080×1920，30 fps。四个文件的 AAC 音轨哈希相同。
- 在 Chrome 打开编辑页和整首播放页，43.8 秒原位切换四个风格，检查了 [同帧对照](.hyperframes/artifacts/styles/quartet.jpg) 和 [390 像素手机布局](.hyperframes/artifacts/styles/phone.jpg)。浏览器下载的绯缎版配置与原编排相比只有 `background.design` 不同。
- `npm test` 197 项通过。根目录 `npm run check` 通过。三套新风格的全曲检查均为 0 错误，各有 44 项对比度通过。详见 [银翼报告](.hyperframes/demos/look-alloy/.hyperframes/artifacts/checks/f4d11e04-3f1a-483e-946f-29b6e3fb39a5.json)、[绯缎报告](.hyperframes/demos/look-satin/.hyperframes/artifacts/checks/35150cc7-e8d5-46ed-aedf-4408a0069f67.json)、[水母报告](.hyperframes/demos/look-reef/.hyperframes/artifacts/checks/7a6bf8d5-b6a0-462e-82a4-f96b7a6a5b27.json)。
- 已审阅生成文件长度、轨道密度及动作期间的瞬时重叠提示。银翼和绯缎在三段被标记为静止的位置，分别从 69.8、115.7 和 159.9 秒开始间隔 0.45 秒比较画布，所有采样均有变化。银翼首次读回像素时，重复定位出现轻微像素差异，预热后相同时间的重复采样一致。
- 在 Chrome 对每种风格抽测约 2.1 秒，记录到 125–127 次浏览器帧回调。此结果仅代表本机的短时采样。未对四分钟全曲逐帧听审。

---

# 2026-12-13 《倔强（治愈版）》星湾 · 灯港

全曲 243.947 秒、55 句。重建前后逐字节比对了 `.hyperframes/arrangement/current.json`，原有时间、重点词、锁定句和背景种子均保留。第 52 句缺少逐字时间，沿用整句显示。

- [整首预览](http://localhost:3030/?watch=0) 支持从指定秒数开始播放。整句入场和逐字上色分别控制，三次副歌将「倔强」单独放大。第 27 句沿用旧编排的「火苗」选项，在「凤凰」上播放振翅动画。
- 灯塔、水纹和纸船跟随播放时间。两段长间奏分别出现极光与海鸟、上升的天灯。[全曲抽帧](.hyperframes/artifacts/horizon/s2.jpg) 和 [凤凰连续帧](.hyperframes/artifacts/horizon/wings.jpg) 已查看。
- `npm test` 通过 194 项。[根目录检查](.hyperframes/artifacts/checks/e05ad1ee-a9f0-4130-86e3-b19ea84ed45d.json) 与 [全曲检查](.hyperframes/demos/arranged-song/.hyperframes/artifacts/checks/2bbe431e-f1b0-4ef9-8918-ebccddb925ec.json) 均为 0 错误，对比度各通过 44 项。全曲有 3 条文件长度及轨道密度提示，另有 3 处被工具判为画面静止。
- 在浏览器播放 69.54、115.32、158.89、209.20 秒起的四段，每段约 2.9 秒。每段 18 次水面像素采样均有变化，覆盖上述 3 处静止提示。抽样期间音频与画面时钟最大差约 5 毫秒。重复定位到 210.95 秒，画布与歌词遮罩一致。此项检查只测播放器时钟，未逐字听审全曲。
- 已在逐句编辑页点击第 27 句检查实际动效，并模拟音频加载失败验证原位重试。9 个动作和 11 个词效小样已重建。为了保留当前会话的撤销记录，未重启工作台，独立「凤凰」卡片随下次启动加载。

---

# 2026-11-16：本地 Qwen 自动编排与模板目录

本轮已完成音频导入、歌词取得与对齐、全曲基调分析、逐句动作选择、可编辑预览和锁定后重编排。使用本机 `mlx-community/Qwen3.8-27B-4bit`，音频分析与转写均在本机完成；Qwen 接收的是歌词与本地音频特征，不是直接聆听歌曲。

## 验收作品

- 用户提供的《倔强（治愈版）》完整 MP3，243.947 秒，55 个显示句。
- 复用已确认同版本的 QQ 音乐逐句 LRC，Whisper 仅辅助词级对齐；原始来源保存在 `assets/songs/juqiang-healing.source.json`。
- 40 句词级匹配覆盖不足 80%，不驱动自动重点时刻。所有自动时间均显示核对提示，未声称精确逐字卡点。两个长 LRC 区间按显示策略收束，保留 cueEnd 和间奏边界待核对说明。
- 主歌/副歌由重复歌词与停顿推断，属于可检查的数据，不视为人工确认的歌曲结构。
- 全曲作品在 `.hyperframes/demos/arranged-song/`；原 11 秒作品配置和视觉基线保留。

## 验证结果

- `npm test`：101/101 通过，含旧用例，以及模板发现、词级时间、LRC 重复副歌、长间奏、非法模型结果、动作密度、锁定保留、含间奏保存、力度与重点时刻回归。
- 本地接口验收 5/5：非法动作拒绝、过期版本拒绝、跨站写入拒绝、失败不写当前编排、导出完整配置。证据：`.hyperframes/verification/arranger-api-smoke.json`。
- 主作品 `npm run check`：0 错误、0 警告、3 条原砸落运动交叠 info；44/44 对比度检查通过。报告：`.hyperframes/artifacts/checks/c50a1e29-ef7e-4812-baf8-49614991a00c.json`。
- 全曲检查：0 错误；运行时、布局、运动、音频均通过，50/50 对比度检查通过。4 条警告已审阅：生成 HTML 较长、同轨道含 55 句，以及 70.86–86.34 / 161.68–170.64 秒的间奏留白。保留间奏，不为消除提示增加无关动画。报告：`.hyperframes/demos/arranged-song/.hyperframes/artifacts/checks/a596a250-10e6-4f18-b202-7ce057834c14.json`。
- 全部八模板检查：0 错误、5 条既有警告（3 条生成文件/轨道组织建议、2 条砸落瞬间交叠），56/56 对比度检查通过。报告：`.hyperframes/demos/motion-library/.hyperframes/artifacts/checks/151896f5-41bd-49a3-85bb-2bbde66d4cbc.json`。
- 原三句作品 11/11 个相同时刻逐像素一致；这是关键帧抽样，不是全片逐帧验收。对比：`.hyperframes/verification/arranger-frame-comparison.json`，所有联系表已查看。
- 全曲 15 个时刻截图已查看，覆盖片头、主歌、副歌、两段间奏及结尾，无跨句残留。图像：`.hyperframes/verification/arranged-song-frames/`。
- 浏览器实际验证本地音频选择、文件名识别、逐句跳转、片头及副歌播放、锁定、保存与刷新持久化；锁定测试设置已还原。播放器控制台无错误/警告。桌面 1280 像素与窄屏 390 像素布局已查看，窄屏无横向溢出。截图位于 `.hyperframes/verification/arranger-workbench*.jpg`。

## 交付

工作台：http://localhost:3030/ 。全曲 Studio：http://localhost:3031/#project/arranged-song 。后台预览状态与 HTTP 返回正常，保持运行供查看。未导出 MP4，未做全曲逐字同步听审。

八种动作已拆为 `motions/<id>/manifest.json`、`animation.js`、`example.json`，可选 `structure.js`。注册器、配置补全、模型候选、工作台选项与模板演示从目录生成；新增模板无需修改中央动作列表，运行中的工作台需重启。用法和限制见 `docs/arranger.md` 与 `docs/adding-motion.md`。

---

# 2026-11-16：八种歌词动效模板

## 新增与保留

- 新增平静浮现、飘散、坠落、心跳、远去。飘散使用 SVG 字形裁片，按固定序列运动；所有新模板可随句长缩放、重复使用并任意拖动时间线。
- 砸落、合拢、升起的动画逻辑保持不变。原歌曲配置、音频、字体和背景保留。
- `motions.catalog.json` 保存模板说明、示例、情绪标签和参考时长，为后续自动选择动作提供候选目录。标签目前只作说明，没有实现歌曲分析或自动编排。
- `npm run templates:dev` 生成独立、静音、40 秒的模板演示，每种动作 5 秒。新增字体子集只用于演示文字。心跳是固定双拍，尚未跟随音频节拍。

## 验证结果

- `npm test`：80/80 通过，包含原有 68 项，以及新模板注册、阅读停留、重复/乱序 seek、不同时间窗、字形碎片和结束清理等覆盖。
- 主项目 `npm run check`：0 错误、0 警告，44/44 对比度检查通过；另有原砸落运动的 3 条短暂交叠 info。报告：`.hyperframes/artifacts/checks/0d46d26b-4fd4-4aa6-900a-b293fc51704a.json`。
- `npm run templates:check`：通过，0 错误；运行时、运动、阅读节奏、音频均 0 警告，56/56 对比度检查通过。报告：`.hyperframes/demos/motion-library/.hyperframes/artifacts/checks/42a3fec7-4cbd-49ef-9a01-43a855b00efe.json`。
- 模板演示的 5 条警告已审阅：3 条是生成文件偏长、歌词和说明轨道各含 8 个片段的编辑组织建议；2 条是原砸落在 6.667/6.704 秒经过上排文字时的瞬时交叠。继续保留既有砸落效果，没有隐藏这些警告。
- 主歌曲 11 个相同时刻的截图与本轮修改前逐像素一致，结果见 `.hyperframes/verification/templates-regression.json`；属于关键帧抽样，不是全片逐帧对比。
- 模板库在 0.35、2、7.2、12.4、17.5、22.6、23.65、27.8、29、31.71、33.01、37.6、39.5 秒截图；已经查看全部联系表，确认新动作可读、无残留，截图位于 `.hyperframes/verification/template-frames/`。
- 持久模板预览运行于 `http://localhost:3028/#project/motion-library`，状态检查通过，HTTP 200。原歌曲预览仍位于 3027。
- 已在 Studio 从 0 播放至 40 秒结束，并返回 2 秒停留供查看；预览保持运行。未导出 MP4。

---

# 2026-11-16：任意句数、可替换音频与编排数据结构

## 本轮改动

- 歌词由配置列表生成静态片段，支持任意正数句数和稳定 id；删除、插入、重排后清理旧片段，所有歌词共用时间线展示轨道。
- 歌曲标题、歌手及音频路径、源偏移、时间线起点、取用时长、音量进入配置。ffprobe 校验实际音轨和素材长度，失败前不写入 HTML。
- `schemaVersion: 1` 与 `lyrics.schema.json`；预留全曲分析、段落、逐词时间和逐句编排意图，保存及校验但不驱动新效果。
- 背景曝光按整片进度运行，解除对第二、第三句的依赖。默认 11 秒示例曝光时刻不变。
- 砸落、合拢、升起三个模板代码与改前逐字一致；字体、原音频、背景图保留。

## 已完成验证

- `npm test`：68/68 通过。覆盖 1、2、4、80 句、动作重复、增删重排、稳定 id、音频替换与偏移、错误配置不写入、编排数据保留。
- 主项目 `npm run check`：HyperFrames 0.9.52，lint/runtime/layout/motion/contrast/craft/audio 均 0 错误、0 警告。另有 3 条 info：砸落运动经过上排字时的短暂交叠，未改变原动作。
- 主检查报告：`.hyperframes/artifacts/checks/5394875b-7fe3-4873-a378-7432cbd9d18d.json`。
- 同一浏览器、同一 GPU 截取改前与改后 0.5、1.53、1.75、2.85、3.5、4.7、5.9、7.2、8.1、9.3、10.5 秒，11/11 张 RGB 像素完全一致。此为关键帧抽样，不声称 330 帧逐帧验收。
- 对比结果：`.hyperframes/verification/frame-comparison.json`；画面位于同目录 `structure-before/` 与 `structure-after/`。已查看所有抽样画面的联系表和 1.75 秒原尺寸帧。
- 三种动作模板 SHA-256：`720cefd9a0c3bcf5a5d15b45597d1ae4116e49573a0d43db7276cb3bf66f19d2`。
- 隔离四句样例使用原音频转成的另一份 WAV，`sourceStart=0.25`、`start=0.5`、`duration=10.5`、`volume=0.8`。真实浏览器检查通过，音频和运行时无错误；四个显示时刻已截图查看，包括新增的第四句。
- 四句样例有 3 条警告：同一轨道片段较多（编辑组织建议），以及末句两个强调字不足建议的 2 秒阅读停留。它是压缩时长的结构验证样例，不用来替换主项目或评价自动编排质量。报告与截图保存在 `.hyperframes/verification/four-line-check.json`、`four-line-frames/`。
- 浏览器 GPU：Apple M5 Pro / ANGLE Metal，硬件截图。
- 持久预览状态已确认，URL 返回 HTTP 200。已在预览中从 0 播放至 11 秒结束，然后停在 3.5 秒便于查看；保持预览运行。没有进行精确音画同步听审，也未导出新的 MP4。

## 预览与限制

预览：http://localhost:3027/#project/gentle-lyrics

Studio 的全目录 Lint 按钮还会扫描未引用的旧文件，显示 4 个错误及 1 个警告：`compositions/components/echo-smear.html`、`soft-blur-in.html` 缺独立合成 id，`font-choices.html` 缺合成 id 及系统字体声明，另有组件文件偏长提示。当前主合成不引用这些文件；本轮没有修改这些旧样例。主入口的完整检查结果如上，二者扫描范围不同。

单个显示句仍限制为 1–10 个字；长歌词先拆成多个显示句。字体仍是片段子集，缺字会提示。自动识别歌词、对齐演唱时间和根据意境选动作属于下一阶段；预留字段本轮不会悄悄改变现有动画。

---

# 三句歌词动效小样 · 第六版

用户反馈动效不明显。本轮保留C小赖体和固定底部单行区域，加强字形舒展、逐字起伏、左右收拢挤压与双层上行余影。区域高度由160px改为220px，定格文字基线不变。每句有明确动作段与阅读停留，未加入无限循环。背景与音频沿用第五版。

## 验证

HyperFrames check：lint、runtime、layout、contrast、craft、audio全部0错误0警告。浏览器GPU为Apple M5 Pro / ANGLE Metal。查看9个指定动作时刻的底部裁切对照图，以及1.875秒完整画面，确认动作幅度、文字可读性与画面位置。额外生成89个0–11秒采样帧，制作约8fps底部放大GIF，供用户直接看动作。未声称已做连续30fps播放流畅度或精确音画同步听审。

指定时刻快照：.hyperframes/artifacts/snapshots/084996e4-a837-4c16-8a40-d5ebc8c81f7f
检查报告：.hyperframes/artifacts/checks/1725d919-a7a8-462e-8e12-cb381ee0de86.json

检查工具本次使用HyperFrames 0.9.55；项目脚本仍固定0.9.52，未改版本设置。第五版备份为导出目录v5-source.zip。

## 交付

底部动作放大：导出目录stronger-bottom-motion.gif。
完整可编辑动态预览：http://127.0.0.1:3027/#project/gentle-lyrics
