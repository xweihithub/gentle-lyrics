import assert from 'node:assert/strict';
import { cpSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';
import test from 'node:test';
import { motions, normalizeConfig } from './lyrics-config.mjs';
import { backdrop, breath } from './background.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const font = 'assets/fonts/choices/ChoiceXiaolai.ttf';
const defaults = {
  duration: 11,
  lines: [
    { text: '我和我最后的倔强', start: 0, end: 4.35, highlight: '倔强', motion: '砸落' },
    { text: '握紧双手绝对不放', start: 4.35, end: 7.68, highlight: '不放', motion: '合拢' },
    { text: '下一站是不是天堂', start: 7.68, end: 11, highlight: '天堂', motion: '升起' },
  ],
};

function project(t, config) {
  const dir = mkdtempSync(join(tmpdir(), 'lyrics-config-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const sub of ['scripts', 'compositions', 'assets/fonts/choices']) mkdirSync(join(dir, sub), { recursive: true });
  for (const file of ['index.html', 'compositions/moonwords.html', font, 'assets/song-excerpt.m4a', 'scripts/lyrics-config.mjs']) copyFileSync(join(root, file), join(dir, file));
  if (existsSync(join(root, 'scripts/sync-lyrics.mjs'))) {
    copyFileSync(join(root, 'scripts/sync-lyrics.mjs'), join(dir, 'scripts/sync-lyrics.mjs'));
  }
  for (const sub of ['motions', 'effects', 'scripts/stages']) cpSync(join(root, sub), join(dir, sub), { recursive: true });
  for (const file of ['motion-registry.mjs', 'effect-registry.mjs', 'background.mjs', 'sea.mjs']) copyFileSync(join(root, 'scripts', file), join(dir, 'scripts', file));
  writeFileSync(join(dir, 'lyrics.config.json'), JSON.stringify(config));
  return {
    dir,
    run: () => spawnSync(process.execPath, [join(dir, 'scripts/sync-lyrics.mjs')], { encoding: 'utf8' }),
    read: file => readFileSync(join(dir, file), 'utf8'),
    write: (file, content) => writeFileSync(join(dir, file), content),
  };
}

const edited = edit => {
  const config = structuredClone(defaults);
  edit(config);
  return config;
};

function tag(html, id) {
  return html.match(new RegExp(`<[^>]+(?<![-\\w])id="${id}"[^>]*>`))[0];
}

const startOf = (html, id) => +tag(html, id).match(/data-start="([\d.]+)"/)[1];

function glyphs(html, id) {
  const verse = html.match(new RegExp(`<g id="${id}-verse"[^>]*>([\\s\\S]*?)</g>(?=<path|</svg>)`))[1];
  return [...verse.matchAll(new RegExp(`<g transform="translate\\(([\\d.]+),([\\d.]+)\\)"><g id="${id}-glyph-\\d+"[^>]*>[\\s\\S]*?</g></g>`, 'g'))]
    .map(([markup, x, y]) => ({
      markup, x: +x, y: +y,
      chars: [...markup.matchAll(/<text[^>]*>(.*?)<\/text>/g)].map(match => match[1]),
    }));
}

function load(html) {
  const script = html.match(/<script>([\s\S]*?)<\/script><\/template>/)[1];
  const dataset = id => Object.fromEntries([...tag(html, id).matchAll(/data-([\w-]+)="([^"]*)"/g)]
    .map(([, name, value]) => [name.replace(/-(\w)/g, (_, c) => c.toUpperCase()), value.replace(/&quot;/g, '"').replace(/&amp;/g, '&')]));
  const nodes = new Map();
  const node = name => {
    if (!nodes.has(name)) nodes.set(name, {
      name, opacity: 1, x: 0, y: 0, rotation: 0, scale: 1, scaleX: 1, scaleY: 1,
      filter: 'blur(0px)', attr: {}, strokeDasharray: 0, strokeDashoffset: 0,
      getAttribute(key) { return this.attr[key] ?? ''; },
      setAttribute(key, value) { this.attr[key] = value; },
      querySelector: selector => node(`${name} ${selector}`),
    });
    return nodes.get(name);
  };
  const stanzaIds = [...html.matchAll(/<div id="(\w+)" class="clip stanza"/g)].map(match => match[1]);
  const document = {
    querySelectorAll: selector => {
      if (selector === '.stanza') return stanzaIds.map(id => Object.assign(node(`#${id}`), { id, dataset: dataset(id) }));
      const id = selector.match(/^#(\w+) \.glyph$/)[1];
      return [...html.matchAll(new RegExp(`id="(${id}-glyph-\\d+)"[^>]*data-emphasis="(true|false)"`, 'g'))]
        .map(([, name, emphasis]) => Object.assign(node(name), { dataset: { emphasis } }));
    },
    getElementById: id => Object.assign(node(`#${id}`), { dataset: dataset(id) }),
  };
  const exports = {};
  const context = createContext({ exports, module: { exports }, console, setTimeout, clearTimeout });
  runInContext(readFileSync(join(root, 'assets/vendor/gsap.min.js'), 'utf8'), context);
  const gsap = exports.gsap;
  const scope = gsap.context(() => {});
  scope.selector = target => typeof target === 'string' ? [node(target)] : [target].flat();
  Object.assign(context, { gsap, document, window: {} });
  try {
    scope.add(() => runInContext(script, context));
    return { tl: context.window.__timelines.moonwords, node };
  } finally {
    gsap.ticker.sleep();
  }
}

function schedule(html) {
  const tweens = load(html).tl.getChildren();
  return target => tweens.filter(tween => tween.targets()[0].name === target)
    .map(tween => ({ at: tween.startTime(), from: tween.vars.startAt ?? {}, vars: tween.vars }));
}

function posed(html) {
  const { tl, node } = load(html);
  return (time, name) => {
    tl.seek(time);
    const { opacity, x, y, scaleX, scaleY, rotation } = node(name);
    return { opacity, x, y, scaleX, scaleY, rotation };
  };
}

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-3, `expected ${expected}, got ${actual}`);
const synced = (t, config) => {
  const fixture = project(t, config);
  const result = fixture.run();
  assert.equal(result.status, 0, result.stderr);
  const html = fixture.read('compositions/moonwords.html');
  return { html, of: schedule(html) };
};

// Em boxes around the baseline: 76px spans -66.9..9.1; 84px spans -73.9..10.1 and scales about -19.4.
const lineOne = (t, config = defaults) => {
  const fixture = project(t, config);
  const result = fixture.run();
  assert.equal(result.status, 0, result.stderr);
  const html = fixture.read('compositions/moonwords.html');
  const homes = glyphs(html, 'one').map(glyph => glyph.x);
  const at = posed(html);
  return { html, at, center: (time, k) => homes[k] + at(time, `one-glyph-${k}`).x };
};

test('倔强 slams down one character after another, squashes on impact and rebounds', t => {
  const { at } = lineOne(t);
  const rest = [6, 7].map(k => at(3.5, `one-glyph-${k}`));
  assert.equal(at(1.1, 'one-glyph-6').opacity, 0);
  assert.ok(rest[0].y - at(1.35, 'one-glyph-6').y > 250, 'falls from far above');
  const hit = at(1.53, 'one-glyph-6');
  assert.ok(hit.scaleY < hit.scaleX * .8, `squashed on impact: ${hit.scaleX} × ${hit.scaleY}`);
  assert.ok(rest[1].y - at(1.53, 'one-glyph-7').y > 250, '强 is still falling when 倔 lands');
  const rebound = at(1.74, 'one-glyph-6');
  assert.ok(rest[0].y - rebound.y > 10 && rebound.scaleY > rest[0].scaleY * 1.03, 'rebounds and stretches above its rest');
  for (const pose of rest) {
    near(pose.opacity, 1);
    near(pose.rotation, 0);
    near(pose.scaleX, pose.scaleY);
  }
});

test('the resting 倔强 is large and centered beneath the rest of the line', t => {
  const { at, center } = lineOne(t);
  const hero = [6, 7].map(k => at(3.5, `one-glyph-${k}`));
  const line = [0, 1, 2, 3, 4, 5].map(k => at(3.5, `one-glyph-${k}`));
  for (const pose of hero) assert.ok(pose.scaleX > 2 && pose.scaleY > 2, `hero scale ${pose.scaleX}`);
  near((center(3.5, 6) + center(3.5, 7)) / 2, 420);
  assert.ok(center(3.5, 7) - center(3.5, 6) >= 84 * hero[0].scaleX, 'hero characters do not overlap');
  for (const pose of line) {
    near(pose.scaleX, 1);
    near(pose.scaleY, 1);
    near(pose.y, line[0].y);
  }
  near([0, 1, 2, 3, 4, 5].reduce((sum, k) => sum + center(3.5, k), 0) / 6, 420);
  near(center(3.5, 1) - center(3.5, 0), 84);
  assert.ok(hero[0].y - 19.4 - 54.5 * hero[0].scaleY > line[0].y + 9.1, 'the ordinary words sit clear above the hero');
});

test('倔强 braces under the line above it and pushes it back up', t => {
  const { at } = lineOne(t);
  const rest = { top: at(2.3, 'one-glyph-3'), hero: at(2.3, 'one-glyph-6') };
  const pressed = { top: at(2.77, 'one-glyph-3'), hero: at(2.77, 'one-glyph-6') };
  assert.ok(pressed.top.y - rest.top.y > 10, 'the line above sinks onto the hero');
  assert.ok(pressed.hero.scaleY < pressed.hero.scaleX * .9, 'the hero compresses under it');
  const pushed = { top: at(2.97, 'one-glyph-3'), hero: at(2.97, 'one-glyph-6') };
  assert.ok(rest.top.y - pushed.top.y > 5, 'the line above is pushed back up');
  assert.ok(rest.hero.y - pushed.hero.y > 8 && pushed.hero.scaleY > pushed.hero.scaleX, 'the hero stands up into it');
  const settled = at(3.5, 'one-glyph-6');
  near(settled.y, rest.hero.y);
  near(settled.scaleY, rest.hero.scaleY);
});

test('a highlight at the start of line 1 slams first and the rest of the line lands beneath it', t => {
  const { at } = lineOne(t, edited(config => { config.lines[0].highlight = '我和'; }));
  const hero = at(3.5, 'one-glyph-0');
  const rest = at(3.5, 'one-glyph-2');
  assert.ok(hero.scaleX > 2, `hero scale ${hero.scaleX}`);
  near(rest.scaleX, 1);
  assert.ok(rest.y - 66.9 > hero.y - 19.4 + 29.4 * hero.scaleY, 'the rest of the line sits clear below the hero');
  assert.equal(at(1.7, 'one-glyph-2').opacity, 0, 'the rest of the line waits for the slam');
  near(at(3.5, 'one-glyph-7').opacity, 1);
});

test('a long highlight shrinks so the hero stays inside the title-safe area', t => {
  const { at, center } = lineOne(t, edited(config => { config.lines[0].highlight = '最后的倔强'; }));
  const scale = at(3.5, 'one-glyph-3').scaleX;
  assert.ok(scale > 1.5, `still emphasized at ${scale}`);
  const left = center(3.5, 3) - 42 * scale;
  const right = center(3.5, 7) + 42 * scale;
  assert.ok(left >= -12 && right <= 852, `hero spans ${left}..${right}`);
  for (let k = 4; k <= 7; k++) assert.ok(center(3.5, k) - center(3.5, k - 1) >= 84 * scale, `glyph ${k} overlaps`);
});

test('rebounding highlights stay clear of the ordinary row above them', t => {
  for (const highlight of ['倔强', '最后的倔强', '最后', '倔']) {
    const config = edited(config => { config.lines[0].highlight = highlight; });
    const { at } = lineOne(t, config);
    const first = config.lines[0].text.indexOf(highlight);
    const top = at(1.1, 'one-glyph-0').y + 9.1;
    const stagger = Math.min(.18, .45 / (highlight.length - 1));
    for (let j = 0; j < highlight.length; j++) {
      const hit = 1.5 + j * stagger;
      for (let frame = 0; frame <= 11; frame++) {
        const pose = at(hit + .06 + frame / 30, `one-glyph-${first + j}`);
        const heroTop = pose.y - 19.4 - 54.5 * pose.scaleY;
        assert.ok(heroTop >= top + 4, `${highlight} glyph ${j} crosses the row by ${top - heroTop}px`);
      }
    }
  }
});

test('the slam is fitted into a moved line-1 window', t => {
  const { at } = lineOne(t, edited(config => {
    Object.assign(config.lines[0], { start: 0, end: 5 });
    Object.assign(config.lines[1], { start: 5, end: 8 });
    Object.assign(config.lines[2], { start: 8, end: 11 });
  }));
  assert.equal(at(1.3, 'one-glyph-6').opacity, 0);
  const hit = at(1.76, 'one-glyph-6');
  assert.ok(hit.scaleY < hit.scaleX * .8, `squashed on the stretched impact: ${hit.scaleX} × ${hit.scaleY}`);
});

test('line 1 seeks to the same pose in any order and is gone before line 2', t => {
  const { html, at } = lineOne(t);
  const names = ['one-glyph-0', 'one-glyph-6', 'one-glyph-7', 'one-glyph-6 .solid', '#one-verse', '#one-flourish'];
  for (const time of [3, 1.53, 4, .5, 1.75, 2.85, 1.38]) {
    const fresh = posed(html);
    for (const name of names) {
      const jumped = at(time, name);
      for (const [key, value] of Object.entries(fresh(time, name))) near(jumped[key], value);
    }
  }
  for (let k = 0; k < 8; k++) assert.ok(at(4.33, `one-glyph-${k} .solid`).opacity < .02, `glyph ${k} still visible`);
  assert.ok(at(4.33, '#one-flourish').opacity < .02);
});

test('the first-line impact and the later lines keep their authored timing', t => {
  const { of } = synced(t, defaults);
  near(of('one-glyph-0')[0].at, .14);
  near(of('one-glyph-0')[0].vars.duration, .5);
  near(of('#one-flourish')[0].at, 1.68);
  assert.equal(of('#one-flourish')[0].from.strokeDasharray, 165);
  near(of('two-glyph-6')[2].at, 5.68);
  near(of('two-glyph-0')[1].at, 5);
  near(of('two-glyph-7')[1].at, 5.08);
  near(of('three-glyph-0 .solid')[0].at, 10.62);
  near(of('#bd-bright')[2].at, 4.95);
  near(of('#bd-bright')[2].vars.duration, 6.05);
  near(of('#landscape-camera')[0].vars.duration, 10.99);
  near(of('.identity')[0].at, 10.6);
});

test('moved lines stretch or squeeze their animation into the new window', t => {
  const { of } = synced(t, edited(config => {
    Object.assign(config.lines[0], { start: 0, end: 5 });
    Object.assign(config.lines[1], { start: 5, end: 8 });
    Object.assign(config.lines[2], { start: 8, end: 11 });
  }));
  near(of('one-glyph-0')[0].at, .16092);
  near(of('#one-flourish')[0].at, 1.93103);
  near(of('two-glyph-0')[0].at, 5);
  near(of('two-glyph-0')[0].vars.duration, .58559);
  near(of('two-glyph-6')[2].at, 6.1982);
  near(of('three-glyph-0 .solid')[0].at, 10.65663);
  near(of('#bd-bright')[1].vars.duration, 4.95);
  near(of('#bd-bright')[2].at, 4.95);
});

test('a shorter video ends its camera move and title fade with the video', t => {
  const { of } = synced(t, edited(config => {
    config.duration = 10;
    Object.assign(config.lines[2], { end: 10 });
  }));
  near(of('#landscape-camera')[0].vars.duration, 9.99);
  near(of('.identity')[0].at, 9.6);
});

test('the emphasis motion of each template follows the configured highlight', t => {
  const { of } = synced(t, edited(config => {
    config.lines[1].highlight = '握紧';
    config.lines[2].highlight = '下一';
  }));
  assert.equal(of('two-glyph-0').length, 4);
  assert.equal(of('two-glyph-7').length, 2);
  assert.equal(of('three-glyph-0')[1].vars.y, -38);
  assert.equal(of('three-glyph-7')[1].vars.y, -27);
});

test('each line is animated by its own motion, whatever slot it sits in', t => {
  const { html, of } = synced(t, edited(config => {
    config.lines[0].motion = '升起';
    config.lines[2].motion = '砸落';
  }));
  assert.match(tag(html, 'one'), /data-motion="升起"/);
  assert.match(tag(html, 'three'), /data-motion="砸落"/);
  assert.equal(html.includes('one-flourish'), false, 'the rising template draws no underline');
  assert.equal(html.includes('two-flourish'), false, 'the converge template draws no underline');
  assert.equal(html.includes('two-liquid'), false, 'the converge template has no liquid filter');
  assert.match(tag(html, 'three-verse'), /filter="url\(#three-liquid\)"/);
  assert.match(tag(html, 'three-flourish'), /data-length=/);
  near(of('three-glyph-0')[0].at, startOf(html, 'three') + .14 * (3.32 / 4.35));
  near(of('two-glyph-0')[0].at, startOf(html, 'two'));
  near(of('one-glyph-0')[0].at, startOf(html, 'one'));
  assert.equal(of('one-glyph-0 .ghost:not(.ghost-far)')[0].vars.opacity, .58, 'the rising template breathes through ghost layers');
});

test('the slam keeps its authored choreography inside any window', t => {
  const { at } = lineOne(t, edited(config => {
    Object.assign(config.lines[0], { motion: '合拢' });
    Object.assign(config.lines[2], { motion: '砸落' });
  }));
  const pose = (reference, name) => at(7.68 + reference * (3.32 / 4.35), name);
  const rest = pose(3.5, 'three-glyph-6');
  assert.ok(rest.y - pose(1.35, 'three-glyph-6').y > 250, 'the slam falls from far above');
  const hit = pose(1.53, 'three-glyph-6');
  assert.ok(hit.scaleY < hit.scaleX * .8, `squashed on impact: ${hit.scaleX} × ${hit.scaleY}`);
  const rebound = pose(1.74, 'three-glyph-6');
  assert.ok(rest.y - rebound.y > 10 && rebound.scaleY > rest.scaleY * 1.03, 'rebounds and stretches above its rest');
  near(pose(1.1, 'three-glyph-6').opacity, 0);
});

test('a motion stretched into a longer window keeps its relative beats', t => {
  const { of } = synced(t, edited(config => {
    Object.assign(config.lines[0], { start: 0, end: 6, motion: '升起' });
    Object.assign(config.lines[1], { start: 6, end: 8.5, motion: '合拢' });
    Object.assign(config.lines[2], { start: 8.5, end: 11, motion: '砸落' });
  }));
  near(of('one-glyph-0 .solid')[0].at, 2.94 * (6 / 3.32));
  near(of('two-glyph-6')[2].at, 6 + 1.33 * (2.5 / 3.33));
  near(of('#three-flourish')[0].at, 8.5 + 1.68 * (2.5 / 4.35));
});

test('the underline follows the highlighted characters of its own line', t => {
  const { html, of } = synced(t, edited(config => { config.lines[0].highlight = '后的倔强'; }));
  assert.equal(of('#one-flourish')[0].from.strokeDasharray, 338.25);
  assert.match(tag(html, 'one-flourish'), /d="M422 193 Q586 201 750 192"/);
});

test('odd-length closing lines still split into two converging halves', t => {
  const { of } = synced(t, edited(config => Object.assign(config.lines[1], { text: '握紧手', highlight: '手' })));
  assert.deepEqual(['two-glyph-0', 'two-glyph-1', 'two-glyph-2'].map(id => of(id)[0].from.x), [-80, -80, 80]);
});

test('changed boundaries update every lyric clip and the full-video duration', t => {
  const fixture = project(t, edited(config => {
    config.duration = 10;
    Object.assign(config.lines[0], { start: 0.5, end: 4 });
    Object.assign(config.lines[1], { start: 4, end: 7 });
    Object.assign(config.lines[2], { start: 7, end: 10 });
  }));
  const result = fixture.run();
  assert.equal(result.status, 0, result.stderr);
  const scene = fixture.read('compositions/moonwords.html');
  assert.match(tag(scene, 'one'), /data-start="0.5" data-duration="3.5"/);
  assert.match(tag(scene, 'two'), /data-start="4" data-duration="3"/);
  assert.match(tag(scene, 'three'), /data-start="7" data-duration="3"/);
  assert.match(tag(scene, 'lake-environment'), /data-duration="10"/);
  for (const id of ['root', 'moonwords', 'song']) assert.match(tag(fixture.read('index.html'), id), /data-duration="10"/);
});

test('float subtraction is written as the intended two-decimal clip length', t => {
  const fixture = project(t, defaults);
  assert.equal(fixture.run().status, 0);
  const scene = fixture.read('compositions/moonwords.html');
  assert.match(tag(scene, 'two'), /data-duration="3.33"/);
  assert.match(tag(scene, 'three'), /data-duration="3.32"/);
});

test('new text replaces all three copies of each glyph and moves emphasis to the configured word', t => {
  const fixture = project(t, edited(config => Object.assign(config.lines[1], { text: '我和我最后的天堂', highlight: '我和' })));
  const result = fixture.run();
  assert.equal(result.status, 0, result.stderr);
  const line = glyphs(fixture.read('compositions/moonwords.html'), 'two');
  assert.deepEqual(line.map(glyph => glyph.chars), [...'我和我最后的天堂'].map(char => [char, char, char]));
  assert.deepEqual(line.map(glyph => /data-emphasis="true"/.test(glyph.markup)), [true, true, false, false, false, false, false, false]);
  assert.match(line[0].markup, /fill="var\(--accent,#FFD17C\)"><text text-anchor="middle" font-size="84">/);
  assert.match(line[7].markup, /fill="var\(--ink,#FFF7E7\)"><text text-anchor="middle" font-size="76">/);
});

test('the default lyrics keep the original glyph positions', t => {
  const fixture = project(t, defaults);
  assert.equal(fixture.run().status, 0);
  const scene = fixture.read('compositions/moonwords.html');
  const xs = [126, 210, 294, 378, 462, 546, 630, 714];
  assert.deepEqual(glyphs(scene, 'one').map(({ x, y }) => [x, y]), xs.map(x => [x, 166]));
  assert.deepEqual(glyphs(scene, 'three').map(({ x, y }) => [x, y]),
    [[126, 172], [210, 171], [294, 169], [378, 167], [462, 165], [546, 163], [630, 160], [714, 158]]);
});

test('shorter lines stay centered and the rising baseline comes from the motion', t => {
  const fixture = project(t, edited(config => {
    Object.assign(config.lines[0], { text: '我和', highlight: '和', motion: '合拢' });
    Object.assign(config.lines[1], { text: '天堂', highlight: '天堂', motion: '升起' });
  }));
  assert.equal(fixture.run().status, 0);
  const scene = fixture.read('compositions/moonwords.html');
  assert.deepEqual(glyphs(scene, 'one').map(({ x, y }) => [x, y]), [[378, 166], [462, 166]]);
  assert.deepEqual(glyphs(scene, 'two').map(({ x, y }) => [x, y]), [[378, 172], [462, 158]]);
});

test('the opening underline follows the highlighted characters', t => {
  const fixture = project(t, edited(config => { config.lines[0].highlight = '我和'; }));
  assert.equal(fixture.run().status, 0);
  assert.match(tag(fixture.read('compositions/moonwords.html'), 'one-flourish'), /d="M86 193 Q166 201 246 192"[^>]*data-length="165"/);
});

test('HTML-sensitive lyric characters are written as text, not markup', t => {
  const fixture = project(t, edited(config => Object.assign(config.lines[0], { text: '<我>&', highlight: '&' })));
  assert.equal(fixture.run().status, 0);
  assert.deepEqual(glyphs(fixture.read('compositions/moonwords.html'), 'one').map(glyph => glyph.chars[2]), ['&lt;', '我', '&gt;', '&amp;']);
});

test('characters missing from the bundled lyric font are reported without blocking the sync', t => {
  const fixture = project(t, edited(config => Object.assign(config.lines[0], { text: '我和你', highlight: '你' })));
  const result = fixture.run();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /你/);
  assert.doesNotMatch(result.stderr, /我|和/);
});

test('timing attributes removed from the HTML are written back', t => {
  const fixture = project(t, defaults);
  const strip = (file, id) => fixture.write(file, fixture.read(file).replace(new RegExp(`(id="${id}"[^>]*?) data-duration="[^"]*"`), '$1'));
  strip('compositions/moonwords.html', 'one');
  strip('index.html', 'song');
  const result = fixture.run();
  assert.equal(result.status, 0, result.stderr);
  assert.match(tag(fixture.read('compositions/moonwords.html'), 'one'), /data-duration="4.35"/);
  assert.match(tag(fixture.read('index.html'), 'song'), /data-duration="11"/);
});

test('a failed write leaves both compositions unchanged', t => {
  const fixture = project(t, edited(config => {
    config.duration = 10;
    config.lines[2].end = 10;
  }));
  const scene = fixture.read('compositions/moonwords.html');
  const index = fixture.read('index.html');
  mkdirSync(join(fixture.dir, 'index.html.tmp'));
  const result = fixture.run();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /写入失败/);
  assert.equal(fixture.read('compositions/moonwords.html'), scene);
  assert.equal(fixture.read('index.html'), index);
  assert.equal(existsSync(join(fixture.dir, 'compositions/moonwords.html.tmp')), false);
});

const invalid = [
  ['overlapping lines', config => { config.lines[1].start = 4; }, /重叠/],
  ['end before start', config => { config.lines[0].end = 0; }, /结束/],
  ['line past the video', config => { config.lines[2].end = 11.5; }, /总时长/],
  ['missing highlight', config => { config.lines[0].highlight = '天堂'; }, /强调/],
  ['too many characters', config => { config.lines[0].text = '一二三四五六七八九十一'; config.lines[0].highlight = '一'; }, /10/],
  ['empty line list', config => { config.lines = []; }, /至少.*一句/],
  ['null line', config => { config.lines[0] = null; }, /第 1 句.*对象/],
  ['sub-frame line', config => { config.lines[0].end = 0.0004; }, /至少.*0\.034/],
  ['video shorter than its fade', config => {
    config.duration = 0.3;
    config.lines.forEach((line, i) => Object.assign(line, { start: i / 10, end: (i + 1) / 10 }));
  }, /总时长.*0\.4/],
  ['unrepresentable milliseconds', config => { config.duration = 1e308; }, /毫秒精度/],
  ['blank text', config => Object.assign(config.lines[0], { text: '   ', highlight: ' ' }), /空白/],
  ['half-character highlight', config => Object.assign(config.lines[0], { text: '我😀', highlight: '\ud83d' }), /强调/],
  ['unknown motion', config => { config.lines[1].motion = '漂浮'; }, /漂浮.*砸落.*合拢.*升起/],
  ['missing motion', config => { delete config.lines[2].motion; }, /motion.*砸落/],
  ['duplicate id', config => { config.lines[0].id = 'two'; }, /id.*重复/],
  ['unsafe id', config => { config.lines[0].id = 'x" onclick="bad'; }, /id/],
  ['reserved id', config => { config.lines[0].id = 'root'; }, /保留/],
  ['missing audio', config => { config.audio = { src: 'assets/missing.wav' }; }, /音频文件无法读取/],
  ['outside audio', config => { config.audio = { src: 'assets/../../outside.wav' }; }, /本地文件路径/],
  ['remote audio', config => { config.audio = { src: 'https://example.org/song.mp3' }; }, /本地文件路径/],
  ['negative source offset', config => { config.audio = { src: 'assets/song-excerpt.m4a', sourceStart: -1 }; }, /sourceStart/],
  ['audio shorter than requested', config => { config.audio = { src: 'assets/song-excerpt.m4a', sourceStart: 2 }; }, /超出可用长度/],
  ['audio past video', config => { config.audio = { src: 'assets/song-excerpt.m4a', start: 1, duration: 11 }; }, /不能超出/],
  ['invalid audio volume', config => { config.audio = { src: 'assets/song-excerpt.m4a', volume: -1 }; }, /volume/],
  ['unknown section', config => { config.lines[0].sectionId = 'verse_missing'; }, /不存在的段落/],
  ['invalid planned intensity', config => { config.lines[0].plan = { intensity: 2 }; }, /intensity/],
  ['planned accent outside line', config => { config.lines[0].plan = { accentAt: 5 }; }, /accentAt/],
  ['word text disagrees with span', config => { config.lines[0].words = [{ text: '倔强', charStart: 0, charEnd: 2, start: 1, end: 2 }]; }, /字符范围不一致/],
  ['word time outside line', config => { config.lines[0].words = [{ text: '倔强', charStart: 6, charEnd: 8, start: 4, end: 5 }]; }, /总时长/],
  ['unsupported schema', config => { config.schemaVersion = 9; }, /schemaVersion/],
];

for (const [name, edit, message] of invalid) {
  test(`invalid config (${name}) fails before any composition is written`, t => {
    const fixture = project(t, edited(edit));
    const scene = fixture.read('compositions/moonwords.html');
    const index = fixture.read('index.html');
    const result = fixture.run();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, message);
    assert.equal(fixture.read('compositions/moonwords.html'), scene);
    assert.equal(fixture.read('index.html'), index);
  });
}

