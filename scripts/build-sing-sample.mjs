import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { ROOT, WORK, run, settings, readJSON, writeJSON } from './arrangement/common.mjs';

// Side-by-side "now vs draft" for lines 46 and 49, built from the arranged song
// without touching the arrangement or the shared motion catalog.
const OUT = join(ROOT, '.hyperframes/demos/sing-sample');
const song = readJSON(join(ROOT, '.hyperframes/demos/arranged-song/lyrics.config.json'));
const lineAt = n => song.lines[n - 1];
const stem = basename(song.audio.src, extname(song.audio.src));
const cache = readdirSync(join(WORK, 'cache')).find(name => name.startsWith(stem));
const beats = readJSON(join(WORK, 'cache', cache, 'audiomap.json')).grid.beats_sec;
const r = n => Math.round(n * 1000) / 1000;

// The aligner stretched 倔 over the whole held note and dropped 强; the pitch
// track shows 倔 on A4 until 198.79 and the step down to 强 at 199.08.
function line46Words(line) {
  return [...line.words.filter(w => w.charStart < 8), { text: '倔', charStart: 8, charEnd: 9, start: 198.13, end: 198.79 }, { text: '强', charStart: 9, charEnd: 10, start: 199.08, end: 200.1 }];
}
// No usable per-syllable timing exists for this 啦 line; spread the 8 啦 evenly over its beats.
function beatWords(line) {
  const chars = [...line.text], inside = beats.filter(b => b >= line.start && b < line.end - .3);
  const step = Math.max(1, Math.floor(inside.length / chars.length));
  return chars.map((text, i) => {
    const start = inside[i * step], end = inside[i * step + 1] ?? Math.min(line.end, start + .44);
    return { text, charStart: i, charEnd: i + 1, start, end };
  });
}

const cases = [
  { id: 'now46', n: 46, title: '现在 · 平静浮现', detail: '第 46 句 · 03:15', note: '整句同时浮现，长音期间不变化' },
  { id: 'sing46', n: 46, motion: '逐字染色', words: line46Words, title: '样张 · 逐字染色', detail: '第 46 句 · 03:15', note: '按逐字时间染色；「强」由音高推断，需听感确认' },
  { id: 'now49', n: 49, title: '现在 · 平静浮现', detail: '第 49 句 · 03:29', note: '八个啦同时浮现' },
  { id: 'sing49', n: 49, motion: '逐字染色', words: beatWords, beat: true, title: '样张 · 节拍点亮', detail: '第 49 句 · 03:29', note: '每两拍点亮一个啦；按节拍，非逐字起音' },
];
const lead = .6, tail = .4;
let offset = 0;
const segments = cases.map(c => {
  const src = lineAt(c.n), from = src.start - lead, length = r(src.end - src.start + lead + tail), shift = offset - from;
  const at = t => r(t + shift);
  const line = { id: c.id, text: src.text, highlight: src.highlight, start: at(src.start), end: at(src.end), motion: c.motion ?? src.motion };
  if (!c.motion && src.motionParams) line.motionParams = src.motionParams;
  if (c.words) line.words = c.words(src).map(w => ({ ...w, start: at(w.start), end: at(w.end) }));
  if (c.beat) line.accentSource = 'beat';
  const segment = { ...c, line, start: r(offset), length, sourceStart: r(from) };
  offset += length;
  return segment;
});
const duration = r(offset);
const config = {
  $schema: './lyrics.schema.json', schemaVersion: 1, duration,
  song: { title: '倔强（治愈版）', artist: '逐字染色样张 · 第 46 / 49 句' },
  audio: { src: song.audio.src, start: 0, sourceStart: segments[0].sourceStart, duration: segments[0].length, volume: 1 },
  lines: segments.map(s => s.line),
};

mkdirSync(WORK, { recursive: true });
const staging = mkdtempSync(join(WORK, 'sing-sample-'));
try {
  for (const dir of ['scripts', 'compositions']) mkdirSync(join(staging, dir), { recursive: true });
  for (const file of ['index.html', 'compositions/moonwords.html', 'lyrics.schema.json', 'scripts/sync-lyrics.mjs', 'scripts/lyrics-config.mjs', 'scripts/motion-registry.mjs', 'scripts/effect-registry.mjs', 'scripts/background.mjs', 'scripts/sea.mjs']) cpSync(join(ROOT, file), join(staging, file));
  for (const dir of ['assets', 'motions', 'effects', 'scripts/stages']) cpSync(join(ROOT, dir), join(staging, dir), { recursive: true });
  cpSync(join(ROOT, 'motions-drafts/sing'), join(staging, 'motions/sing'), { recursive: true });
  writeJSON(join(staging, 'lyrics.config.json'), config);

  const labelText = segments.map(s => s.title + s.detail + s.note).join('');
  const fontInput = join(staging, 'font-text.json');
  writeJSON(fontInput, { lines: [...config.lines, { text: labelText }], song: config.song });
  await run(join(ROOT, '.venv/bin/python'), [join(ROOT, 'scripts/arrangement/subset-font.py'), settings().fontSource, fontInput, join(staging, 'assets/fonts/choices/ChoiceXiaolai.ttf')]);
  rmSync(fontInput);
  await run(process.execPath, [join(staging, 'scripts/sync-lyrics.mjs')]);

  const indexFile = join(staging, 'index.html');
  const extra = segments.slice(1).map((s, i) => `\n<audio id="song-${i + 2}" class="clip" src="${song.audio.src}" data-start="${s.start}" data-duration="${s.length}" data-volume="1" data-track-index="0" data-media-start="${s.sourceStart}"></audio>`).join('');
  writeFileSync(indexFile, readFileSync(indexFile, 'utf8').replace(/(<audio id="song"[^>]*><\/audio>)/, `$1${extra}`));

  const sceneFile = join(staging, 'compositions/moonwords.html');
  const labels = segments.map(s => `<div id="label-${s.id}" class="clip" data-start="${s.start}" data-duration="${s.length}" data-track-index="3"><div class="sample-label${s.motion ? ' is-draft' : ''}"><div class="sample-name">${s.title}</div><div class="sample-detail">${s.detail}</div><div class="sample-note">${s.note}</div></div></div>`).join('\n');
  const css = '.sample-label{position:absolute;left:140px;top:335px;width:800px;color:#fff1d8}.sample-name{font-size:58px;color:#fff1d8}.is-draft .sample-name{color:#fff1d8}.sample-detail{font-size:32px;margin-top:16px}.sample-note{font-size:28px;line-height:1.6;margin-top:12px}';
  writeFileSync(sceneFile, readFileSync(sceneFile, 'utf8').replace('</style>', css + '</style>').replace('<div id="lyric-area">', labels + '\n<div id="lyric-area">'));
  writeJSON(join(staging, 'package.json'), { name: 'sing-sample', private: true, type: 'module' });

  rmSync(OUT, { recursive: true, force: true });
  cpSync(staging, OUT, { recursive: true });
} finally {
  rmSync(staging, { recursive: true, force: true });
}
console.log(`已生成样张：${OUT}（${duration} 秒）`);
for (const s of segments) console.log(`${s.start}–${r(s.start + s.length)}s  ${s.title}  ${s.detail}  原曲 ${s.sourceStart}s 起`);
