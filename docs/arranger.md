# 自动编排工作台

## 启动

```sh
uv venv .venv
uv pip install --python .venv/bin/python -r requirements-audio.txt
uv venv .venv-alignment --python 3.12
uv pip install --python .venv-alignment/bin/python -r requirements-alignment.txt
HF_HOME=.hyperframes/models/huggingface .venv-alignment/bin/hf download Qwen/Qwen3-ForcedAligner-0.6B --include '*.json' '*.safetensors' '*.txt' '*.model' '*.tiktoken'
npm run arrange:dev
```

浏览器打开 `http://localhost:3030`。选择音频，可选填写歌词/LRC、歌曲名和歌手，点击「分析并自动编排」。文件名形如「歌手-歌名」时会自动填写两项。

命令行也可运行：

```sh
npm run arrange -- --audio '/绝对路径/歌曲.mp3' --title '歌曲名' --artist '歌手'
# 已有歌词时再加 --lyrics '/绝对路径/歌词.lrc'
```

本机模型设置在 `arranger.settings.json`，个人覆盖写入被忽略的 `arranger.settings.local.json`。可使用环境变量 `LYRICS_MODEL_URL`、`LYRICS_MODEL`、`LYRICS_API_KEY`。不要把密钥写进项目。当前仅接受回环地址的兼容 Chat Completions API。

本机工具需要 Node.js 22+、FFmpeg/ffprobe、whisper-cli 和已有中文 Whisper 模型。`whisperModel`、`fontSource` 应配置为实际模型和完整小赖体字体源。字体缺字时会停止生成，避免一首歌混用字体。

## 数据如何流动

1. 音频按内容指纹缓存，本地 Whisper 产生字词时间，音频分析器产生节奏/能量/停顿特征。
2. 优先使用提供的歌词。启用「匹配公开歌词」后只向 QQ 音乐发送歌名和歌手，并要求名称、歌手和时长匹配；结果不唯一时不擅自选版本。音频不会上传。
3. 歌词缺失时使用本地转写。唱歌识别和词级时间需要核对，特别是间奏、重复副歌与拖长音。不会按字数均分伪装词级对齐。已有逐句 LRC 时按每句时间范围匹配转写，避免重复副歌串句。超过 10 秒的 LRC 区间最多显示 8.5 秒，并保留原 cueEnd 和人工核对提示；这是防止歌词占据间奏的显示策略，不代表已测出人声结束时间。
4. 本地 Qwen 根据歌词上下文与音频特征描述全曲基调，再分批输出重点词、情绪、动作候选、力度与理由。它没有直接听取音频；输出不是乐器或演唱方式的专业听审结论。
5. 程序检查候选名称、重点词、时长、字数和动作密度。相邻句减少连续强动作，重复歌词优先保留表达方式；无词级时间时保留模板原始节奏。
6. 校验后生成独立作品 `.hyperframes/demos/arranged-song/`。原 11 秒示例配置不变。

模型结果、转写和音频分析按输入缓存，位于 `.hyperframes/arrangement/cache/`。当前编排保存在 `.hyperframes/arrangement/current.json`，导出按钮可以另存普通 lyrics.config.json。缓存不作为源代码提交。

## 歌词与重点动作对齐

