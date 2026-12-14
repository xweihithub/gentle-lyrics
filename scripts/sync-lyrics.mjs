import { readFileSync, renameSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dyeFeather, glyphSpacing, motionRuntime, motionStructures } from './motion-registry.mjs';
import { effectDrawers, effectRuntime, effects, kit, seeded } from './effect-registry.mjs';
import { motions, round, highlightStart, normalizeConfig, probeAudio } from './lyrics-config.mjs';
import { backdrop, animateSky } from './background.mjs';
import { songDynamics } from './stages/sound.mjs';
import { stagePlayer } from './stages/player.mjs';
import { directionKit } from './stages/direction.mjs';
import { songProfile, createMatcher } from './stages/matching.mjs';
import { letteringStage } from './stages/lettering.mjs';
import { alloy } from './stages/alloy.mjs';
import { satin } from './stages/satin.mjs';
import { bloom } from './stages/bloom.mjs';
import { vinyl } from './stages/vinyl.mjs';
import { strings } from './stages/strings.mjs';
import { reef } from './stages/reef.mjs';
import { paintSea } from './sea.mjs';

const root = process.argv.includes('--project') ? process.argv[process.argv.indexOf('--project') + 1] : join(dirname(fileURLToPath(import.meta.url)), '..');
const runtime = await motionRuntime();
const structures = await motionStructures();
const drawers = await effectDrawers();
const effectCode = await effectRuntime();
const library = Object.fromEntries(effects.map(e => [e.name, e]));
const files = { config: 'lyrics.config.json', index: 'index.html', scene: 'compositions/moonwords.html', font: 'assets/fonts/choices/ChoiceXiaolai.ttf' };
const risingBaseline = [172, 171, 169, 167, 165, 163, 160, 158];

const fail = message => {
  console.error(`歌词配置错误：${message}`);
  process.exit(1);
};
const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attribute = value => escape(String(value)).replace(/"/g, '&quot;');

function fontChars(file) {
  const font = readFileSync(file);
  const tables = font.readUInt16BE(4);
  let cmap = 0;
  for (let i = 0; i < tables; i++) if (font.toString('latin1', 12 + i * 16, 16 + i * 16) === 'cmap') cmap = font.readUInt32BE(20 + i * 16);
  const chars = new Set();
  for (let i = 0; i < font.readUInt16BE(cmap + 2); i++) {
    const sub = cmap + font.readUInt32BE(cmap + 8 + i * 8);
    const format = font.readUInt16BE(sub);
    if (format === 12) {
      for (let g = 0; g < font.readUInt32BE(sub + 12); g++) {
        const at = sub + 16 + g * 12;
        for (let c = font.readUInt32BE(at); c <= font.readUInt32BE(at + 4); c++) chars.add(c);
      }
    } else if (format === 4) {
      const segs = font.readUInt16BE(sub + 6) / 2;
      const ends = sub + 14, starts = ends + segs * 2 + 2, deltas = starts + segs * 2, ranges = deltas + segs * 2;
      for (let s = 0; s < segs; s++) {
        const start = font.readUInt16BE(starts + s * 2), end = font.readUInt16BE(ends + s * 2);
        const delta = font.readInt16BE(deltas + s * 2), range = font.readUInt16BE(ranges + s * 2);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          const glyph = range ? font.readUInt16BE(ranges + s * 2 + range + (c - start) * 2) : c;
          if (glyph && (glyph + (range ? 0 : delta)) & 0xffff) chars.add(c);
        }
      }
    }
  }
  return chars;
}

