import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, WORK, hash, run, settings, readJSON, writeJSON } from './common.mjs';
import { catalog } from '../motion-registry.mjs';
import { effects } from '../effect-registry.mjs';
import { placeEffect } from './effects.mjs';

export const CLIPS = join(WORK, 'library');
const PROJECT = join(ROOT, '.hyperframes/demos/effect-library');
const SHARED = ['index.html', 'compositions/moonwords.html', 'scripts/sync-lyrics.mjs', 'scripts/lyrics-config.mjs', 'scripts/motion-registry.mjs', 'scripts/effect-registry.mjs', 'scripts/background.mjs', 'scripts/arrangement/effects.mjs', 'scripts/arrangement/library.mjs'];
const SLOT = 6.5, LEAD = .3, LENGTH = 5;
// Keep the drop, the resting line and the word accents in the preview band.
const CROP = 'crop=iw:ih*0.44:0:ih*0.13,scale=432:-2';
const r = n => Math.round(n * 1000) / 1000;
const tree = dir => readdirSync(dir, { withFileTypes: true, recursive: true }).filter(e => e.isFile())
  .map(e => join(e.parentPath, e.name)).sort().map(f => f.slice(dir.length) + hash(readFileSync(f))).join('|');
const record = () => existsSync(join(CLIPS, 'index.json')) ? readJSON(join(CLIPS, 'index.json')) : {};
export const clipFile = key => join(CLIPS, key + '.mp4');

// One card per folder under motions/ and effects/. A card's version changes with its own folder or the shared renderer, and only then is its clip made again.
export function libraryItems() {
  const shared = hash(tree(join(ROOT,'scripts/stages')) + SHARED.map(f => hash(readFileSync(join(ROOT, f)))).join(''));
  const version = (...dirs) => hash(shared + dirs.map(tree).join('')).slice(0, 12);
  return [
    ...catalog.map(m => ({ key: `motion-${m.id}`, kind: 'motion', name: m.name, description: m.description, words: m.tags ?? [],
      sample: { text: m.text, word: m.highlight, motion: m.name }, version: version(m.dir) })),
    ...effects.map(e => {
      const word = e.sample?.word ?? e.triggers.reduce((a, b) => [...b].length > [...a].length ? b : a), motion = e.sample?.motion ?? '平静浮现';
      return { key: `effect-${e.id}`, kind: 'effect', name: e.name, description: e.description, words: e.triggers,
        sample: { text: e.sample?.text ?? word, word, motion, effect: e.name }, version: version(e.dir, catalog.find(m => m.name === motion).dir) };
    }),
  ];
}

// A clip from an older version stays on its card until the new one is ready.
export function library() {
  const have = record();
  return libraryItems().map(({ version, ...item }) => {
    const made = existsSync(clipFile(item.key)) ? have[item.key] : undefined;
    return { ...item, clip: made ? `/library/${item.key}.mp4?v=${made}` : null, fresh: made === version };
  });
}

function sampleLine(item, i, map) {
  const start = r(i * SLOT + LEAD), end = r(start + LENGTH), { text, word, motion, effect } = item.sample;
  const line = { id: item.key.replace('-', '_'), text, highlight: word, start, end, motion };
  if (!effect) return line;
  const chars = [...text], n = [...word].length, first = [...text.slice(0, Math.max(0, text.lastIndexOf(word)))].length;
  // The word is sung late in the line, like most focus words in a song.
  const step = n > 4 ? (LENGTH - 1) / n : .42, from = n > 4 ? start + .5 : end - 1.5 - n * step;
  if (n > 4) line.highlight = chars.slice(0, 2).join('');
  line.words = Array.from({ length: n }, (_, k) => ({ text: chars[first + k], charStart: first + k, charEnd: first + k + 1, start: r(from + k * step), end: r(from + (k + 1) * step) }));
  line.effect = placeEffect({ ...line, highlight: word }, { name: effect, text: word }, { map });
  return line;
}

export async function buildLibrary(onProgress = () => {}) {
  const have = record(), stale = libraryItems().filter(i => have[i.key] !== i.version || !existsSync(clipFile(i.key)));
  if (!stale.length) return 0;
  const duration = r(stale.length * SLOT);
  const map = { events: Array.from({ length: Math.floor(duration / .5) }, (_, i) => ({ t: r(i * .5 + .25), drum: i % 2 ? 'snare' : 'kick', energy: .6 })) };
  const config = {
    $schema: './lyrics.schema.json', schemaVersion: 1, duration, song: { title: '效果库', artist: '' },
    audio: { src: 'assets/song-excerpt.m4a', start: 0, sourceStart: 0, duration: Math.min(11, duration), volume: 0 },
    lines: stale.map((item, i) => sampleLine(item, i, map)),
  };
  mkdirSync(CLIPS, { recursive: true });
  const staging = mkdtempSync(join(WORK, 'library-'));
  try {
    mkdirSync(join(staging, 'compositions'), { recursive: true });
    for (const name of ['motions', 'effects', 'assets/fonts', 'assets/backgrounds', 'assets/vendor', 'assets/song-excerpt.m4a', 'index.html', 'compositions/moonwords.html', 'lyrics.schema.json']) cpSync(join(ROOT, name), join(staging, name), { recursive: true });
    writeJSON(join(staging, 'lyrics.config.json'), config);
    writeJSON(join(staging, 'package.json'), { name: 'effect-library', private: true, type: 'module' });
    await run(join(ROOT, '.venv/bin/python'), [join(ROOT, 'scripts/arrangement/subset-font.py'), settings().fontSource, join(staging, 'lyrics.config.json'), join(staging, 'assets/fonts/choices/ChoiceXiaolai.ttf')]);
    await run(process.execPath, [join(ROOT, 'scripts/sync-lyrics.mjs'), '--project', staging]);
    rmSync(PROJECT, { recursive: true, force: true });
    cpSync(staging, PROJECT, { recursive: true });
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
  onProgress(`正在生成 ${stale.length} 个小样`);
  const reel = join(CLIPS, 'reel.mp4');
  await run('npx', ['--yes', 'hyperframes@0.9.52', 'render', PROJECT, '-o', reel, '-q', 'draft', '-f', '24', '--quiet'], { timeout: 3600000 });
  for (const [i, item] of stale.entries()) {
    await run('ffmpeg', ['-y', '-v', 'error', '-ss', String(r(i * SLOT)), '-t', String(SLOT), '-i', reel, '-an', '-vf', CROP, '-c:v', 'libx264', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', clipFile(item.key) + '.tmp.mp4']);
    cpSync(clipFile(item.key) + '.tmp.mp4', clipFile(item.key)); rmSync(clipFile(item.key) + '.tmp.mp4');
    writeJSON(join(CLIPS, 'index.json'), { ...record(), [item.key]: item.version });
  }
  rmSync(reel, { force: true });
  return stale.length;
}
