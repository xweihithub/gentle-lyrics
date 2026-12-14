import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { discoverEffects, effectRoot, effects, seeded, effectRuntime } from './effect-registry.mjs';
import { normalizeConfig } from './lyrics-config.mjs';
import { effectCandidates, effectHits, placeEffect } from './arrangement/effects.mjs';
import { capFeatured, choreograph, validateTiers } from './arrangement/planner.mjs';
import { editLine } from './arrangement/editing.mjs';

const pick = (text, name, highlight) => effectCandidates({ text, highlight }).find(c => c.name === name);

test('effect folders are discovered from manifests and bad manifests are rejected', t => {
  const dir = mkdtempSync(join(tmpdir(), 'effect-discovery-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(effectRoot, dir, { recursive: true });
  cpSync(join(dir, 'frenzy'), join(dir, 'spark'), { recursive: true });
  const file = join(dir, 'spark/manifest.json'), m = JSON.parse(readFileSync(file));
  Object.assign(m, { id: 'spark', name: '火花', triggers: ['火花'] });
  writeFileSync(file, JSON.stringify(m));
  assert.equal(discoverEffects(dir).length, effects.length + 1);
  assert.equal(discoverEffects(dir).find(e => e.name === '火花').sticker, false);
  for (const bad of [{ name: '狂舞' }, { avoid: ['不存在'] }, { triggers: ['太长的触发词'] }, { negatable: 'yes' }]) {
    writeFileSync(file, JSON.stringify({ ...m, ...bad }));
    assert.throws(() => discoverEffects(dir));
  }
});

test('manifests may declare glyph echoes and an afterglow, and bad ones are rejected', t => {
  const dir = mkdtempSync(join(tmpdir(), 'effect-echoes-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(effectRoot, dir, { recursive: true });
  cpSync(join(dir, 'frenzy'), join(dir, 'spark'), { recursive: true });
  const file = join(dir, 'spark/manifest.json'), m = JSON.parse(readFileSync(file));
  const echoes = [{ fill: ['#FFF7D6', '#C9862A'], front: true }, { stroke: '#FF8A2B', width: 2, blur: 6 }, { fill: '#fff' }];
  Object.assign(m, { id: 'spark', name: '火花', triggers: ['火花'], linger: 1.5, echoes });
  writeFileSync(file, JSON.stringify(m));
  const spark = discoverEffects(dir).find(e => e.name === '火花');
  assert.deepEqual([spark.linger, spark.echoes], [1.5, echoes]);
  for (const bad of [{ linger: -1 }, { linger: 4 }, { linger: '1' }, { echoes: {} }, { echoes: [{}] }, { echoes: [{ fill: 'red;' }] },
    { echoes: [{ fill: ['#fff'] }] }, { echoes: [{ stroke: '#fff', width: -1 }] }, { echoes: [{ fill: '#fff', blur: 'big' }] }]) {
    writeFileSync(file, JSON.stringify({ ...m, ...bad }));
    assert.throws(() => discoverEffects(dir), JSON.stringify(bad));
  }
});

test('凤凰 has its own effect and other fire words keep the flame', () => {
  assert.equal(pick('才能出现凤凰', '凤凰', '凤凰').text, '凤凰');
  assert.equal(pick('才能出现凤凰', '火苗'), undefined);
  assert.equal(pick('你说被火烧过', '火苗').text, '火烧');
  assert.equal(effects.find(e => e.name === '凤凰').sticker, true);
});

test('every effect compiles into the offline runtime and the seeded random is repeatable', async () => {
  const runtime = await effectRuntime();
  for (const e of effects) assert.ok(runtime.includes(JSON.stringify(e.name)));
  assert.doesNotMatch(runtime, /Math\.random|fetch\(|Date\.now/);
  const a = seeded('one:神光'), b = seeded('one:神光'), c = seeded('two:神光');
  const first = [a(), a(), a()];
  assert.deepEqual(first, [b(), b(), b()]);
  assert.notDeepEqual(first, [c(), c(), c()]);
  assert.ok(first.every(v => v >= 0 && v < 1));
});

test('candidates follow word meaning: exclusions, negation, runs and the highlight', () => {
  assert.equal(pick('眼神越是发光', '神光').text, '发光', '眼神 is not a god');
  assert.equal(pick('眼神越是', '神光'), undefined);
  assert.equal(pick('我就是我自己的神', '神光', '神').charStart, 7);
  assert.equal(pick('今天也要好好的', '天光'), undefined);
  assert.equal(pick('下一站是不是天堂', '天光').text, '天堂');
  assert.deepEqual(pick('对爱我的人别紧张', '颤抖'), { name: '颤抖', text: '紧张', charStart: 6, charEnd: 8, negated: true });
  assert.equal(pick('只怕自己投降', '颤抖').negated, undefined);
  assert.equal(pick('我不怕千万人阻挡', '颤抖').negated, true);
  const sink = pick('就算失望不能绝望', '下沉', '绝望');
  assert.deepEqual([sink.text, sink.charStart, sink.negated], ['绝望', 6, true]);
  assert.equal(pick('就算失望不能绝望', '下沉').text, '失望', 'without a highlight the first match wins');
  assert.deepEqual(pick('啦啦啦啦啦啦啦啦', '音符'), { name: '音符', text: '啦啦啦啦啦啦啦啦', charStart: 0, charEnd: 8 });
  assert.equal(pick('逆风的方向更适合飞翔', '吹动').text, '逆风', 'longer triggers win');
  assert.equal(effectCandidates({ text: '我在风中大声的唱', highlight: '大声' })[0].name, '声波');
});

test('beat hits are kicks and snares inside the line, offset, deduplicated and capped', () => {
  const map = { events: [
    { t: 1.2, drum: 'kick', energy: .5 }, { t: 1, drum: 'snare', energy: .5 }, { t: 1.05, drum: 'kick', energy: .5 },
    { t: 1.5, drum: 'hihat', energy: .9 }, { t: 1.7, drum: 'kick', energy: .1 }, { t: 9, drum: 'kick', energy: .9 },
    ...Array.from({ length: 30 }, (_, i) => ({ t: 3 + i * .2, drum: 'snare', energy: .4 })),
  ] };
  assert.deepEqual(effectHits(map, {}, 0, 2), [1, 1.2]);
  assert.deepEqual(effectHits(map, { start: 2, sourceStart: 1 }, 2, 3.3), [2, 2.2]);
  assert.equal(effectHits(map, {}, 0, 20).length, 16);
  assert.deepEqual(effectHits({}, {}, 0, 2), []);
});

test('placing an effect locates its word, detects negation and fails on absent words', () => {
  const line = { text: '就算失望不能绝望', highlight: '绝望', start: 0, end: 4 };
  const map = { events: [{ t: 2, drum: 'kick', energy: .5 }] };
  assert.deepEqual(placeEffect(line, { name: '下沉', text: '绝望' }, { map }), { name: '下沉', text: '绝望', charStart: 6, charEnd: 8, negated: true, hits: [2] });
  assert.equal(placeEffect({ ...line, highlight: '失望' }, { name: '下沉', text: '望' }).charStart, 3);
  assert.throws(() => placeEffect(line, { name: '下沉', text: '天堂' }), /不在这句歌词/);
  assert.throws(() => placeEffect(line, { name: '不存在', text: '绝望' }), /不存在/);
});

const oneLine = (effect, motion = '平静浮现') => ({ duration: 6, lines: [{ id: 'one', text: '下一站是不是天堂', start: 0, end: 5, highlight: '天堂', motion, effect }] });
test('configured effects are checked against the library, the lyric slice, beats and the motion', () => {
  const ok = { name: '天光', text: '天堂', charStart: 6, charEnd: 8, hits: [1, 2] };
  assert.deepEqual(normalizeConfig(oneLine(ok)).lines[0].effect, ok);
  assert.throws(() => normalizeConfig(oneLine({ ...ok, name: '闪电' })), /不存在，可选/);
  assert.throws(() => normalizeConfig(oneLine({ ...ok, text: '下一' })), /不一致/);
  assert.throws(() => normalizeConfig(oneLine({ ...ok, charEnd: 9 })), /范围无效/);
  assert.throws(() => normalizeConfig(oneLine({ ...ok, hits: [2, 1] })), /递增/);
  assert.throws(() => normalizeConfig(oneLine({ ...ok, hits: [6] })), /递增/);
  assert.throws(() => normalizeConfig(oneLine(ok, '飞升消失')), /不能与词效「天光」同用/);
});

const song = rows => ({ duration: rows.length * 5, analysis: { gentleness: .5, moods: ['温柔'], summary: 't' },
  lines: rows.map(([text, highlight], i) => ({ id: `l${i}`, text, highlight, start: i * 5, end: i * 5 + 5, motion: '平静浮现' })) });
const decide = (line, tier, effect, candidates = ['升起', '平静浮现']) =>
  ({ id: line.id, highlight: line.highlight, emotion: '坚定', candidates, intensity: .6, reason: '测试', tier, effect });

test('the song is tiered: calm lines keep a still motion, peaks earn effects first and avoided motions are skipped', () => {
  const c = song([['我在风中大声的唱', '大声'], ['我在风中轻轻的唱', '风中'], ['下一站是不是天堂', '天堂'], ['对爱我的人别紧张', '紧张'],
    ['我就是我自己的神', '神'], ['这一次为自己疯狂', '疯狂'], ['看到了我的翅膀', '翅膀'], ['你说被火烧过', '火烧']]);
  const map = { energy_phases: [{ start: 0, end: 10, energy: .2 }, { start: 10, end: 15, energy: .9 }, { start: 15, end: 40, energy: .2 }],
    events: [{ t: 11, drum: 'kick', energy: .5 }, { t: 11.05, drum: 'snare', energy: .5 }, { t: 13, drum: 'snare', energy: .5 }, { t: 14, drum: 'hihat', energy: .5 }] };
  const plan = ['lift:声波', 'lift:吹动', 'peak:天光', 'calm:颤抖', 'peak:神光', 'lift:狂舞', 'lift:羽毛', 'lift:火苗'];
  const decisions = c.lines.map((l, i) => {
    const [tier, effect] = plan[i].split(':');
    return decide(l, tier, effect, i === 2 ? ['飞升消失', '升起'] : i === 3 ? ['砸落', '升起'] : undefined);
  });
  const out = choreograph(c, decisions, map);
  assert.deepEqual(out.lines.filter(l => l.effect).map(l => l.id), ['l0', 'l2', 'l4'], 'three effects for eight lines, peaks first, then spread out');
  assert.deepEqual(out.lines[2].effect, { name: '天光', text: '天堂', charStart: 6, charEnd: 8, hits: [11, 13] });
  assert.notEqual(out.lines[2].motion, '飞升消失', 'the sticker would be left behind');
  assert.equal(out.lines[3].motion, '平静浮现');
  assert.equal(out.lines[3].effect, undefined, 'a calm line ranks last for the budget');
  assert.deepEqual(out.lines.map(l => l.plan.tier), plan.map(p => p.split(':')[0]));
  assert.ok(out.lines.filter(l => l.plan.tier === 'lift').every(l => ['升起', '平静浮现'].includes(l.motion)));
});

test('the same effect never repeats on neighbours and three effect lines never run together', () => {
  const c = song(Array.from({ length: 12 }, (_, i) => i % 2 ? ['大声的唱', '大声'] : ['我在风中', '风中']));
  const out = choreograph(c, c.lines.map((l, i) => decide(l, 'lift', i > 3 ? null : i % 2 ? '声波' : '吹动')), { energy_phases: [] });
  assert.deepEqual(out.lines.flatMap((l, i) => l.effect ? [i] : []), [0, 1, 3]);
  const same = song(Array.from({ length: 12 }, () => ['我在风中', '风中']));
  const once = choreograph(same, same.lines.map(l => decide(l, 'lift', '吹动')), { energy_phases: [] });
  assert.deepEqual(once.lines.flatMap((l, i) => l.effect ? [i] : []), [0, 4, 8], 'at most three uses of one effect, spread apart');
});

test('an effect the song lacks wins over a repeat, even as a line\'s second candidate', () => {
  const c = song(Array.from({ length: 10 }, () => ['我在风中大声的唱', '大声']));
  const out = choreograph(c, c.lines.map(l => decide(l, 'lift', '声波')), { energy_phases: [] });
  assert.deepEqual(out.lines.flatMap((l, i) => l.effect ? [`${i}${l.effect.name}`] : []), ['0声波', '4吹动', '8音符']);
});

test('a calm line stays plain: quiet motion and no word effect', () => {
  const c = song([['对爱我的人别紧张', '紧张'], ['我的固执很善良', '善良']]);
  const out = choreograph(c, c.lines.map(l => decide(l, 'calm', l.id === 'l0' ? '颤抖' : null, ['升起', '合拢'])), { energy_phases: [] });
  assert.deepEqual(out.lines.map(l => l.motion), ['平静浮现', '平静浮现']);
  assert.deepEqual(out.lines.map(l => l.effect), [undefined, undefined]);
});

const tiered = (c, plan) => new Map(c.lines.filter(l => !l.locked).map((l, i) => [l.id, { id: l.id, tier: plan(l, i)[0], effect: plan(l, i)[1] ?? null }]));
const featured = tiers => [...tiers.values()].filter(t => t.tier !== 'calm').map(t => t.id);
const energies = (c, values) => ({ energy_phases: c.lines.map((l, i) => ({ start: l.start, end: l.end, energy: values[i] })) });

test('at most a third of the song is featured: peaks first, then energy, spread apart', () => {
  const c = song(Array.from({ length: 12 }, (_, i) => [`第${i}句歌词`, '歌词']));
  const tiers = tiered(c, (l, i) => i === 4 ? ['peak'] : i === 11 ? ['calm', '吹动'] : ['lift']);
  capFeatured(c.lines, tiers, energies(c, [.2, .9, .8, .7, .3, .3, .3, .6, .3, .3, .3, .5]));
  assert.deepEqual(featured(tiers), ['l1', 'l2', 'l4', 'l7'], 'l7 is taken before l2, which sits next to l1');
  assert.equal(tiers.get('l4').tier, 'peak');
  assert.equal(tiers.get('l11').effect, null, 'a plain line never keeps a word effect');
});

test('a repeated lyric is featured together and locked featured lines use up the allowance', () => {
  const c = song([['我和我最后的倔强', '倔强'], ['握紧双手', '双手'], ['绝对不放', '不放'], ['我和我最后的倔强', '倔强'], ['下一站', '下一站'], ['是不是天堂', '天堂']]);
  const tiers = tiered(c, (l, i) => i === 0 ? ['peak'] : i === 3 || i === 5 ? ['lift'] : ['calm']);
  capFeatured(c.lines, tiers, energies(c, [.5, .5, .5, .5, .5, .7]));
  assert.deepEqual(featured(tiers), ['l0', 'l3']);
  c.lines[0].locked = true; c.lines[1].locked = true; c.lines[1].plan = { tier: 'calm' };
  const rest = tiered(c, (l, i) => ['lift']);
  capFeatured(c.lines, rest, energies(c, [.5, .5, .95, .5, .9, .5]));
  assert.deepEqual(featured(rest), ['l4'], 'one place is left and l2 sits next to the locked line');
});

test('hand-editing the word, motion or effect of a plain line makes it a featured line', () => {
  const map = { events: [] };
  const c = { duration: 10, lines: [{ id: 'one', text: '下一站是不是天堂', start: 0, end: 5, highlight: '天堂', motion: '平静浮现', plan: { tier: 'calm', reason: '铺垫' } }] };
  for (const patch of [{ highlight: '下一站' }, { motion: '升起' }, { effect: { name: '天光', text: '天堂' } }])
    assert.equal(editLine(c, 'one', patch, { map }).lines[0].plan.tier, 'lift', JSON.stringify(patch));
  for (const patch of [{ end: 6 }, { locked: true }, { highlight: '天堂' }])
    assert.equal(editLine(c, 'one', patch, { map }).lines[0].plan.tier, 'calm', JSON.stringify(patch));
});

test('locked effects count against neighbours and stay untouched', () => {
  const c = song([['我在风中', '风中'], ['我在风中', '风中'], ['我在风中', '风中'], ['我在风中', '风中']]);
  c.lines[1].locked = true; c.lines[1].effect = { name: '吹动', text: '风中', charStart: 2, charEnd: 4 };
  const out = choreograph(c, c.lines.filter(l => !l.locked).map(l => decide(l, 'lift', '吹动')), { energy_phases: [] });
  assert.deepEqual(out.lines[1], c.lines[1]);
  assert.deepEqual(out.lines.flatMap((l, i) => l.effect ? [i] : []), [1, 3]);
});

test('tier replies are complete and use only the line\'s own effect candidates', () => {
  const lines = [{ id: 'a', effects: [{ name: '神光', word: '神' }] }, { id: 'b', effects: [] }];
  assert.deepEqual(validateTiers({ lines: [{ id: 'a', tier: 'calm', effect: '神光' }, { id: 'b', tier: 'peak', effect: null }] }, lines),
    [{ id: 'a', tier: 'calm', effect: '神光' }, { id: 'b', tier: 'peak', effect: null }]);
  for (const bad of [[{ id: 'a', tier: 'peak', effect: '神光' }], [{ id: 'a', tier: 'loud', effect: null }, { id: 'b', tier: 'calm', effect: null }],
    [{ id: 'a', tier: 'lift', effect: '天光' }, { id: 'b', tier: 'calm', effect: null }], [{ id: 'a', tier: 'lift', effect: null }, { id: 'a', tier: 'calm', effect: null }]])
    assert.throws(() => validateTiers({ lines: bad }, lines));
});

test('editing sets, re-places and drops effects with the lyric', () => {
  const map = { events: [{ t: 3, drum: 'kick', energy: .5 }, { t: 7, drum: 'kick', energy: .5 }] };
  const c = { duration: 10, lines: [{ id: 'one', text: '下一站是不是天堂', start: 0, end: 5, highlight: '天堂', motion: '平静浮现' }] };
  const set = editLine(c, 'one', { effect: { name: '天光', text: '天堂' } }, { map });
  assert.deepEqual(set.lines[0].effect, { name: '天光', text: '天堂', charStart: 6, charEnd: 8, hits: [3] });
  assert.match(set.lines[0].plan.reason, /手动调整/);
  assert.deepEqual(editLine(set, 'one', { end: 8 }, { map }).lines[0].effect.hits, [3, 7], 'beats follow the new window');
  assert.equal(editLine(set, 'one', { text: '原来天堂这么远', highlight: '天堂' }, { map }).lines[0].effect.charStart, 2);
  assert.equal(editLine(set, 'one', { text: '下一站是远方', highlight: '远方' }, { map }).lines[0].effect, undefined);
  assert.equal(editLine(set, 'one', { effect: null }, { map }).lines[0].effect, undefined);
  assert.deepEqual(editLine(set, 'one', { locked: true, effect: set.lines[0].effect }, { map }).lines[0].effect, set.lines[0].effect);
  assert.throws(() => editLine(c, 'one', { effect: { name: '天光', text: '天空' } }, { map }), /不在这句歌词/);
  assert.throws(() => editLine(set, 'one', { motion: '飞升消失' }, { map }), /同用/);
});

test('kit shapes report their middle as the default pivot', async () => {
  const { kit } = await import('./effect-registry.mjs');
  assert.deepEqual(kit.poly([[0, 0], [10, 20]]).pivot, [5, 10]);
  assert.deepEqual(kit.circle(10, 20, 5).pivot, [10, 20]);
  assert.deepEqual(kit.star(30, 40, 10).pivot, [30, 40]);
  assert.deepEqual(kit.leaf(0, 0, 100, 20, 0).pivot, [50, 0]);
});