// Gradients and blurs for one svg, named after it so every svg carries its own definitions.
function palette(prefix) {
  const defs = [], seen = new Map();
  const stop = ([offset, color, alpha = 1]) => `<stop offset="${attribute(offset)}" stop-color="${attribute(color)}"${alpha === 1 ? '' : ` stop-opacity="${attribute(alpha)}"`}/>`;
  const once = (key, make) => {
    if (!seen.has(key)) { const [id, markup] = make(); seen.set(key, id); defs.push(markup); }
    return seen.get(key);
  };
  return {
    paint(spec) {
      if (spec === undefined || typeof spec === 'string') return spec;
      return `url(#${once(JSON.stringify(spec), () => {
        const id = `${prefix}-paint-${[...seen.keys()].filter(key => key[0] !== 'b').length}`;
        if (Array.isArray(spec)) return [id, `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${spec.map((c, i) => stop([round(i / (spec.length - 1)), c])).join('')}</linearGradient>`];
        const [kind, at] = spec.radial ? ['radialGradient', ['cx', 'cy', 'r']] : ['linearGradient', ['x1', 'y1', 'x2', 'y2']];
        const box = (spec.radial ?? spec.linear).map((v, i) => ` ${at[i]}="${attribute(round(v))}"`).join('');
        return [id, `<${kind} id="${id}" gradientUnits="userSpaceOnUse"${box}>${spec.stops.map(stop).join('')}</${kind}>`];
      })})`;
    },
    blur(amount) {
      return `url(#${once(`blur${amount}`, () => [`${prefix}-blur-${amount}`,
        `<filter id="${prefix}-blur-${amount}" x="-60%" y="-60%" width="220%" height="220%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${attribute(amount)}"/></filter>`])})`;
    },
    defs: () => defs.length ? `<defs>${defs.join('')}</defs>` : '',
  };
}

// GSAP turns and scales effect glyphs about this point of the glyph: the middle of its feet.
// It must be an absolute point; fill-box CSS would move the origin under GSAP's matrix.
const foot = 'data-svg-origin="0 8"';

// On a calm line the focus word is still marked for the templates but drawn like the rest of the line.
function glyph(id, i, char, x, y, emphasis, fragments, structure = {}, sung = false, fx = false, plain = false, echo, zoom = 1) {
  const accent = emphasis && !plain, size = accent ? 84 : 76;
  const text = `<text text-anchor="middle" font-size="${size}">${escape(char)}</text>`;
  const fill = accent ? 'var(--accent,#FFD17C)' : 'var(--ink,#FFF7E7)';
  // Both copies live inside .solid so every template's fades and transforms carry the dye with them.
  // The mask slides a feathered edge across the glyph, stopping flush with its right side.
  const to = -size * .58, width = size * 1.16, sweep = width * (1 + dyeFeather), box = `y="${round(-size * 1.05)}" height="${round(size * 1.45)}"`;
  const solid = sung
    ? `<mask id="${id}-sung-${i}" maskUnits="userSpaceOnUse" x="${round(to)}" ${box} width="${round(width)}"><rect id="${id}-sweep-${i}" x="${round(to - sweep)}" ${box} width="${round(sweep)}" fill="url(#${id}-dye)" data-from="${round(to - sweep)}" data-to="${round(to)}"/></mask>`
      + `<g class="solid" fill="${fill}"><g class="unsung">${text}</g><g class="sung" mask="url(#${id}-sung-${i})" data-layout-ignore="true">${text}</g></g>\n`
    : `<g class="solid" fill="${fill}">${text}</g>\n`;
  // A word effect moves its own wrapper inside the glyph, so it composes with the template instead of fighting it.
  return `<g transform="translate(${x},${y})${zoom===1?'':' scale('+zoom+')'}"><g id="${id}-glyph-${i}" class="glyph" data-i="${i}" data-emphasis="${emphasis}">\n`
    + (echo?.(text, false) ?? '') + (fx ? `<g id="${id}-fx-${i}" class="fx" ${foot}>` : '')
    + `<g class="ghost" fill="none" stroke="#78916C" stroke-width="1.1" opacity="0" data-layout-ignore="true">${text}</g>`
    + `<g class="ghost ghost-far" fill="none" stroke="#B28B69" stroke-width="1.1" opacity="0" data-layout-ignore="true">${text}</g>\n`
    + solid
    + (fragments ? glyphFragments(id, i, text, fill) : '') + (structure.glyph?.({id,index:i,text,fill,emphasis})??'') + (fx ? '</g>' : '') + (echo?.(text, true) ?? '') + '</g></g>';
}

