# 歌词动效工程

用 HyperFrames 制作竖屏歌词视频，支持逐字跟唱、重点词动效和十种整曲画面。

![花开、黑胶与弦光的同帧对照](exports/bloom-vinyl-strings.jpg)

## 首次运行

安装 Node.js 22+、FFmpeg 和 ffprobe 后运行 `npm run check`，再用 `npm run dev -- --background --port 3027` 打开[三句示例](http://localhost:3027/#project/gentle-lyrics)。首次运行会下载固定版本的 HyperFrames。缺少 `assets/song-excerpt.m4a` 时，脚本会生成 11 秒合成音用于预览和测试，保留已有音频。

歌曲录音、整曲编排、试听视频和本地模型保存在各自的电脑上。使用整曲工作台前，请按[自动编排说明](docs/arranger.md)配置模型和完整字体，导入自己的音频。下文的副歌链接、句号和时间点对应开发时使用的《倔强（治愈版）》。

## 动效设计与视觉风格

运行 `npm run arrange:dev` 打开工作台。自动编排沿用原来的分句、重点词、情绪、强弱和逐字时间，文字绘制复用 JIZURA。切换时可以一直听同一段歌。

### 跟随歌曲自动匹配

新歌默认开启自动匹配。打开[视觉风格](http://127.0.0.1:3030/?pane=style&line=line39&style=auto)，可以看到整曲的节拍、气质与推荐作品。手动选择一套风格会固定当前歌曲的画面，点「自动匹配」可以重新跟随。切换歌曲会读取各自的选择。

编排会结合已有的全曲情绪、意象、音频曲风标签、速度、起音密度和能量选出一种整体风格。风格标签用于安排画面，不能当作权威的音乐分类。重点句还会看词意、主副歌、强弱及前后句。锁定句、留白、已手动指定的动效和演唱时间继续保留。

新建或编辑作品时，勾选「参与智能编排」即可多选适合的曲风。留空时从作品的背景、字体、排字、入场方式和律动力度推断。以前保存的作品默认参与。关闭后仍可手动使用。选择「仅存入作品库」会更新自动候选，当前手动指定的设计不变。

点击「导入作品」并选择 [lyrics-designs.json](exports/lyrics-designs.json) 可以试用三组搭配。在《倔强（治愈版）》里，自动匹配可以选中「湖畔」画面和「再起」「游弋」动效。在[动效设计](http://127.0.0.1:3030/?pane=motion&line=line39&style=auto)点击「试听匹配句」，会依次播放选中自建动效的句子。导出编排会记录实际采用的设计参数，不需要把整个作品库随歌发送。

### 试听和手动调整

- [动效设计](http://127.0.0.1:3030/?pane=motion&line=line39&style=kinetic)提供十种重点词动效。选择本句、本段或整首后，可以套用作品，也可以点「新建动效」组合排字、字形、入场、停留、退场与律动力度。「仅原动作」保留原编排，「智能编排」恢复自动选择。批量应用会跳过锁定句，指定本句可以单独改。
- 在[第 27 句](http://127.0.0.1:3030/?pane=motion&line=line27&style=ink)点「连播两句」，可以看到前一句的火星聚成双翼。智能联动会寻找相邻的意象、动作和重复词。连续模式会补上其他相邻句的过渡。两种模式都避开锁定句、过短的句子和长停顿。
- [视觉风格](http://127.0.0.1:3030/?pane=style&line=line27&style=ink)作用于整首歌。选择一个喜欢的画面再点「新建风格」，可以改动态背景、字体、背景色调、文字色、点缀色和声音响应强度。「撤销设计」回到本次打开页面时的上一步，原有的逐句撤销单独保留。
- 「保存并应用」把作品存进当前浏览器的作品库，其他歌曲也能使用。编辑作品可以另存副本。手动指定的设置保留独立副本。换浏览器、地址或设备时，先「导出我的作品」，再在目标工作台「导入作品」。重名时保留本机版本。
- 「导出编排」包含当前歌曲用到的设计，存放在 `background.design` 与 `background.performance`。本机草稿不会直接写入服务器编排或独立 Studio。重建时将下载的 JSON 作为目标工程的 `lyrics.config.json`，保留对应音频、字体与 `assets/vendor/jizura-type.js`，运行 `node scripts/sync-lyrics.mjs --project <工程目录>`。

[JIZURA 早期验证与代码来源](docs/jizura.md)记录了独立试听页的构建方法。正式工作台用的是本地绘制库，已包含 MIT 许可。仅更新绘制库时需要在相邻目录准备对应版本的 JIZURA 源码，再运行 `node scripts/jizura/vendor.mjs`。

## 切换整首歌的画面

工作台预览上方和整首播放页都可以切换十种风格。切换时保留播放位置和逐字时间。浏览器按歌曲记住手动选择，链接中的 `style` 优先。

从[第一次副歌](http://127.0.0.1:3030/?pane=style&line=line12&style=bloom)试试前三套。整首播放页按空格开始，可以在歌声中切换，也可以先看[第 43.9 秒的同帧对照](exports/bloom-vinyl-strings.jpg)。自动匹配会参考歌名、曲风和歌词中的线索，例如花海与春天、爵士与唱片、钢琴与弦乐。

| 风格 | 播放副歌 | 画面与排字 |
| --- | --- | --- |
| 花开 | [bloom](http://127.0.0.1:3030/?watch=41.14&style=bloom) | 暖白纸面上，朱红花瓣随重音错落展开，深绿宋体留在花丛上方 |
| 黑胶 | [vinyl](http://127.0.0.1:3030/?watch=41.14&style=vinyl) | 铜色唱机上的唱片以每分钟 33⅓ 转旋转，唱针随进度向内移动，暖白黑体呼应盘面反光 |
| 弦光 | [strings](http://127.0.0.1:3030/?watch=41.14&style=strings) | 靛蓝底色上，两束蓝金琴弦随低音起伏，重音激起的亮点沿弦传播，歌词用象牙白宋体 |
| 银翼 | [alloy](http://127.0.0.1:3030/?watch=41.1&style=alloy) | 镜头穿过立体镂空金属片，重点字带红白轮廓残影 |
| 绯缎 | [satin](http://127.0.0.1:3030/?watch=41.1&style=satin) | 弯曲的绸缎、金色光轨和跟唱发光的宋体字 |
| 水母 | [reef](http://127.0.0.1:3030/?watch=41.1&style=reef) | 暗色展缸的灯光在冰蓝、紫粉、珊瑚金和青绿之间渐变，照亮半透明伞体、口腕和触须。平静段落的字随波起伏 |
| 夜航 | [sea](http://127.0.0.1:3030/?watch=41.1&style=sea) | 保留夜海、灯塔和纸船，可在编辑页换背景种子 |
| 电光 | [kinetic](http://127.0.0.1:3030/?watch=170.76&style=kinetic) | 放射线、荧光色大字与随节拍扩散的圆环 |
| 朱印 | [ink](http://127.0.0.1:3030/?watch=108.8&style=ink) | 红月、山影、落花与宋体字 |
| 汽水 | [pop](http://127.0.0.1:3030/?watch=230.82&style=pop) | 星芒、波点与随歌声起伏的轨道 |

`scripts/stages/` 下的 `sound.mjs` 在构建时分析混音，每秒记录 30 次音量、低频和高频强弱，并挑出一段时间内最明显的起音。花朵和琴弦用这些时间点安排动作，静音预览和拖动进度时都能看到。分析只反映混音的变化，不能识别具体乐器或音高。

`direction.mjs` 选择动效和联动，`player.mjs` 与 `lettering.mjs` 以时间线的绝对秒数驱动画面。工作台预览中背景和重点词画布为 648×1152，原歌词使用 SVG。Studio 和视频输出使用 1080×1920。用下方的全曲重建命令时，可以在命令前加 `LYRICS_STYLE=bloom` 来指定内置风格，已保存的自定义风格优先。

当前工作台作品为《倔强（治愈版）》全曲，55 句，约 4 分 04 秒。运行 `npm run arrange:dev` 启动工作台。打开 [看整首](http://localhost:3030/?watch=0) 后点播放或按空格，按 Esc 返回 [逐句编辑](http://localhost:3030/)。链接的 `watch` 参数指定起始秒数，可直接看 [第一次副歌](http://localhost:3030/?watch=41.3)、[凤凰](http://localhost:3030/?watch=112.5) 和 [天灯](http://localhost:3030/?watch=162)。

全曲的编排保存在 `.hyperframes/arrangement/current.json`，预览工程位于 `.hyperframes/demos/arranged-song/`。修改动效源码后可以直接从现有编排重建全曲，保留手动调整和锁定句。

```bash
node --input-type=module -e "import {readFileSync} from 'node:fs'; import {buildProject} from './scripts/arrangement/build.mjs'; await buildProject(JSON.parse(readFileSync('.hyperframes/arrangement/current.json','utf8')).config,{preview:true})"
```

根目录的 `lyrics.config.json` 和 `npm run render` 对应 1080×1920、30 fps、11 秒的《倔强》片段，使用小赖体和砸落、合拢、升起三种动效。

可选模板已扩展为九种，原示例仍保留原来的三种效果。三句交互原型在 `http://localhost:3036`，其中第三句已采用新增的「飞升消失」。

已新增**自动编排工作台**：`npm run arrange:dev`，打开 `http://localhost:3030`。导入音频后，使用本机 Whisper、音乐特征和本地 Qwen 编排歌词；可以逐句修改、锁定和重新编排。完整使用方式见 [自动编排说明](docs/arranger.md)。

动作源码已拆到 `motions/<id>/`，注册、配置规范和模板预览自动生成。新增模板见 [扩展说明](docs/adding-motion.md)。

## 根目录片段的使用方法

1. 把歌曲文件放到 `assets/` 下，例如 `assets/my-song.mp3`。
2. 修改 `lyrics.config.json` 的 `song`、`audio`、`duration` 和 `lines`。
3. 运行 `npm run lyrics` 同步，再运行 `npm run check`。
4. 运行 `npm run dev -- --background --port 3027` 打开持久预览；用 `npx hyperframes@0.9.52 preview --status` 确认运行状态。预览地址为 `http://localhost:3027/#project/gentle-lyrics`。
5. 预览确认后运行 `npm run render` 导出 MP4。回归测试：`npm test`。

需要 Node.js 22+、FFmpeg（含 `ffprobe`）和 HyperFrames 所需浏览器。项目脚本固定使用 HyperFrames 0.9.52。

## 动效模板库

每句的 `motion` 填下面的名称，同一种动作可以重复使用。适合的意境用于选型参考，不是遇到关键词就必须套用的规则。

| 名称 | 动作 | 适合的意境 | 模板预览时间 |
| --- | --- | --- | --- |
| 平静浮现 | 轻轻浮现，安静停留 | 叙述、过渡、温柔 | 0–5 秒 |
| 砸落 | 重点词落下、压扁、回弹（原有） | 坚定、倔强、坚持 | 5–10 秒 |
| 合拢 | 两侧收拢，重点词拉紧（原有） | 握紧、拥抱、守护 | 10–15 秒 |
| 升起 | 沿上行弧线出现，留下余影（原有） | 希望、飞翔、梦 | 15–20 秒 |
| 飞升消失 | 强调词持续向上飞升，在高处淡出 | 天堂、飞升、天际 | 20–25 秒 |
| 飘散 | 字形碎片随风散开、消失 | 离开、忘记、风 | 25–30 秒 |
| 坠落 | 逐字缓慢下坠，像雨滴被拉长 | 眼泪、雨、低落 | 30–35 秒 |
| 心跳 | 重点词一强一弱地跳动 | 心动、紧张、害怕 | 35–40 秒 |
| 远去 | 整句缩小退远、淡出 | 远方、再见、背影 | 40–45 秒 |

运行 `npm run templates:dev` 打开独立模板预览，默认地址 `http://localhost:3028/#project/motion-library`。每个模板 5 秒，预览静音，用于比较字形动作。运行 `npm run templates:check` 检查全部模板。

模板说明、示例、情绪标签和原始时长在 `motions.catalog.json`。生成的演示位于 `.hyperframes/demos/motion-library/`，不会覆盖原歌曲的配置。心跳保留固定双拍形状，可通过 `motionParams.accentAt` 对齐重点词；尚未逐拍跟随歌曲。模板新增没有升级原有合拢和升起的效果。

## 配置

`lyrics.schema.json` 提供编辑器补全；运行时还会检查实际音频、段落引用、时间顺序和逐词字符范围。

```json
{
  "$schema": "./lyrics.schema.json",
  "schemaVersion": 1,
  "song": { "title": "歌曲名", "artist": "歌手" },
  "duration": 11,
  "audio": {
    "src": "assets/song-excerpt.m4a",
    "sourceStart": 0,
    "start": 0,
    "duration": 11,
    "volume": 1
  },
  "lines": [
    {
      "id": "verse_a",
      "text": "我和我最后的倔强",
      "start": 0,
      "end": 4.35,
      "highlight": "倔强",
      "motion": "砸落"
    }
  ]
}
```

- `duration` 是视频总时长。音频和歌词可以只覆盖其中一部分，未覆盖处保留背景或静音。
- `audio.src` 是项目 `assets/` 内的本地文件路径，支持中文和空格；不支持远程 URL。`sourceStart` 是从源音频第几秒开始取，`start` 是放在视频第几秒，`duration` 是取用时长。歌词时间不跟随音频偏移自动移动。
- 音频 `duration` 可省略，默认是视频总时长减 `audio.start`；当前示例明确写了 11 秒，更换整首歌时请同时调整视频与音频时长。
- `volume` 默认 1，0 表示静音，最大 3.98。文件不存在、不可解析、没有音轨、截取超出素材长度都会在写入 HTML 前报错，不会自动循环或补长音乐。
- `lines` 支持任意正数句数，不再固定三句。按开始时间排列，可留间奏空隙，不可重叠。每句至少 0.034 秒。
- **单个显示句目前仍为 1–10 个 Unicode 字符。** 长歌词先按语义拆成多个显示句并填写各自时间；自动编排器使用已有词级时间拆分，无法可靠拆分时会提示补充时间。
- 推荐为每句填写稳定的 `id`（小写字母开头，只含小写字母、数字、下划线），这样插入或重排歌词后仍可引用同一句。不填时按顺序生成；旧配置的前三句继续用 `one` / `two` / `three`。
- `highlight` 必须出现在该句中，重复出现时强调第一次。九种 `motion` 可自由组合和重复使用，布局、滤镜、下划线随动作变化。默认按显示时长等比例缩放；指定 `motionParams.accentAt` 后围绕重点时刻分段缩放。
- 夜海的光线跟随段落和逐句能量变化。背景根据固定种子与播放时间绘制，跳回同一帧时纸船、水纹和灯光仍在原处。
- 手动同步使用现有小赖体子集，缺字时会提示；自动编排会从完整字体源重新生成覆盖全曲的子集，缺字则停止生成。

## 自动编排数据

完整示例见 `examples/arrangement.config.json`。其中的时间和情绪是结构演示，不是已完成的音频分析。

| 字段 | 含义 | 配置校验 |
| --- | --- | --- |
| `analysis.summary`、`analysis.moods` | 整首歌的说明和情绪标签 | 保存、校验 |
| `sections[]` | 主歌、副歌、间奏等段落；`id/type/start/end`，可附 `label/moods/energy` | 检查范围与顺序 |
| `lines[].sectionId` | 句子所属段落 | 检查引用及时间范围 |
| `lines[].words[]` | 逐词文本、字符范围、开始和结束时间 | 检查文本和时间对应 |
| `lines[].locked` | 锁定句子，重新编排时保留设置 | 检查布尔值 |
| `lines[].motionParams` | 实际动作力度与重点时刻 | 检查模板支持及时间范围 |
| `lines[].plan` | `emotion/intent/energy/intensity/accentAt/reason`：情绪、表达意图、能量、力度、重点时刻和理由 | 保存、校验，不改变动画 |

所有时间均为**视频时间线的绝对秒数**，不是句内相对时间或源音频时间。`charStart` / `charEnd` 按 Unicode 码点计数，起点包含、终点不包含；例如八字句末尾两字为 `[6, 8)`。逐词数据允许留空或只标注部分词；有数据时必须按文字和时间顺序排列。力度和能量范围为 0–1。

自动编排器会生成歌曲理解、对齐时间和动作选择。`plan` 保存分析理由；实际力度与重点时刻由新增的 `motionParams.intensity/accentAt` 驱动。历史手动配置中的 `plan` 不会自动改变旧画面。

## 文件与编辑边界

- `scripts/lyrics-config.mjs`：配置规范化、语义校验及音频探测。
- `scripts/sync-lyrics.mjs`：生成静态歌词片段，更新歌曲信息和音频标签。
- `scripts/background.mjs` 选择配色、海岸和段落光线，`scripts/sea.mjs` 绘制夜海、纸船、灯塔和间奏动画。
- `effects/<id>/` 中的词效可与整句动作组合。工作台启动时读取词效目录。
- `motions/<id>/`：独立模板的说明、动画、示例和可选的字形结构钩子。
- `compositions/moonwords.html`：画面设计，以及构建时生成的歌词和模板运行代码；生成区域的手动修改会在同步时覆盖。
- `motions.catalog.json`、`scripts/build-motion-preview.mjs`：模板说明与独立演示生成器。
- `lyrics.config.json`：用户数据源；同步只读配置，不会删改预留的分析和编排字段。
- `dev/check/render/publish` 均先同步根目录配置。歌曲标题、音频及歌词请修改配置，公共排版在合成文件里编辑，动作设计在对应的模板目录里编辑。

历史设计记录见 `SPEC.md`；本轮验证见 `REVIEW.md`。