for (const count of [1, 2, 4, 80]) {
  test(`${count} lyric lines generate and build a seekable timeline`, t => {
    const config = edited(config => {
      config.lines = Array.from({ length: count }, (_, i) => ({
        ...defaults.lines[i % 3], id: `verse_${i + 1}`,
        start: i * 11 / count, end: (i + 1) * 11 / count,
      }));
    });
    const { html, of } = synced(t, config);
    assert.equal([...html.matchAll(/class="clip stanza"/g)].length, count);
    assert.ok(of(`verse_${count}-glyph-0`).length > 0);
    assert.equal(html.includes('id="one"'), false, 'old generated slots are removed');
    const at = posed(html);
    const last = config.lines.at(-1);
    assert.ok(at(last.start + (last.end - last.start) * .7, `${last.id}-glyph-0`).opacity > .9);
    assert.ok(Number.isFinite(at(.5, '#bd-bright').opacity));
  });
}

test('repeated motions use distinct filters and targets in every line', t => {
  for (const motion of ['砸落', '合拢', '升起']) {
    const config = edited(config => { config.lines.forEach(line => { line.motion = motion; }); });
    const { html, of } = synced(t, config);
    for (const id of ['one', 'two', 'three']) {
      assert.ok(of(`${id}-glyph-0`).length > 0);
      assert.equal(html.includes(`id="${id}-liquid"`), motion === '砸落');
      assert.equal(html.includes(`id="${id}-flourish"`), motion === '砸落');
    }
  }
});