// Per-character sung windows. Beat-derived 衬词 times win over unreliable alignment;
// a run of characters the aligner missed shares the gap between its timed neighbours.
function singTimes(line) {
  const n = [...line.text].length, times = Array(n).fill(null);
  for (const w of line.beatWords ?? line.words ?? []) {
    const step = (w.end - w.start) / (w.charEnd - w.charStart);
    for (let c = w.charStart; c < w.charEnd; c++) times[c] = [w.start + (c - w.charStart) * step, w.start + (c - w.charStart + 1) * step];
  }
  if (!times.some(Boolean)) return [];
  for (let c = 0; c < n;) {
    if (times[c]) { c++; continue; }
    let d = c;
    while (d < n && !times[d]) d++;
    const k = d - c, prev = times[c - 1]?.[1], next = times[d]?.[0];
    const from = prev ?? Math.max(line.start, next - .2 * k), to = next ?? Math.min(line.end, from + .3 * k);
    for (let j = 0; j < k; j++) times[c + j] = [from + (to - from) * j / k, from + (to - from) * (j + 1) / k];
    c = d;
  }
  return times.map(([s, e]) => [round(s), round(e)]);
}

// When the effect word is sung. Timed words win; otherwise the accent, then the word's place in the line.
function effectSing(line, a, b) {
  const times = singTimes(line).slice(a, b);
  if (times.length === b - a) return times;
  const n = [...line.text].length, last = line.end - .3;
  const accent = line.motionParams?.accentAt ?? line.plan?.accentAt;
  const from = Number.isFinite(accent) ? accent : line.start + (line.end - line.start) * (.08 + .7 * a / n);
  return Array.from({ length: b - a }, (_, k) => {
    const s = Math.min(last, from + k * .28);
    return [round(s), round(Math.min(line.end, s + .28))];
  });
}

// Each cell contains actual strokes clipped from the same editable SVG glyph.
// Static fragments avoid font-rasterization races and onUpdate state during seeks.
function glyphFragments(id, i, text, fill) {
  return `<g class="fragments" fill="${fill}" aria-hidden="true" data-layout-ignore="true">`
    + Array.from({ length: 35 }, (_, j) => `<g id="${id}-fragment-${i}-${j}" class="fragment" opacity="0"><g clip-path="url(#${id}-cell-${j})">${text}</g></g>`).join('') + '</g>';
}

function fragmentClips(id) {
  return '<defs>' + Array.from({ length: 35 }, (_, j) =>
    `<clipPath id="${id}-cell-${j}" clipPathUnits="userSpaceOnUse"><rect x="${-45 + j % 5 * 18}" y="${-80 + Math.floor(j / 5) * 14}" width="18" height="14"/></clipPath>`).join('') + '</defs>';
}

function layout(line, motion, stack) {
  const chars = [...line.text];
  const first = highlightStart(chars, line.highlight);
  const last = first + [...line.highlight].length - 1;
  return chars.map((char, i) => {
    const u = chars.length > 1 ? i * (risingBaseline.length - 1) / (chars.length - 1) : 0;
    const lo = Math.floor(u), hi = Math.min(lo + 1, risingBaseline.length - 1);
    if (stack) {
      // Keep the original syllable order and anchors. The refrain has room for a
      // separate, larger last word without changing any of the template clocks.
      const hero=i>=first, count=hero ? chars.length-first : first;
      return {char, emphasis:hero, zoom:hero?1.73:1,
        x:round(420+((hero?i-first:i)-(count-1)/2)*(hero?154:glyphSpacing)),
        y:hero?222:76};
    }
    return {
      char,
      x: round(420 + (i - (chars.length - 1) / 2) * glyphSpacing),
      y: motion.rising ? round(risingBaseline[lo] + (risingBaseline[hi] - risingBaseline[lo]) * (u - lo)) : 166,
      emphasis: i >= first && i <= last,
    };
  });
}

