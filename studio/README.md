# 句间 · 三句歌词交互原型

首次运行请先在项目根目录执行 `npm run check` 准备示例音频和 HyperFrames。可选的 `verify*.mjs` 浏览器检查需要 `npm install --no-save puppeteer-core@25.19.0`，可用 `HYPERFRAMES_BROWSER_PATH` 指定 Chrome 路径。

启动：`node studio/server.mjs --background`

工作台：<http://localhost:3036>。独立 HyperFrames 预览：<http://localhost:3037/#project/lyrics-studio>。

复用项目内的三句歌词、音频、背景、小赖体及九种动作。点击一句后可以试听模板、划选或输入强调词、调整已支持模板的力度、微调时间、采用修改、锁定、撤销和重做。采用后的配置和历史保存在 `studio/.data/state.json`，不会覆盖根目录的歌词配置或另一条工作流的 `workbench/`。

候选试听不写入已保存配置，刷新会载入保存结果；初始编排沿用现有三句，不称为新生成的 AI 分析。力度仅在模板声明支持时出现，砸落保留原有力度。锁定用于记录保留意愿；本原型不触发自动重编排。

导出抽屉支持编排 JSON 和经过 HyperFrames 检查的 MP4 预览版。视频从已保存版本的独立副本渲染，可以继续编辑，输出记录版本号。

本地服务仅监听 127.0.0.1，限制 Host、Origin 及修改请求头。使用本机缓存的 HyperFrames 0.9.52，不依赖在线 CDN。所有服务日志和生成文件位于 `studio/.data/`。

停止原型服务：读取 `studio/.data/server.pid` 后停止对应 Node 进程。独立播放器可在 `studio/.data/lyrics-studio` 目录中使用 HyperFrames 的 `preview --stop` 停止。

## 合拢动作调节

选择「合拢」时，强调词下方显示专用调节区。拉开距离改变重点词从两侧靠近的距离；收紧程度改变落定后的字距与字形挤压。拖动后自动循环试听，采用后保存。可以在「试听原始效果」与「试听当前调整」之间切换，不丢失当前草稿。

「突出收拢」预设为 2.0× 拉开距离、85% 收紧程度；在第二句自动强调「握紧双手」，分成两侧靠近，握紧并停留约半秒。控制值写入 `motionParams.closeSpread` 与 `closeSqueeze`，范围均为 0–1；未配置这两项的旧编排保持原动作。

## 飞升消失

第三句使用「飞升消失」，强调「天堂」：先读清整句，强调词一起持续上升，飞到高处后淡出；其他字留在原位，句尾淡出。原有「升起」仍可选。

强调词下方的「飞升高度」控制实际向上距离（0–520 合成像素，约 0–6.2 个强调字高），对应 `motionParams.intensity`。拖动后自动循环试听，也可对比原始编排。此模板支持共享编排器的 `accentAt`，用于调整起飞节奏。