test('adding, deleting and reordering lines keeps explicit ids and leaves no stale clips', t => {
  const config = edited(config => { config.lines.forEach((line, i) => { line.id = `verse_${i}`; }); });
  const fixture = project(t, config);
  assert.equal(fixture.run().status, 0);
  config.lines = [{ ...config.lines[2], start: 1, end: 4 }];
  fixture.write('lyrics.config.json', JSON.stringify(config));
  assert.equal(fixture.run().status, 0);
  const html = fixture.read('compositions/moonwords.html');
  assert.match(tag(html, 'verse_2'), /data-start="1" data-duration="3"/);
  assert.equal(html.includes('id="verse_0"'), false);
  assert.equal(html.includes('id="verse_1"'), false);
  const before = html;
  assert.equal(fixture.run().status, 0);
  assert.equal(fixture.read('compositions/moonwords.html'), before, 'sync is idempotent');
});

// A real WAV fixture exercises ffprobe without depending on a second song download.
function wav(seconds = 4) {
  const samples = seconds * 8000, data = Buffer.alloc(44 + samples * 2);
  data.write('RIFF'); data.writeUInt32LE(data.length - 8, 4); data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(8000, 24); data.writeUInt32LE(16000, 28);
  data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34); data.write('data', 36);
  data.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i++) data.writeInt16LE(Math.round(1000 * Math.sin(i * 2 * Math.PI * 220 / 8000)), 44 + i * 2);
  return data;
}