function flourish(id, glyphs) {
  const marked = glyphs.filter(g => g.emphasis);
  const a = round(marked[0].x - 40), b = round(marked.at(-1).x + 36), mid = round((a + b) / 2);
  return `<path id="${id}-flourish" d="M${a} 193 Q${mid} 201 ${b} 192" data-svg-origin="${mid} 194.5" data-length="${round(165 * (b - a) / 160)}" fill="none" stroke="#A17C65" stroke-width="2" stroke-linecap="round" opacity=".45" data-layout-ignore="true"/>`;
}

const stageEnd = line => round(Math.min(config.duration, round(line.end) + (library[line.effect.name].linger ?? 0)));

// Generated art around the word, seeded from the line id so every build draws the same shapes.
// A static outer scale keeps the art near its word without changing glyph size or animation timing.
function stage(line, marks, lane) {
  const id = line.id, { name, charStart: a, charEnd: b } = line.effect;
  const word = marks.slice(a, b), cx = round(word.reduce((t, g) => t + g.x, 0) / word.length), cy = round(word.reduce((t, g) => t + g.y, 0) / word.length - 28);
  const frame = { left: round(-120 - cx), right: round(960 - cx), top: round(-592 - cy), bottom: round(1328 - cy) };
  const parts = drawers[name]({ rng: seeded(`${id}:${name}:draw`), kit, half: (b - a) * 42, count: b - a, cx, cy, frame });
  const clip = front => {
    const colours = palette(front ? `${id}-front` : id);
    const paths = parts.map((p, k) => !!p.front !== front ? '' : `<path id="${id}-sp-${k}" class="sp" d="${attribute(p.d)}"`
      + ` fill="${attribute(colours.paint(p.fill) ?? 'none')}" stroke="${attribute(p.stroke ?? (p.fill ? 'none' : '#FFDD9E'))}" stroke-width="${attribute(p.width ?? 1.6)}"`
      + (p.length && (p.stroke || !p.fill) ? ` stroke-dasharray="${attribute(p.length)}" data-length="${attribute(p.length)}"` : '')
      + ` data-role="${attribute(p.role)}"` + Object.entries(p.data ?? {}).map(([key, value]) => ` data-${key}="${attribute(value)}"`).join('')
      + ` data-svg-origin="${attribute((p.pivot ?? [0, 0]).map(round).join(' '))}"`
      + (p.blur ? ` filter="${colours.blur(p.blur)}"` : '') + ' opacity="0"/>').join('');
    const name = front ? `${id}-sticker-front` : `${id}-sticker`;
    return `<div id="${id}-stage${front ? '-front' : ''}" class="clip stage" data-start="${round(line.start)}" data-duration="${round(stageEnd(line) - round(line.start))}" data-track-index="${lane + (front ? 1 : 0)}" data-layout-ignore="true">`
      + `<div id="${name}-phrase" class="phrase"><svg width="840" height="220" viewBox="0 0 840 220" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${colours.defs()}<g transform="translate(${cx},${cy}) scale(0.6)">`
      + `<g id="${name}" class="sticker"${front ? '' : ` data-parts="${parts.length}"`} data-svg-origin="0 0" stroke-linecap="round" stroke-linejoin="round" data-layout-ignore="true">${paths}</g></g></svg></div></div>\n`;
  };
  return { back: clip(false), front: parts.some(p => p.front) ? '\n' + clip(true) : '' };
}