导入新歌时，在已有歌词分句之后、本地 Qwen 选择动效之前，运行 [Qwen3-ForcedAligner](https://huggingface.co/Qwen/Qwen3-ForcedAligner-0.6B)。它读取实际音频和已知歌词，给出逐字时间。文字理解继续使用原有本地 Qwen API；逐字对齐使用独立本地模型，首次需下载约 1.8 GB。Apple Silicon 默认 MPS，其他环境默认 CPU，可在本地设置中覆盖 `alignmentDevice` 和 `alignmentModel`。

已有作品点击「优化歌词对齐」，或运行 `npm run arrange:align`。它保留歌词、重点词、动效和力度，重新定位未锁定句子的字词与重点动作，无需重新调用文字理解模型。

- 每句用两种音频窗口定位。起音相差不超过 150 毫秒且通过边界检查的字，才可驱动自动卡点。这是稳定性检查，不是对真实误差或准确率的保证；两次推理仍可能一致地判断错误。
- 不稳定的重点字会自动追加两次单句定位和三次包含前后句的定位。至少四次、且不少于总次数的 60% 在 150 毫秒内一致，并包含上下文结果，才恢复卡点；异常顺序、缺失时长和相邻字重叠仍会拒绝。选择实际观测到的时间，原始异常原因保留在 `words[].timing.recovery`。这仍是模型一致性，不是独立听审准确率。
- 模型修正过的异常顺序、零时长字、长拖音和窗口边缘会留下核对提示。可靠重点字仍可自动卡点，不会因为同句其他字不稳定而全部禁用。
- 重点动作对准重点词首字的起音，不强行吸附到伴奏节拍。逐字动画计入字的位置与错峰延迟；自动对齐时保留短进场和动作发力时间，较长的句子增加等待时间。
- 句首、句尾只在边界可靠时自动调整。句尾最多留 350 毫秒阅读余量，显示区间不重叠；原始词尾时间保存在 `alignment.units`，显示词尾可按下一句截短。
- 重点词位于句首时，自动尝试预留最多 320 毫秒进场时间。只能使用上一句已确认唱完后的空间，不移动手动/锁定边界、不剪掉已定位的人声；空间不足仍保留核对提示。
- 连续“啦啦”“啊啊”等无词义衬词无法可靠逐字对应时，允许按检测到的节拍编排。节拍附近须有实际音频事件；无有效事件仍保留提示。界面单独显示“节拍卡点（非逐字起音）”，不把它计入逐字对齐数，也不改写歌词或伪造字词时间。
- 「自动卡重点词」默认开启；关闭后可填秒数，手动卡点不会被优化覆盖。锁定句子整个保留。文字或显示时间改变后旧对齐失效，需再次优化。
- 缓存按音频、原始句界和模型生成；重复优化不会累积移动。对齐失败时不保存候选编排，也不开始更新预览。

新增数据：`lines[].alignment` 保存模型、原始句界、逐字结果及核对原因，`words[].timing` 保存稳定性；`accentMode` 为 `auto/manual`，`accentSource` 说明来自对齐、转写、节拍、手动或模板。`accentTarget` 区分字词起音与衬词节拍，`timingAdjustment` 记录句首进场调整。卡点始终由 `motionParams.accentAt` 驱动。

## 修改

点击任意歌词跳转预览，修改重点词、动作、力度或时间，保存后重新生成预览。锁定句子后，「重新编排未锁定句子」保留整句设置；不重新转写音频。修改歌词或句子时间会清除旧词级时间并提示核对，防止沿用已经错位的时间戳。

动作参数位于 `lines[].motionParams`，只有这一字段会驱动重点时刻和力度。旧的 `plan` 仍保存解释，不会让历史配置悄悄改变动画。砸落暂不支持力度参数，其余模板按声明支持；不支持的参数会报错。

## 预览与停止

工作台为本机 3030 端口，完整歌曲的 HyperFrames 预览为 3031 端口。工作台使用固定版本的官方 hyperframes-player，保留合成中的材质、音频和时间线。

停止完整歌曲预览：`npx --yes hyperframes@0.9.52 preview .hyperframes/demos/arranged-song --stop`。
工作台的 PID 和日志在 `.hyperframes/arrangement/server.pid`、`server.log`；确认 PID 对应此服务后可终止该进程。

## 验证与来源

`npm test` 覆盖注册、LRC、UTF-8 转写字节重组、词级对齐、长句拆分、模型结果拒绝、锁定保留、动作选择和旧效果回归。主作品运行 `npm run check`；整首歌运行 `npx --yes hyperframes@0.9.52 check .hyperframes/demos/arranged-song`。

音频特征脚本从本机 music-to-video skill 的 `scripts/analyze-beatgrid.py` 复用，使用 [librosa](https://librosa.org/doc/latest/beat.html)。转写由 [whisper.cpp](https://github.com/ggml-org/whisper.cpp) 提供。逐字时间属于自动估计，预览中的提示应在正式导出前逐句检查。