test('replacement audio supports local filenames, trimming, timeline offset and volume', t => {
  const config = edited(config => {
    config.audio = { src: 'assets/另一首 $& "歌".wav', sourceStart: 1, start: 2, duration: 2, volume: .5 };
    config.song = { title: '<新歌>&', artist: '新歌手' };
  });
  const fixture = project(t, config);
  fixture.write(config.audio.src, wav());
  const result = fixture.run();
  assert.equal(result.status, 0, result.stderr);
  const audio = tag(fixture.read('index.html'), 'song');
  assert.match(audio, /src="assets\/另一首 \$&amp; &quot;歌&quot;\.wav"/);
  for (const [attr, value] of [['start', 2], ['duration', 2], ['media-start', 1], ['volume', .5]]) assert.ok(audio.includes(`data-${attr}="${value}"`));
  assert.match(fixture.read('compositions/moonwords.html'), /id="song-title">&lt;新歌&gt;&amp;<\/span>/);
  assert.match(fixture.read('compositions/moonwords.html'), /id="song-artist" class="artist">新歌手<\/div>/);
});

test('an unreadable audio file fails before either composition changes', t => {
  const fixture = project(t, edited(config => { config.audio = { src: 'assets/bad.wav' }; }));
  fixture.write('assets/bad.wav', 'not audio');
  const before = ['index.html', 'compositions/moonwords.html'].map(fixture.read);
  const result = fixture.run();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /音频无法解析/);
  assert.deepEqual(['index.html', 'compositions/moonwords.html'].map(fixture.read), before);
});

test('omitted audio length follows the video while preserving a deliberate audio delay', t => {
  const { audio } = normalizeConfig(edited(config => {
    config.audio = { src: 'assets/song-excerpt.m4a', start: 2 };
  }));
  assert.equal(audio.duration, 9);
});