function penWidth(line,marks) {
  if(line.effect || !line.plan?.tier || line.plan.tier==='calm' || !['升起','合拢','心跳','平静浮现'].includes(line.motion))return 0;
  const word=marks.filter(g=>g.emphasis);
  return word.at(-1).x-word[0].x+76*(word[0].zoom??1);
}
function penStroke(id, marks) {
  const word=marks.filter(g=>g.emphasis), left=word[0], right=word.at(-1);
  const pad=38*(left.zoom??1), x=left.x-pad, y=left.y+pad*.55+12, width=right.x-left.x+pad*2;
  return `<g id="${id}-pen" opacity="0" transform="translate(${x} ${y})" data-layout-ignore="true">
    <path id="${id}-ink" d="M0 0 Q${width*.47} -8 ${width} -2" pathLength="1" fill="none" stroke="#ffce79" stroke-width="3.4" stroke-linecap="butt" stroke-dasharray="1" stroke-dashoffset="1"/>
    <g id="${id}-nib" data-svg-origin="0 0" fill="#ffdf8c"><path d="M0 -14Q1 -2 11 0Q1 2 0 14Q-1 2 -11 0Q-1 -2 0 -14Z"/><circle cx="11" cy="-8" r="2.5"/></g>
  </g>`;
}
function stageLettering(id,line,marks){
  // Draw from the same glyph positions as the lyric. Never duplicate the singing masks.
  if(line.effect || line.motion==='砸落')return '';
  const word=marks.filter(g=>g.emphasis);
  const letters=word.map(g=>`<text x="${g.x}" y="${g.y}" font-size="${(g.zoom??1)*(line.plan?.tier==='calm'?76:84)}" text-anchor="middle">${escape(g.char)}</text>`).join('');
  return `<g class="traces" data-layout-ignore="true" aria-hidden="true" fill="none">
    <g stroke="#e3fcff" stroke-width="1.1">${letters}</g>
    <g stroke="#ff2744" stroke-width="1.3">${letters}</g>
  </g>`;
}
function svg(id, line, motion, marks, sung = false) {
  const structure=structures[line.motion]??{};
  const fx = line.effect, inside = k => fx && k >= fx.charStart && k < fx.charEnd;
  // Copies of the word's glyphs for the effect to colour and move: the type itself performs.
  const colours = palette(`${id}-echo`);
  const layers = (fx ? library[fx.name].echoes ?? [] : []).map(spec => ({ front: !!spec.front, attrs: `fill="${attribute(colours.paint(spec.fill) ?? 'none')}"`
    + (spec.stroke ? ` stroke="${spec.stroke}" stroke-width="${spec.width ?? 1.5}"` : '') + (spec.blur ? ` filter="${colours.blur(spec.blur)}"` : '') }));
  const echo = k => !inside(k) || !layers.length ? undefined : (text, front) => layers.map((layer, n) => layer.front !== front ? ''
    : `<g id="${id}-echo-${n}-${k}" class="echo" opacity="0" ${layer.attrs} stroke-linejoin="round" ${foot} data-layout-ignore="true">${text}</g>`).join('');
  const verse = marks.map((g, k) => glyph(id, k, g.char, g.x, g.y, g.emphasis, motion.fragments, structure, sung, inside(k), line.plan?.tier === 'calm', echo(k), g.zoom)).join('');
  const defs = motion.filter
    ? `<defs><filter id="${id}-liquid" x="-10%" y="-35%" width="120%" height="170%" color-interpolation-filters="sRGB">`
      + `<feTurbulence id="${id}-noise" type="fractalNoise" baseFrequency=".013 .019" numOctaves="1" seed="9" result="noise"/>`
      + `<feDisplacementMap id="${id}-warp" in="SourceGraphic" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G"/></filter></defs>`
    : motion.fragments ? fragmentClips(id) : '';
  const filter = motion.filter ? ` filter="url(#${id}-liquid)"` : '';
  const dye = sung ? `<defs><linearGradient id="${id}-dye"><stop offset="${round(1 / (1 + dyeFeather))}" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>` : '';
  return `<svg width="840" height="220" viewBox="0 0 840 220" xmlns="http://www.w3.org/2000/svg">${defs}${dye}${colours.defs()}${structure.definitions?.({id,line})??''}`
    + stageLettering(id,line,marks)
    + (penWidth(line,marks) ? penStroke(id, marks) : '')
    + `<g id="${id}-verse" class="verse" data-layout-allow-safe-zone="true"${motion.hold ? ' data-hold="true"' : ''}${filter}${structure.verseAttributes?.({id,line})??''}>${verse}</g>`
    + `${motion.flourish ? flourish(id, marks) : ''}${structure.decoration?.({id,line,marks})??''}</svg>`;
}

