# 新增歌词动效

每个模板位于 `motions/<id>/`。复制相近模板的目录后修改以下文件：

- `manifest.json`：稳定 id、中文名称、版本、显示顺序、动作说明、意境 tags、原始时长 referenceDuration、最短可读时长 minDuration、maxChars、动作能量 energy、重点时刻 accent、支持的 controls。
- `animation.js`：默认导出 `animate({tl,glyphs,strong,slot,row,L,intensity})`。模板时间使用自己的原始秒数；所有动画都加入传入的 tl。默认力度 1 必须保留设计原貌。
- `example.json`：示例 text 和 highlight。示例必须能在实际字体中显示。

注册器自动发现目录；不要修改枚举或主合成里的生成代码。运行 `npm run motions:build` 更新 `motions.catalog.json` 和 schema；`npm run lyrics`、测试和主检查都会更新目录。

工作台运行期间增加或修改模板后，重启工作台进程，再重新编排或保存以更新作品。目录是服务启动时加载的，浏览器刷新不会替代服务重启。

`controls.intensity` 表示模板实际实现了力度参数；没有实现时设为 false。`controls.accentAt` 表示可以调整重点时刻。系统用分段时间映射把 manifest.accent 对齐到词级时间，同时保留句首与句尾边界。没有 motionParams 的旧配置仍使用原比例时间。

需要自动卡点的模板可声明 `timing`：`stagger` 为每个字的峰值延迟，`entryEnd` 为可读进场结束时刻，`attack` 为达到动作峰值前的发力时长，均使用模板原始秒数。`accent` 应落在关键动作 tween 的结束边界。自动对齐按第一个重点字的位置修正峰值，保留快速进场，在发力之前等待；未配置对齐的旧作品仍按原时间播放。参数会切换动画分支时，用 `timing.variants: [{controls:["closeSpread","closeSqueeze"],accent:1.56,attack:0.32,entryEnd:1.2}]` 描述该分支，避免峰值沿用默认分支。

静态字形由公共生成器创建。特殊结构可以增加可选的 `structure.js`，默认导出包含以下函数的对象：

```js
export default {
  layout({ id, line, marks }) { return marks; },
  definitions({ id, line }) { return ''; },
  glyph({ id, index, text, fill, emphasis }) { return ''; },
  verseAttributes({ id, line }) { return ''; },
  decoration({ id, line, marks }) { return ''; },
};
```

`text` 已是转义后的 SVG text 标记。其他来自歌词的字符串需要转义；id 必须使用当前句 id，避免重复模板相互干扰。结构钩子在构建阶段执行，渲染阶段不会请求代码。可在生成的 SVG 上写模板特有的静态样式。

模板只能使用确定性时间线，不使用 Date.now、随机数、DOM 尺寸测量、计时器或网络请求。禁止在生成后的 HTML 中手改动画，下一次同步会覆盖。

动画导出函数必须自包含，辅助函数放在导出函数内部；构建器将函数内联进离线作品，不会携带模块外变量或导入的辅助函数。

验证流程：

1. `npm test`：注册和时间线回归。
2. `npm run templates:check`：八种及新增模板的真实浏览器检查。
3. `npm run templates:dev`：看新模板完整动作与阅读停留。
4. 至少用短句、最长句、不同重点词、重复模板、乱序 seek 检查新动作。需要时新增对应行为测试。

当前公共排版仍以 10 字为上限，模板的 maxChars 用于编排筛选；增加长句排版能力需要单独扩展公共布局，不能仅提高 manifest 数字。