test('section-aware staging reads planning data without changing manual motion clocks', t => {
  const config = JSON.parse(readFileSync(join(root, 'examples/arrangement.config.json'), 'utf8'));
  const normalized = normalizeConfig(config);
  assert.deepEqual(normalized.lines[0].plan, config.lines[0].plan);
  assert.deepEqual(normalized.lines[0].words, config.lines[0].words);
  assert.deepEqual(normalized.sections, config.sections);
  const fixture = project(t, config);
  const original = fixture.read('lyrics.config.json');
  assert.equal(fixture.run().status, 0);
  const planned = fixture.read('compositions/moonwords.html');
  assert.equal(fixture.read('lyrics.config.json'), original, 'sync never overwrites planning data');
  fixture.write('lyrics.config.json', JSON.stringify(defaults));
  assert.equal(fixture.run().status, 0);
  const plain = fixture.read('compositions/moonwords.html');
  assert.match(tag(planned,'two'), /data-entrance="refrain"/);
  assert.match(tag(plain,'two'), /data-entrance="drift"/);
  const timing=html=>Array.from(schedule(html)('two-glyph-6'), t=>[t.at,t.vars.duration]);
  assert.deepEqual(timing(planned),timing(plain));
  fixture.write('lyrics.config.json',JSON.stringify({...defaults, sections:config.sections}));
  assert.equal(fixture.run().status,0);
  assert.equal(fixture.read('compositions/moonwords.html'),planned);
});

test('section references, chronology and word ranges are checked', () => {
  const config = JSON.parse(readFileSync(join(root, 'examples/arrangement.config.json'), 'utf8'));
  const broken = edit => { const value = structuredClone(config); edit(value); return value; };
  assert.throws(() => normalizeConfig(broken(c => { c.sections[0].end = 2; })), /所属段落/);
  assert.throws(() => normalizeConfig(broken(c => { c.sections.push({ ...c.sections[0], id: 'overlap' }); })), /重叠/);
  assert.throws(() => normalizeConfig(broken(c => { c.lines[0].words.push({ ...c.lines[0].words[0] }); })), /重叠/);
});

function motionSample(t, motion) {
  const config = { duration: 4.6, lines: [{ ...defaults.lines[0], motion, end: 4.6 }] };
  const { html, of } = synced(t, config);
  return { html, of, at: posed(html) };
}

test('the public catalog, configuration schema and runtime support the same nine motions', () => {
  const catalog = JSON.parse(readFileSync(join(root, 'motions.catalog.json'), 'utf8'));
  const schema = JSON.parse(readFileSync(join(root, 'lyrics.schema.json'), 'utf8'));
  assert.equal(catalog.length, 9);
  assert.deepEqual(catalog.map(item => item.name).sort(), Object.keys(motions).sort());
  assert.deepEqual(schema.$defs.line.properties.motion.enum.slice().sort(), Object.keys(motions).sort());
});

for (const motion of ['平静浮现', '飘散', '坠落', '心跳', '远去', '飞升消失']) {
  test(`${motion} is readable during its hold and identical under out-of-order seeking`, t => {
    const { html, at } = motionSample(t, motion);
    near(at(1.1, 'one-glyph-0').opacity, 1);
    near(at(1.1, 'one-glyph-6').opacity, 1);
    const names = ['one-glyph-0', 'one-glyph-6', 'one-glyph-6 .solid'];
    if (motion === '远去') names.push('#one-verse');
    if (motion === '飘散') names.push('#one-fragment-6-12');
    for (const time of [4.57, 3.4, .1, 1.55, 4.1, .7, 2.9]) {
      const fresh = posed(html);
      for (const name of names) {
        const actual = at(time, name);
        for (const [key, expected] of Object.entries(fresh(time, name))) near(actual[key], expected);
      }
    }
    if (motion === '远去') near(at(4.58, '#one-verse').opacity, 0);
    else near(at(4.58, 'one-glyph-6 .solid').opacity, 0);
  });
}

test('quiet emergence stays still through the reading hold', t => {
  const { at } = motionSample(t, '平静浮现');
  for (const time of [1.1, 2.2, 3.8]) {
    const pose = at(time, 'one-glyph-6');
    near(pose.y, 0); near(pose.scaleX, 1); near(pose.scaleY, 1);
  }
  assert.ok(at(.3, 'one-glyph-6').y > 0 && at(.3, 'one-glyph-6').y < 8);
});

test('scatter replaces real glyphs with clipped fragments and clears every fragment at the end', t => {
  const { html, at } = motionSample(t, '飘散');
  assert.equal([...html.matchAll(/class="fragment"/g)].length, 8 * 35);
  assert.equal([...html.matchAll(/<clipPath /g)].length, 35);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.match(html, /clip-path="url\(#one-cell-12\)"/);
  near(at(2.7, 'one-glyph-6 .solid').opacity, 1);
  near(at(3.45, 'one-glyph-6 .solid').opacity, 0);
  const flying = at(3.45, '#one-fragment-6-12');
  assert.ok(flying.opacity > 0 && flying.x > 0 && flying.y < 0, 'glyph material drifts up and right');
  for (let k = 0; k < 8; k++) for (let j = 0; j < 35; j++) {
    near(at(4.58, `#one-fragment-${k}-${j}`).opacity, 0);
    near(at(.2, `#one-fragment-${k}-${j}`).opacity, 0);
  }
});

test('falling glyphs stretch downward in a wave, without an impact rebound', t => {
  const { at } = motionSample(t, '坠落');
  assert.ok(at(3.6, 'one-glyph-0').y > at(3.6, 'one-glyph-7').y);
  const early = at(3.4, 'one-glyph-6'), later = at(3.8, 'one-glyph-6');
  assert.ok(later.y > early.y && later.scaleY > early.scaleY);
});

test('heartbeat gives the highlight two unequal pulses and leaves ordinary words still', t => {
  const { at } = motionSample(t, '心跳');
  const first = at(1.57, 'one-glyph-6'), second = at(1.85, 'one-glyph-6');
  assert.ok(first.scaleY > second.scaleY && second.scaleY > 1.1);
  near(at(1.57, 'one-glyph-0').scaleY, 1);
  near(at(2.4, 'one-glyph-6').scaleY, 1);
});

test('receding text shrinks as one intact line towards the distance', t => {
  const { of, at } = motionSample(t, '远去');
  assert.equal(of('#one-verse')[0].vars.scale, .28);
  assert.ok(at(4.3, '#one-verse').y < at(3.4, '#one-verse').y);
  assert.ok(at(4.3, '#one-verse').opacity < at(3.4, '#one-verse').opacity);
  near(at(3.4, 'one-glyph-0').x, at(3.4, 'one-glyph-7').x);
});

test('ascending highlight rises continuously as a word, fades aloft and clears its trails', t => {
  const { html } = synced(t, edited(config => { config.lines[2].motion = '飞升消失'; }));
  const at = posed(html);
  near(at(8.9, 'three-glyph-6').y, 0);
  near(at(8.9, 'three-glyph-6 .solid').opacity, 1);
  let previousY = 0;
  for (const time of [9.2, 9.6, 10, 10.4, 10.7]) {
    const hero = at(time, 'three-glyph-6');
    assert.ok(hero.y < previousY, 'the word must keep rising without a bounce back');
    near(at(time, 'three-glyph-7').y, hero.y);
    near(at(time, 'three-glyph-0').y, 0);
    previousY = hero.y;
  }
  assert.ok(at(10.4, 'three-glyph-6').y < -190, 'ascent is visibly larger than a float');
  assert.ok(at(10.4, 'three-glyph-6 .solid').opacity > .2, 'the climb remains visible');
  for (const name of ['three-glyph-6 .solid', 'three-glyph-6 .ghost:not(.ghost-far)', 'three-glyph-6 .ghost-far', 'three-glyph-0 .solid']) {
    near(at(10.9, name).opacity, 0);
  }
  const reduced = synced(t, edited(config => {
    config.lines[2].motion = '飞升消失'; config.lines[2].motionParams = { intensity: .5 };
  }));
  near(posed(reduced.html)(10.4, 'three-glyph-6').y, at(10.4, 'three-glyph-6').y / 2);
});

test('all new motions work in later slots and follow the configured highlight and time window', t => {
  for (const motion of ['平静浮现', '飘散', '坠落', '心跳', '远去', '飞升消失']) {
    const { html, of } = synced(t, edited(config => {
      config.lines[2].motion = motion;
      config.lines[2].highlight = '下一';
    }));
    const pose = posed(html);
    near(pose(8.6, 'three-glyph-0').opacity, 1);
    assert.ok(of('three-glyph-0')[0].at >= 7.68);
    if (motion === '飘散') assert.match(html, /id="three-fragment-0-0"/);
    if (motion === '心跳') {
      assert.ok(of('three-glyph-0').length > of('three-glyph-7').length);
    }
  }
});

test('opt-in accent timing places the heartbeat peak at the aligned word', t => {
  const config=edited(c=>{c.lines=[{...c.lines[0],text:'心动只在一瞬间',highlight:'心动',motion:'心跳',start:0,end:4.6,motionParams:{accentAt:2.1,intensity:.5}}];c.duration=4.6;});
  const {html,of}=synced(t,config);
  const beats=of('one-glyph-0').filter(x=>x.vars.scaleY===1.115);
  assert.ok(beats.some(x=>Math.abs(x.at+x.vars.duration-2.1)<1e-6));
  assert.match(html,/data-motion-params=/);
});

