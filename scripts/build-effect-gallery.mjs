import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, WORK, run, settings, readJSON, writeJSON } from './arrangement/common.mjs';
import { placeEffect } from './arrangement/effects.mjs';

// One line per word effect, so every effect in the library can be looked at without being in the song.
// Usage: node scripts/build-effect-gallery.mjs [效果名 ...]
const OUT = join(ROOT, '.hyperframes/demos/effect-gallery');
const song = readJSON(join(ROOT, '.hyperframes/demos/arranged-song/lyrics.config.json'));
const r = n => Math.round(n * 1000) / 1000;
const cases = [
  ['神光', '我就是我自己的神', '神', '升起'],
  ['凤凰', '才能出现凤凰', '凤凰', '升起'],
  ['下沉', '就算失望不能绝望', '失望'],
  ['下沉', '就算失望不能绝望', '绝望'],
  ['颤抖', '只怕自己投降', '怕'],
  ['颤抖', '对爱我的人别紧张', '紧张'],
  ['音符', '啦啦啦啦啦啦啦啦', '啦啦啦啦啦啦啦啦'],
  ['火苗', '你说被火烧过', '火烧'],
  ['吹动', '我在风中大声的唱', '风中'],
  ['狂舞', '这一次为自己疯狂', '疯狂'],
  ['声波', '就这一次让我大声唱', '大声'],
  ['羽毛', '看到了我的翅膀', '翅膀'],
  ['天光', '下一站是不是天堂', '天堂'],
].filter(c => process.argv.length < 3 || process.argv.slice(2).includes(c[0]));

const length = 5, gap = 2.2, lead = .4;
const duration = r(cases.length * (length + gap));
const map = { events: Array.from({ length: Math.floor(duration / .5) }, (_, i) => ({ t: r(i * .5 + .25), drum: i % 2 ? 'snare' : 'kick', energy: .6 })) };
const lines = cases.map(([name, text, word, motion = '平静浮现'], i) => {
  const start = r(i * (length + gap) + lead), end = r(start + length), chars = [...text];
  const first = text.lastIndexOf(word) < 0 ? 0 : [...text.slice(0, text.lastIndexOf(word))].length, n = [...word].length;
  // The word is sung late in the line, like most focus words in a song.
  const step = n > 4 ? (length - 1) / n : .42, from = n > 4 ? start + .5 : end - 1.5 - n * step;
  const line = { id: `fx${i + 1}`, text, highlight: n > 4 ? chars.slice(0, 2).join('') : word, start, end, motion,
    words: Array.from({ length: n }, (_, k) => ({ text: chars[first + k], charStart: first + k, charEnd: first + k + 1, start: r(from + k * step), end: r(from + (k + 1) * step) })) };
  line.effect = placeEffect({ ...line, highlight: word }, { name, text: word }, { map });
  return line;
});
const config = {
  $schema: './lyrics.schema.json', schemaVersion: 1, duration,
  song: { title: '词效样张', artist: '每句一种词效' },
  audio: { src: song.audio.src, start: 0, sourceStart: 30, duration, volume: .35 },
  lines,
};

mkdirSync(WORK, { recursive: true });
const staging = mkdtempSync(join(WORK, 'effect-gallery-'));
try {
  for (const dir of ['scripts', 'compositions']) mkdirSync(join(staging, dir), { recursive: true });
  for (const file of ['index.html', 'compositions/moonwords.html', 'lyrics.schema.json', 'scripts/sync-lyrics.mjs', 'scripts/lyrics-config.mjs', 'scripts/motion-registry.mjs', 'scripts/effect-registry.mjs', 'scripts/background.mjs', 'scripts/sea.mjs']) cpSync(join(ROOT, file), join(staging, file));
  for (const dir of ['motions', 'effects', 'scripts/stages']) cpSync(join(ROOT, dir), join(staging, dir), { recursive: true });
  cpSync(join(ROOT, '.hyperframes/demos/arranged-song/assets'), join(staging, 'assets'), { recursive: true });
  writeJSON(join(staging, 'lyrics.config.json'), config);

  const labels = lines.map(line => `${line.effect.name}${line.effect.negated ? '（否定：情绪被化解）' : ''}`);
  const fontInput = join(staging, 'font-text.json');
  writeJSON(fontInput, { lines: [...lines, { text: labels.join('') + '词效样张每句一种0123456789/' }], song: config.song });
  await run(join(ROOT, '.venv/bin/python'), [join(ROOT, 'scripts/arrangement/subset-font.py'), settings().fontSource, fontInput, join(staging, 'assets/fonts/choices/ChoiceXiaolai.ttf')]);
  rmSync(fontInput);
  await run(process.execPath, [join(staging, 'scripts/sync-lyrics.mjs')]);

  const sceneFile = join(staging, 'compositions/moonwords.html');
  const html = lines.map((line, i) => `<div id="label-${line.id}" class="clip" data-start="${r(line.start - lead)}" data-duration="${r(length + gap)}" data-track-index="7"><div class="sample-label">${i + 1}/${lines.length}　${labels[i]}</div></div>`).join('\n');
  const css = '.sample-label{position:absolute;left:140px;top:335px;width:800px;font-size:52px;color:#fff1d8}';
  writeFileSync(sceneFile, readFileSync(sceneFile, 'utf8').replace('</style>', css + '</style>').replace('<div id="lyric-area">', html + '\n<div id="lyric-area">'));
  writeJSON(join(staging, 'package.json'), { name: 'effect-gallery', private: true, type: 'module' });

  rmSync(OUT, { recursive: true, force: true });
  cpSync(staging, OUT, { recursive: true });
} finally {
  rmSync(staging, { recursive: true, force: true });
}
console.log(`已生成词效样张：${OUT}（${duration} 秒）`);
for (const line of lines) console.log(`${line.start}–${line.end}s  ${line.effect.name}${line.effect.negated ? '（否定）' : ''}  「${line.effect.text}」唱于 ${line.words[0].start}s`);
