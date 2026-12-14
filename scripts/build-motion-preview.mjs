import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { publicCatalog } from './motion-registry.mjs';
import { spawnSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const output = join(root, '.hyperframes/demos/motion-library');
const catalog = publicCatalog();
const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
mkdirSync(output, { recursive: true });
for (const dir of ['scripts', 'compositions', 'assets']) mkdirSync(join(output, dir), { recursive: true });
for (const file of ['index.html', 'compositions/moonwords.html', 'scripts/sync-lyrics.mjs', 'scripts/lyrics-config.mjs', 'scripts/motion-registry.mjs', 'scripts/effect-registry.mjs', 'scripts/background.mjs', 'scripts/sea.mjs', 'lyrics.schema.json']) {
  cpSync(join(root, file), join(output, file));
}
cpSync(join(root, 'scripts/stages'), join(output, 'scripts/stages'), {recursive:true});
cpSync(join(root, 'effects'), join(output, 'effects'), { recursive: true });
cpSync(join(root, 'motions'), join(output, 'motions'), { recursive: true });
cpSync(join(root, 'assets'), join(output, 'assets'), { recursive: true });
// Same Xiaolai face, with the additional sample and label characters bundled.
cpSync(join(root, 'assets/fonts/choices/ChoiceXiaolaiLibrary.ttf'), join(output, 'assets/fonts/choices/ChoiceXiaolai.ttf'));
const length = 5;
const config = {
  $schema: './lyrics.schema.json', schemaVersion: 1, duration: catalog.length * length,
  song: { title: '歌词动效模板库', artist: `${catalog.length} 种表达 · 五秒一例` },
  audio: { src: 'assets/song-excerpt.m4a', start: 0, sourceStart: 0, duration: 11, volume: 0 },
  lines: catalog.map((item, i) => ({
    id: item.id, text: item.text, highlight: item.highlight, motion: item.name,
    start: i * length, end: (i + 1) * length,
  })),
};
writeFileSync(join(output, 'lyrics.config.json'), JSON.stringify(config, null, 2) + '\n');
const synced = spawnSync(process.execPath, [join(output, 'scripts/sync-lyrics.mjs')], { encoding: 'utf8' });
if (synced.status !== 0) throw new Error(synced.stderr || synced.stdout);

// Labels belong only to this catalog, not to the user's song composition.
let scene = readFileSync(join(output, 'compositions/moonwords.html'), 'utf8');
scene = scene.replace('</style>', '.library-label{position:absolute;left:140px;top:335px;width:800px;color:#fff1d8}.library-name{font-size:60px}.library-detail{font-size:32px;line-height:1.6;margin-top:18px}.library-tags{font-size:28px;margin-top:16px;color:#fff1d8}</style>');
const labels = catalog.map((item, i) => `<div id="label-${item.id}" class="clip" data-start="${i * length}" data-duration="${length}" data-track-index="3"><div class="library-label"><div class="library-name">${String(i + 1).padStart(2, '0')} / ${escape(item.name)}</div><div class="library-detail">${escape(item.description)}</div><div class="library-tags">${escape(item.timingNote ?? item.tags.join(' · '))}</div></div></div>`).join('\n');
scene = scene.replace('<div id="lyric-area">', labels + '\n<div id="lyric-area">');
writeFileSync(join(output, 'compositions/moonwords.html'), scene);
writeFileSync(join(output, 'package.json'), JSON.stringify({
  name: 'motion-library', private: true, type: 'module',
  scripts: { check: 'npx --yes hyperframes@0.9.52 check', dev: 'npx --yes hyperframes@0.9.52 preview' },
}, null, 2) + '\n');
console.log(`已生成 ${catalog.length} 种模板的独立预览：${output}`);
console.log('此预览静音，用于比较字形动作；不会覆盖原歌曲配置。');
catalog.forEach((item, i) => console.log(`${i * length}–${(i + 1) * length}s  ${item.name}`));