test('configured low intensity reduces motion while preserving text visibility', t => {
  const config=edited(c=>{c.lines=[{...c.lines[0],motion:'平静浮现',end:4.6,motionParams:{intensity:.25}}];c.duration=4.6;});
  const {html,of}=synced(t,config);assert.equal(of('one-glyph-0')[0].from.y,2);
  assert.equal(posed(html)(2,'one-glyph-0').opacity,1);
});

test('forced-aligned rise peaks on the highlighted syllable after its glyph stagger', t => {
  const config=edited(c=>{c.lines=[{...c.lines[2],id:'one',start:0,end:10,accentSource:'alignment',motionParams:{accentAt:8,intensity:1}}];c.duration=10;});
  const {html,of}=synced(t,config),pose=posed(html);
  const lift=of('one-glyph-6').find(x=>x.vars.y===-38);
  near(lift.at+lift.vars.duration,8);near(lift.vars.duration,.35);
  near(pose(8,'one-glyph-6').y,-38);
  near(pose(1.2,'one-glyph-6').opacity,1);
});

test('custom close controls retain their own squeeze peak when aligned', t => {
  const config=edited(c=>{c.lines=[{...c.lines[1],id:'one',start:0,end:6,accentSource:'alignment',motionParams:{accentAt:4,closeSpread:.7,closeSqueeze:.6,intensity:1}}];c.duration=6;});
  const {html,of}=synced(t,config);
  const squeeze=of('one-glyph-6').find(x=>x.vars.y===-5);
  near(squeeze.at+squeeze.vars.duration,4);near(squeeze.vars.duration,.32);
  near(posed(html)(4,'one-glyph-6').scaleY,1.21);
});

test('a sentence-initial grasp remains readable and peaks within the reserved entrance', t => {
  const config=edited(c=>{c.lines=[{...c.lines[1],id:'one',start:0,end:3.5,highlight:'握紧',accentSource:'alignment',motionParams:{accentAt:.3,intensity:.5}}];c.duration=3.5;});
  const {html,of}=synced(t,config),pose=posed(html);
  const grasp=of('one-glyph-0').find(x=>x.vars.y===-7.5);
  near(grasp.at+grasp.vars.duration,.3);near(pose(.3,'one-glyph-0').y,-7.5);
  for(let i=0;i<8;i++)near(pose(.3,`one-glyph-${i}`).opacity,1);
});

test('explicit refrain beats use the aligned clock and remain deterministic on seek', t => {
  const config=edited(c=>{c.lines=[{...c.lines[2],id:'one',start:0,end:3.4,text:'啦啦啦啦',highlight:'啦啦',accentSource:'beat',motionParams:{accentAt:1.147,intensity:.5}}];c.duration=3.4;});
  const {html,of}=synced(t,config);assert.match(html,/data-word-aligned="true"/);
  const lift=of('one-glyph-0').find(x=>x.vars.y===-19);near(lift.at+lift.vars.duration,1.147);
  const pose=posed(html),a=pose(1.147,'one-glyph-0');pose(.1,'one-glyph-0');assert.deepEqual(pose(1.147,'one-glyph-0'),a);
});

test('zero intensity removes travel and deformation for every supported template',t=>{
  for(const motion of ['平静浮现','合拢','升起','飘散','坠落','心跳','远去','飞升消失']){
    const config=edited(c=>{c.lines=[{...c.lines[0],motion,end:4.6,motionParams:{intensity:0}}];c.duration=4.6;});
    const {html}=synced(t,config),pose=posed(html)(2,'one-glyph-6');
    near(pose.x,0);near(pose.y,0);near(pose.scaleX,1);near(pose.scaleY,1);near(pose.rotation,0);
  }
});

test('karaoke dyes each glyph at its sung time and missing characters share the gap', t => {
  const words = [['我', 0, .5, .8], ['和', 1, .8, 1.1], ['我', 2, 1.2, 1.5], ['倔强', 6, 3, 3.6]]
    .map(([text, charStart, start, end]) => ({ text, charStart, charEnd: charStart + [...text].length, start, end }));
  const plain = synced(t, edited(config => { config.lines[0].words = words; })).html;
  assert.doesNotMatch(plain, /data-sing|class="sung"/, 'words alone never change the visuals');
  const { html, of } = synced(t, edited(config => { config.karaoke = true; config.lines[0].words = words; }));
  assert.deepEqual(JSON.parse(tag(html, 'one').match(/data-sing="([^"]*)"/)[1]),
    [[.5, .8], [.8, 1.1], [1.2, 1.5], [1.5, 2], [2, 2.5], [2.5, 3], [3, 3.3], [3.3, 3.6]]);
  assert.match(glyphs(html, 'one')[3].markup, /<g class="solid"[^>]*><g class="unsung">.*<\/g><g class="sung" mask="url\(#one-sung-3\)"/);
  assert.match(html, /<linearGradient id="one-dye">.*stop-opacity="0"\/><\/linearGradient>/, 'the dye edge is feathered');
  assert.match(tag(html, 'one-sweep-3'), /fill="url\(#one-dye\)"/);
  const progress = dyeProgress(of, 'one');
  near(progress(0, .5), 0);
  assert.ok(progress(0, .8) > .75 && progress(1, .8) > 0, 'the feather spans adjacent glyphs at the handoff');
  assert.ok(progress(3, 1.75) > .4 && progress(3, 1.75) < .6, 'a missing character follows its interpolated time');
  near(progress(7, 3.6), 1);
  assert.equal(of('#one-sweep-7')[0].vars.attr.x, -48.72, 'highlighted glyphs are larger');
  assert.doesNotMatch(tag(html, 'two'), /data-sing/, 'lines without timing keep their template only');
});

function dyeProgress(of, row) {
  return (i, t) => {
    const [sweep] = of(`#${row}-sweep-${i}`);
    const p = Math.max(0, Math.min(1, (t - sweep.at) / sweep.vars.duration));
    return sweep.vars.ease(p);
  };
}

test('fast syllables blend at their boundaries and a breath holds both sides of the gap', t => {
  const starts = [8, 8.2, 8.26, 8.3, 10, 10.2, 10.4, 10.6], ends = [8.2, 8.26, 8.3, 8.6, 10.2, 10.4, 10.6, 10.9];
  const words = [...'下一站是不是天堂'].map((text, i) => ({ text, charStart: i, charEnd: i + 1, start: starts[i], end: ends[i] }));
  const sung = synced(t, edited(config => { config.karaoke = true; config.lines[2].words = words; })).of;
  const progress = dyeProgress(sung, 'three');
  const fast = Array.from({length: 25}, (_, k) => progress(2, 8 + k / 40));
  assert.ok(fast.every((p, i) => i === 0 || (p >= fast[i - 1] && p - fast[i - 1] < .22)), 'a short syllable never flashes from light to dark');
  for (const t of [8.6, 9, 9.99]) {
    near(progress(3, t), 1);
    near(progress(4, t), 0);
  }
  near(progress(7, 10.9), 1);
});

test('regular refrain beats have one constant-speed dye front across the spaces between glyphs', t => {
  const beatWords = [...'下一站是不是天堂'].map((text, i) => ({text, charStart:i, charEnd:i+1, start:8+i*.38, end:8.23+i*.38}));
  const { html, of } = synced(t, edited(config => { config.karaoke = true; config.lines[2].beatWords = beatWords; }));
  const progress = dyeProgress(of, 'three');
  // Convert mask progress back to its centre in the SVG. Both masks must
  // describe the same physical edge, even when the edge falls between letters.
  function edge(i, t) {
    const [sweep] = of(`#three-sweep-${i}`);
    return glyphs(html, 'three')[i].x + (progress(i, t) - .5) * (sweep.vars.attr.x - sweep.from.attr.x);
  }
  for (const i of [1, 2, 3, 4, 5]) {
    const beat = beatWords[i].start;
    for (const dt of [-.02, 0, .02]) near(edge(i - 1, beat + dt), edge(i, beat + dt));
    if (i > 1) {
      near(progress(i, beat + .19), .5);
      near((edge(i, beat + .02) - edge(i, beat - .02)) / .04, 84 / .38);
    }
  }
});

test('coincident syllable times interpolate in order and a held final note keeps moving to release', t => {
  const config = edited(c => {
    c.karaoke = true;
    c.lines[0].words = [
      {text:'我',charStart:0,charEnd:1,start:.4,end:1},
      {text:'倔',charStart:6,charEnd:7,start:1,end:1.4},
      {text:'强',charStart:7,charEnd:8,start:1.4,end:3.8},
    ];
  });
  const progress = dyeProgress(synced(t, config).of, 'one');
  const middle = Array.from({length:5}, (_, i) => progress(i+1, 1));
  assert.ok(middle.every((p,i) => Number.isFinite(p) && (!i || p <= middle[i-1])));
  assert.ok(progress(7, 3.6) > progress(7, 3) && progress(7, 3.6) < 1);
  near(progress(7, 3.8), 1);
});