function replaceOnce(html, pattern, replacement, label) {
  if (!pattern.test(html)) fail(`${label} 未找到，无法同步`);
  return html.replace(pattern, replacement);
}

function setAttrs(html, id, attrs, label) {
  const pattern = new RegExp(`<[^>]+(?<![-\\w])id="${id}"[^>]*>`);
  return replaceOnce(html, pattern, tag => Object.entries(attrs).reduce((out, [name, value]) => {
    const attr = new RegExp(`\\s${name}="[^"]*"`);
    return attr.test(out) ? out.replace(attr, () => ` ${name}="${attribute(value)}"`) : out.replace(/\s*\/?>$/, end => ` ${name}="${attribute(value)}"${end}`);
  }, tag), label);
}

function effectAttrs(line) {
  const { name, charStart: a, charEnd: b, hits = [], negated } = line.effect;
  return ` data-effect="${attribute(name)}" data-effect-chars="[${a},${b}]" data-effect-sing="${attribute(JSON.stringify(effectSing(line, a, b)))}"`
    + (hits.length ? ` data-effect-hits="${attribute(JSON.stringify(hits.map(round)))}"` : '')
    + (drawers[name] ? ` data-effect-sticker="true" data-effect-out="${stageEnd(line)}"` : '') + (negated ? ' data-effect-negated="true"' : '')
    + (library[name].echoes?.length ? ` data-effect-echoes="${library[name].echoes.length}"` : '');
}

let config,media;
try {
  config = normalizeConfig(JSON.parse(readFileSync(join(root, files.config), 'utf8')));
  media=probeAudio(config.audio, root);
} catch (error) {
  fail(error.message);
}

let index = readFileSync(join(root, files.index), 'utf8');
let scene = readFileSync(join(root, files.scene), 'utf8');
const duration = round(config.duration);
for (const id of ['root', 'moonwords']) index = setAttrs(index, id, { 'data-duration': duration }, `index.html #${id}`);
scene = setAttrs(scene, 'lake-environment', { 'data-duration': duration }, '背景 #lake-environment');
const scenery = backdrop(config);
const typeKit=directionKit();
const hash=config.provenance?.audioHash;
const mapPath=join(dirname(fileURLToPath(import.meta.url)),'..','.hyperframes/arrangement/cache',String(hash),'audiomap.json');
const map=/^[a-f0-9]{64}$/.test(hash)&&existsSync(mapPath)?JSON.parse(readFileSync(mapPath,'utf8')):{};
const profile=songProfile(config,map,media.genre);
const design = process.env.LYRICS_STYLE || config.background?.design ||
  (hash?createMatcher(typeKit,profile).recommend().id:'sea');
