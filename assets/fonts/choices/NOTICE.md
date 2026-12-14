# Font selection specimens

StageBlack.ttf and StageSong.ttf are renamed static subsets of [Noto Sans SC](https://github.com/google/fonts/tree/main/ofl/notosanssc) at weight 900 and [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc) at weight 580. They include the current song's lyrics, title, artist and basic Latin characters. See NotoSansSC-OFL.txt and NotoSerifSC-OFL.txt. New lyrics outside these subsets use the Xiaolai fallback.

The three subsets were renamed to ChoiceWenKai, ChoiceXiaolai and ChoiceNeoXiHei. They contain only the lyrics in the current sample.

- LXGW WenKai, LXGW, v1.530, https://github.com/lxgw/LxgwWenKai, SIL OFL 1.1.
- Xiaolai, LXGW / original Kose handwriting project, v3.126, https://github.com/lxgw/kose-font, SIL OFL 1.1.
- LXGW Neo XiHei, LXGW, v1.309, https://github.com/lxgw/LxgwNeoXiHei, IPA Font License Agreement v1.0.

Original copyright and license notices are preserved in the font name tables and accompanying license files.

`ChoiceXiaolaiLibrary.ttf` is a further subset of the same Xiaolai v3.126 source, including the eight motion samples and their Chinese labels. It is used only in the generated motion library preview; the original song's `ChoiceXiaolai.ttf` is unchanged. The SIL OFL 1.1 license is in `Xiaolai-OFL.txt`; original copyright and license entries remain in the font name table.

To replace ChoiceNeoXiHei with the original LXGW Neo XiHei, download https://github.com/lxgw/LxgwNeoXiHei/releases/download/v1.309/LXGWNeoXiHei.ttf and point the ChoiceD @font-face src in font-choices.html to that original file. The subset is licensed under the IPA Font License Agreement v1.0, preserved in NeoXiHei-LICENSE.md.