test('a calm line is plain: its focus word keeps the size and colour of the line', t => {
  const { html } = synced(t, edited(config => { Object.assign(config.lines[1], { motion: '平静浮现', plan: { tier: 'calm' } }); }));
  const word = glyphs(html, 'two')[6].markup;
  assert.match(word, /data-emphasis="true"/, 'templates still know the focus word');
  assert.doesNotMatch(word, /font-size="84"|--accent/);
  assert.match(glyphs(html, 'three')[6].markup, /class="solid" fill="var\(--accent,#FFD17C\)"><text text-anchor="middle" font-size="84"/);
});

test('a sticker effect wraps only its word, draws its parts and animates them at the sung word', t => {
  const config = edited(c => { c.lines[2].effect = { name: '天光', text: '天堂', charStart: 6, charEnd: 8 }; });
  const fixture = project(t, config);
  assert.equal(fixture.run().status, 0);
  const html = fixture.read('compositions/moonwords.html');
  assert.equal(fixture.run().status, 0);
  assert.equal(fixture.read('compositions/moonwords.html'), html, 'drawing is seeded, not random');
  const stanza = tag(html, 'three');
  assert.match(stanza, /data-effect="天光"/);
  assert.match(stanza, /data-effect-chars="\[6,8\]"/);
  assert.match(stanza, /data-effect-sticker="true"/);
  assert.ok(html.includes('id="three-fx-6"') && html.includes('id="three-fx-7"'));
  assert.ok(!html.includes('id="three-fx-5"') && !html.includes('id="one-fx-'));
  const parts = +tag(html, 'three-sticker').match(/data-parts="(\d+)"/)[1];
  assert.equal([...html.matchAll(/id="three-sp-\d+"/g)].length, parts);
  assert.ok(parts >= 2);
  const of = schedule(html), at = posed(html);
  const [first] = of('#three-sp-0');
  assert.ok(first.at > 9 && first.at < 10, `the sticker draws on as 天堂 is sung, not at ${first.at}`);
  assert.ok(of('#three-fx-6').length > 0);
  near(at(10.99, '#three-sp-0').opacity, 0);
  near(at(10.99, '#three-fx-6').y, 0);
});

test('a glyph-only effect has no sticker and follows the configured beats', t => {
  const { html, of } = synced(t, edited(c => {
    Object.assign(c.lines[1], { text: '这一次为自己疯狂', highlight: '疯狂', words: [{ text: '疯狂', charStart: 6, charEnd: 8, start: 5, end: 5.6 }],
      effect: { name: '狂舞', text: '疯狂', charStart: 6, charEnd: 8, hits: [5.2, 5.6, 6] } });
  }));
  assert.doesNotMatch(html, /two-sticker/);
  assert.doesNotMatch(tag(html, 'two'), /data-effect-sticker/);
  assert.match(tag(html, 'two'), /data-effect-hits="\[5.2,5.6,6\]"/);
  const jumps = of('#two-fx-6').filter(tw => tw.vars.y < -20).map(tw => tw.at);
  assert.equal(jumps.length, 3);
  [5.2, 5.6, 6].forEach((t, i) => near(jumps[i], t));
});

test('a negated word is marked so its effect can settle', t => {
  const { html } = synced(t, edited(c => {
    Object.assign(c.lines[1], { text: '对爱我的人别紧张', highlight: '紧张', effect: { name: '颤抖', text: '紧张', charStart: 6, charEnd: 8, negated: true } });
  }));
  assert.match(tag(html, 'two'), /data-effect="颤抖"[^>]*data-effect-negated="true"|data-effect-negated="true"[^>]*data-effect="颤抖"/);
});

test('every effect, negated or not, settles its word, hides its echoes and clears its sticker before its stage ends', async t => {
  const { effects } = await import('./effect-registry.mjs');
  const unsettled = [];
  for (const e of effects) for (const negated of e.negatable ? [false, true] : [false]) {
    const word = [...e.triggers].sort((a, b) => b.length - a.length)[0], prefix = negated ? '别' : '我们', text = prefix + word;
    const charStart = [...prefix].length, charEnd = charStart + [...word].length;
    const { html } = synced(t, edited(c => { c.duration = 14; c.audio = { src: 'assets/song-excerpt.m4a', duration: 11 }; Object.assign(c.lines[2], { text, highlight: word, motion: '平静浮现',
      effect: { name: e.name, text: word, charStart, charEnd, ...(negated ? { negated } : {}), hits: [8, 8.5, 9, 9.5] } }); }));
    const at = posed(html), label = `${e.name}${negated ? '（否定）' : ''}`;
    const layers = +(tag(html, 'three').match(/data-effect-echoes="(\d+)"/)?.[1] ?? 0);
    assert.equal(layers, e.echoes?.length ?? 0, label);
    for (let i = charStart; i < charEnd; i++) {
      const pose = at(10.95, `#three-fx-${i}`);
      for (const key of ['x', 'y', 'rotation']) if (Math.abs(pose[key]) >= .05) unsettled.push(`${label} ${key}=${pose[key]}`);
      for (const key of ['scaleX', 'scaleY']) if (Math.abs(pose[key] - 1) >= .005) unsettled.push(`${label} ${key}=${pose[key]}`);
      for (let k = 0; k < layers; k++) if (at(10.95, `#three-echo-${k}-${i}`).opacity >= .01) unsettled.push(`${label} echo ${k} of glyph ${i}`);
    }
    if (!e.sticker) continue;
    const stage = tag(html, 'three-stage'), out = startOf(html, 'three-stage') + +stage.match(/data-duration="([\d.]+)"/)[1];
    near(out, 11 + (e.linger ?? 0));
    const parts = +tag(html, 'three-sticker').match(/data-parts="(\d+)"/)[1];
    for (let k = 0; k < parts; k++) if (at(out - .05, `#three-sp-${k}`).opacity >= .01) unsettled.push(`${label} sticker part ${k}`);
  }
  assert.deepEqual(unsettled, []);
});

const probe = fixture => {
  mkdirSync(join(fixture.dir, 'effects/probe'));
  fixture.write('effects/probe/manifest.json', JSON.stringify({ id: 'probe', name: '探针', description: '测试', triggers: ['天堂'], order: 99, linger: 1.5,
    echoes: [{ fill: ['#FFF7D6', '#C9862A'], front: true }, { stroke: '#FF8A2B', width: 2, blur: 6 }] }));
  fixture.write('effects/probe/draw.js', `export default ({ kit, frame }) => [
    { role: 'wash', d: 'M' + frame.left + ' ' + frame.top + 'H' + frame.right + 'V' + frame.bottom + 'H' + frame.left + 'Z', fill: '#1E2A22' },
    { role: 'disc', ...kit.circle(0, 0, 90), fill: { radial: [0, 0, 90], stops: [[0, '#FFF3C4'], [1, '#FFF3C4', 0]] }, blur: 8, data: { dx: 12 }, pivot: [0, -20], front: true },
    { role: 'line', ...kit.poly([[0, 0], [40, 0]]), stroke: '#F3C24E', width: 3 },
  ];`);
  fixture.write('effects/probe/animate.js', `export default function animate({ tl, echoes, parts, word, tail, out }) {
    echoes.forEach(layer => layer.forEach(e => { tl.fromTo(e, { opacity: 0 }, { opacity: 1, duration: .2 }, word.start); tl.to(e, { opacity: 0, duration: .2 }, tail - .2); }));
    parts.forEach(p => { tl.fromTo(p, { opacity: 0 }, { opacity: 1, duration: .2 }, word.start); tl.to(p, { opacity: 0, duration: .3 }, out - .3); });
  }`);
};