if(!Object.hasOwn(typeKit.classic,design)&&!Object.hasOwn(typeKit.style,design))fail('未知的歌词风格');
const score={
  ...songDynamics(root,config.audio),start:config.audio.start,
  lines:config.lines.map(line=>{
    const pos=highlightStart([...line.text],line.highlight);
    const accent=(config.karaoke ? singTimes(line)[pos]?.[0] : undefined) ?? line.motionParams?.accentAt ?? (line.start+line.end)/2;
    return [line.start,line.end,round(accent),pos];
  })
};
const enhanced=!!(config.provenance?.audioHash||config.background?.performance||Object.hasOwn(typeKit.style,design));
const concert='<canvas id="concert" width="1080" height="1920" data-design="'+design+'" data-layout-ignore="true"></canvas>';
const encode=x=>JSON.stringify(x).replaceAll('<','\\u003c');
let performances='';
const vendor='<script src="assets/vendor/jizura-type.js"></script>';
index=index.replace(vendor,'');
scene=scene.replace(/<!-- type:start -->[\s\S]*?<!-- type:end -->/g,'');
scene=scene.replace(/\/\*type:start\*\/[\s\S]*?\/\*type:end\*\//g,'');
if(enhanced){
  if(!existsSync(join(root,'assets/vendor/jizura-type.js')))fail('缺少本地字效库 jizura-type.js');
  index=index.replace('</head>',vendor+'</head>');
  const grid=map.grid?.beats_sec??[];
  score.profile=profile;
  score.beats=grid.map(t=>round(t-config.audio.sourceStart+config.audio.start)).filter(t=>t>=0&&t<duration);
  score.design=design;
  score.settings=config.background?.performance??{};
  score.rows=config.lines.map((l,i)=>{
    const pos=score.lines[i][3],glyphs=[...l.text],time=['manual','beat','alignment'].includes(l.accentSource)?l.motionParams?.accentAt:undefined;
    const at=Math.max(l.start,Math.min(l.end,time??score.lines[i][2]));
    return {id:l.id,text:l.text,word:l.highlight,prefix:glyphs.slice(0,pos).join(''),at,sing:config.karaoke?singTimes(l):[],
      start:l.start,end:l.end,locked:!!l.locked,tier:l.plan?.tier??'calm',intent:l.plan?.intent??l.plan?.emotion??'',
      energy:l.plan?.energy??0,section:l.sectionType,motion:l.motion,effect:l.effect?.name||'',negated:!!l.effect?.negated};
  });
  const layer='<!-- type:start --><canvas id="lyric-art" width="1080" height="1920" style="position:absolute;inset:0;width:1080px;height:1920px;pointer-events:none" data-layout-ignore="true"></canvas><!-- type:end -->';
  scene=scene.replace('<div class="identity"',layer+'<div class="identity"');
  scene=scene.replace('</style>',`/*type:start*/
#lyric-area[data-poster="duet"]{top:1230px}
#lyric-area[data-poster="solo"]{top:823px}
#lyric-area[data-title="yes"] .stanza[data-entrance="refrain"] .phrase{display:none}
#lyric-area[data-poster="duet"] .unsung,#lyric-area[data-poster="solo"] .unsung{fill:var(--poster-fg);opacity:.52}
.identity[data-poster="yes"]{color:var(--poster-fg);font-size:40px;letter-spacing:5px;top:172px}
.identity[data-poster="yes"] .artist{color:inherit;opacity:.78;font-size:28px}
/*type:end*/</style>`);
  performances+='const typeScore='+encode(score)+';\n('+letteringStage.toString()+')(tl,total,('+directionKit.toString()+')(),typeScore,('+createMatcher.toString()+'));\n';
}
const painters=Object.entries({alloy,satin,reef,bloom,vinyl,strings}).map(([id,fn])=>id+':'+fn.toString());
performances+='('+stagePlayer.toString()+')(tl,total,seeded,{'+painters.join(',')+'},'+(enhanced?'typeScore':encode(score))+');';
scene = replaceOnce(scene, /<!-- backdrop:start -->[\s\S]*?<!-- backdrop:end -->/,
  () => `<!-- backdrop:start -->${scenery.markup}${concert}<!-- backdrop:end -->`, '背景生成区域');

const { audio, song } = config;
index = setAttrs(index, 'song', {
  src: audio.src, 'data-start': audio.start, 'data-duration': audio.duration,
  'data-media-start': audio.sourceStart, 'data-volume': audio.volume,
}, '音频 #song');
for (const [id, text] of [['song-title', song.title], ['song-artist', song.artist]]) {
  scene = replaceOnce(scene, new RegExp(`(<[^>]+id="${id}"[^>]*>)[^<]*(</)`),
    (_, open, close) => `${open}${escape(text)}${close}`, `歌曲信息 #${id}`);
}
let staged = 0;
const verses = config.lines.map((line, index) => {
  // Older arrangements only had 火苗 for 凤凰. Render the specific variant
  // without mutating the saved cue, its hit times or any manual locks.
  if (line.effect?.name === '火苗' && line.effect.text === '凤凰' && !line.locked) {
    line = { ...line, effect: { ...line.effect, name:'凤凰' } };
  }
  const section = config.sections.find(part => line.start >= part.start && line.start < part.end);
  const chorus = section?.type === 'chorus', n = [...line.text].length, focus = [...line.highlight].length;
  const stack = chorus && !line.effect && line.plan?.tier !== 'calm' && focus <= 3 && n > focus
    && highlightStart([...line.text], line.highlight) === n - focus && ['合拢','升起','心跳','平静浮现'].includes(line.motion);
  const shape = stack ? 'refrain' : line.motion === '砸落' ? 'drop'
    : chorus ? (index % 2 ? 'swell' : 'sweep') : (index % 3 === 1 ? 'drift' : 'rise');
  const scale = stack ? 1.16 : line.motion === '砸落' ? 1
    : round(Math.min(chorus ? 1.27 : 1.18, 850 / (n * glyphSpacing)));
  const motion = motions[line.motion], structure = structures[line.motion] ?? {};
  const base = layout(line, motion, stack), marks = structure.layout?.({ id: line.id, line, marks: base }) ?? base;
  // Neighbouring stages overlap while one lingers, so they alternate between two pairs of lanes.
  const art = line.effect && drawers[line.effect.name] ? stage(line, marks, 3 + staged++ % 2 * 2) : { back: '', front: '' };
  const sing = config.karaoke ? singTimes(line) : [];
  const attrs = `id="${line.id}" class="clip stanza" data-start="${round(line.start)}" data-duration="${round(round(line.end) - round(line.start))}" data-track-index="2" data-motion="${line.motion}"${line.motionParams ? ` data-motion-params="${attribute(JSON.stringify(line.motionParams))}"` : ''}${['alignment','beat'].includes(line.accentSource)?' data-word-aligned="true"':''}`
    + (penWidth(line,marks) ? ' data-pen="'+penWidth(line,marks)+'"' : '')
    + (art.front ? ' data-front="true"' : '')
    + (sing.length ? ` data-sing="${attribute(JSON.stringify(sing))}"` : '')
    + (line.effect ? effectAttrs(line) : '')
    + ` data-entrance="${shape}" data-size="${scale}"`;
  return `${art.back}<div ${attrs}><div id="${line.id}-phrase" class="phrase">${svg(line.id, line, motion, marks, sing.length > 0)}</div></div>${art.front}`;
}).join('\n');
scene = replaceOnce(scene, /<!-- lyrics:start -->[\s\S]*?<!-- lyrics:end -->/,
  () => `<!-- lyrics:start -->\n${verses}\n<!-- lyrics:end -->`, '歌词生成区域');

scene = replaceOnce(scene, /\/\/ motions:start[\s\S]*?\/\/ motions:end/, () => '// motions:start\n' + runtime + '\n' + effectCode + '\n(' + animateSky.toString() + ')(tl,total,seeded,' + paintSea.toString() + ');\n' + performances + '\n// motions:end', '动作模板生成区域');

const available = fontChars(join(root, files.font));
const missing = [...new Set(config.lines.flatMap(line => [...line.text]))].filter(char => !/\s/.test(char) && !available.has(char.codePointAt(0)));
if (missing.length) console.error(`注意：小赖体子集缺少「${missing.join('')}」，这些字会回退为系统字体，需要重新生成字体子集。`);

const outputs = [[files.scene, scene], [files.index, index]].map(([file, html]) => ({ target: join(root, file), html }));
const written = [];
try {
  for (const output of outputs) {
    writeFileSync(`${output.target}.tmp`, output.html);
    written.push(output);
  }
} catch (error) {
  for (const { target } of written) rmSync(`${target}.tmp`, { force: true });
  fail(`写入失败，两个画面文件都未改动：${error.message}`);
}
for (const { target } of outputs) renameSync(`${target}.tmp`, target);
const effected = config.lines.filter(line => line.effect);
console.log(`已同步 ${config.lines.length} 句歌词（${config.lines.map(line => line.motion).join('、')}），总时长 ${duration} 秒，背景「${scenery.name}」。`
  + (effected.length ? `词效 ${effected.length} 处：${effected.map(line => `${line.effect.text}·${line.effect.name}`).join('、')}。` : ''));