test('an effect can colour copies of its glyphs, paint filled sticker parts across the frame and outlive its line', t => {
  const fixture = project(t, edited(c => { c.duration = 14; c.audio = { src: 'assets/song-excerpt.m4a', duration: 11 }; c.lines[2].effect = { name: '探针', text: '天堂', charStart: 6, charEnd: 8 }; }));
  probe(fixture);
  const result = fixture.run();
  assert.equal(result.status, 0, result.stderr);
  const html = fixture.read('compositions/moonwords.html');

  const stage = tag(html, 'three-stage');
  assert.match(stage, /class="clip stage"/);
  assert.match(stage, /data-start="7.68" data-duration="4.82"/, 'the sticker stays 1.5 s after its line');
  assert.ok(html.indexOf('id="three-stage"') < html.indexOf('<div id="three" '), 'drawn behind the line');
  assert.ok(html.indexOf('id="three-stage-front"') > html.indexOf('<div id="three" '), 'front parts are drawn over the line');
  assert.ok(html.indexOf('id="three-sp-1"') > html.indexOf('id="three-stage-front"'));
  assert.doesNotMatch(tag(html, 'three-verse') + glyphs(html, 'three').map(g => g.markup).join(''), /three-sp-/);
  assert.match(tag(html, 'three'), /data-effect-echoes="2"/);
  assert.match(tag(html, 'three'), /data-effect-out="12.5"/);

  const word = glyphs(html, 'three').slice(6, 8), cx = (word[0].x + word[1].x) / 2, cy = (word[0].y + word[1].y) / 2 - 28;
  const wash = tag(html, 'three-sp-0');
  assert.ok(wash.includes(`d="M${-120 - cx} ${-592 - cy}H${960 - cx}V${1328 - cy}H${-120 - cx}Z"`), wash);
  assert.match(wash, /fill="#1E2A22" stroke="none"/);
  assert.doesNotMatch(wash, /stroke-dasharray|data-length/);
  const disc = tag(html, 'three-sp-1');
  assert.match(disc, /fill="url\(#three-front-paint-0\)"/);
  assert.match(disc, /filter="url\(#three-front-blur-8\)"/);
  assert.match(disc, /data-dx="12"/);
  assert.match(disc, /data-svg-origin="0 -20"/, 'GSAP turns and scales the part about this point');
  assert.match(html, /<radialGradient id="three-front-paint-0" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="90"><stop offset="0" stop-color="#FFF3C4"\/><stop offset="1" stop-color="#FFF3C4" stop-opacity="0"\/><\/radialGradient>/);
  assert.match(html, /<filter id="three-front-blur-8"[^>]*><feGaussianBlur stdDeviation="8"\/><\/filter>/);
  assert.match(tag(html, 'three-sp-2'), /fill="none" stroke="#F3C24E"[^>]*stroke-width="3"[^>]*stroke-dasharray="41"/);

  const order = ['three-echo-1-6', 'three-fx-6', 'three-echo-0-6'].map(id => html.indexOf(`id="${id}"`));
  assert.ok(order[0] > 0 && order[0] < order[1] && order[1] < order[2], 'echoes sit behind the glyph unless marked front');
  assert.ok(html.includes('id="three-echo-0-7"') && !html.includes('id="three-echo-0-5"') && !html.includes('id="one-echo-'));
  assert.match(tag(html, 'three-echo-0-6'), /class="echo" opacity="0" fill="url\(#three-echo-paint-0\)"/);
  assert.match(html, /<linearGradient id="three-echo-paint-0" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF7D6"\/><stop offset="1" stop-color="#C9862A"\/><\/linearGradient>/);
  assert.match(tag(html, 'three-echo-1-6'), /fill="none" stroke="#FF8A2B" stroke-width="2" filter="url\(#three-echo-blur-6\)"/);

  const at = posed(html);
  near(at(10.5, '#three-echo-0-6').opacity, 1);
  near(at(10.95, '#three-echo-0-6').opacity, 0);
  near(at(11.6, '#three-sp-0').opacity, 1);
  near(at(12.45, '#three-sp-0').opacity, 0);
});

test('effect pivots are absolute points that GSAP owns, not fill-box CSS', t => {
  const fixture = project(t, edited(c => { c.duration = 14; c.audio = { src: 'assets/song-excerpt.m4a', duration: 11 }; c.lines[2].effect = { name: '探针', text: '天堂', charStart: 6, charEnd: 8 }; }));
  probe(fixture);
  assert.equal(fixture.run().status, 0);
  const html = fixture.read('compositions/moonwords.html');
  // Chrome applies the transform attribute about the fill-box corner when fill-box is set, which throws GSAP's maths off.
  assert.doesNotMatch(html, /\.(fx|echo|sticker)[^{}]*\{[^}]*fill-box/);
  for (const id of ['three-fx-6', 'three-echo-0-6', 'three-echo-1-7']) assert.match(tag(html, id), /data-svg-origin="0 8"/, 'glyphs turn and grow from their feet');
  for (const id of ['three-sticker', 'three-sticker-front', 'three-sp-0']) assert.match(tag(html, id), /data-svg-origin="0 0"/, id);
  assert.match(tag(html, 'three-sp-2'), /data-svg-origin="20 0"/, 'kit shapes pivot about their own middle');
});

const sung = edit => {
  const config = normalizeConfig(structuredClone(defaults));
  config.sections = [{ id: 'a', type: 'verse', start: 0, end: 7.68 }, { id: 'b', type: 'chorus', start: 7.68, end: 11 }];
  config.lines.forEach((line, i) => { line.plan = { energy: [.3, .4, .7][i], tier: i === 2 ? 'peak' : 'calm' }; });
  edit?.(config);
  return config;
};

test('a song keeps its backdrop from build to build, and a new seed draws another one', () => {
  const config = sung();
  assert.equal(backdrop(config).markup, backdrop(structuredClone(config)).markup);
  const looks = new Set(Array.from({ length: 40 }, (_, k) => backdrop(sung(c => { c.background = { seed: String(k) }; })).name));
  assert.ok(looks.size >= 8, `only ${looks.size} looks in 40 draws`);
  assert.throws(() => normalizeConfig(sung(c => { c.background = { seed: 7 }; })), /background.seed/);
});

test('the backdrop is brighter in the chorus than in the verse and its keys stay inside the film', () => {
  const keys = breath(sung());
  assert.deepEqual([keys[0][0], keys.at(-1)[0]], [0, 11]);
  for (let i = 1; i < keys.length; i++) assert.ok(keys[i][0] > keys[i - 1][0]);
  const at = time => keys.findLast(key => key[0] <= time)[1];
  assert.ok(at(9.5) > at(3) + .3, `chorus ${at(9.5)} against verse ${at(3)}`);
});

test('the backdrop follows its keys, shows dust only when bright and ends every sway with the film', t => {
  const fixture = project(t, sung());
  assert.equal(fixture.run().status, 0);
  const html = fixture.read('compositions/moonwords.html'), { tl } = load(html), at = posed(html);
  assert.ok(tl.duration() <= 11 + 1e-6, `timeline runs ${tl.duration()}s`);
  assert.equal(at(2, '#bd-dust').opacity, 0);
  assert.ok(at(9.6, '#bd-dust').opacity > .5);
  assert.ok(at(9.6, '#bd-bright').opacity > at(2, '#bd-bright').opacity + .3);
  near(at(5, '#bd-bright').opacity, posed(html)(5, '#bd-bright').opacity);
});

test('a timed quiet lyric arrives as a line, holds through the word sweep, then leaves as a line', t => {
  const c = edited(c=>{
    c.karaoke=true;
    Object.assign(c.lines[0],{motion:'平静浮现',plan:{tier:'calm'},words:[{text:'我',charStart:0,charEnd:1,start:.08,end:.48}]});
  });
  const {html}=synced(t,c),at=posed(html);
  const first=at(0,'#one-phrase'), hold=at(1.5,'#one-phrase'), leave=at(4.31,'#one-phrase');
  assert.ok(first.y>28 && first.opacity>=.8);
  near(hold.y,0);near(hold.opacity,1);
  assert.ok(leave.opacity<.55 && leave.y<0);
  for(let i=0;i<8;i++)near(at(.08,'one-glyph-'+i).opacity,1);
  assert.deepEqual(at(1.5,'#one-phrase'),hold);
  assert.doesNotMatch(html,/id="one-pen"/);
});

test('a refrain stages the last word with its own pen, keeping the absolute accent and uncluttered quiet lines', t => {
  const c=sung(c=>{c.lines[2].motionParams={accentAt:9.7};});
  const {html,of}=synced(t,c);
  assert.match(tag(html,'three'),/data-entrance="refrain"/);
  assert.match(tag(html,'three'),/data-pen="285.48"/);
  assert.match(html,/translate\(343,222\) scale\(1.73\)/);
  assert.doesNotMatch(html,/id="(one|two)-pen"/);
  near(of('#three-ink')[0].at,9.62);
  near(of('#three-nib')[0].vars.x,285.48);
  assert.ok(of('#three-phrase').every(tween=>tween.at+tween.vars.duration<=11.0001));
});

test('legacy phoenix art is upgraded at render time without replacing a manual flame', t => {
  const line={text:'才能出现凤凰',highlight:'凤凰',motion:'升起',effect:{name:'火苗',text:'凤凰',charStart:4,charEnd:6}};
  const c=edited(c=>Object.assign(c.lines[2],line));
  const {html}=synced(t,c);
  assert.match(tag(html,'three'),/data-effect="凤凰"/);
  assert.equal((html.match(/data-role="wing"/g)??[]).length,2);
  assert.equal(c.lines[2].effect.name,'火苗');
  c.lines[2].locked=true;
  assert.match(tag(synced(t,c).html,'three'),/data-effect="火苗"/);
});
