import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { catalog } from './motion-registry.mjs';

export const effectRoot = fileURLToPath(new URL('../effects/', import.meta.url));
const fail = message => { throw new Error(message); };
const colour = /^#[0-9a-fA-F]{3,8}$/;
const words = (value, name) => {
  if (!Array.isArray(value) || value.some(w => typeof w !== 'string' || !w || [...w].length > 4)) fail(`${name} 必须是 1–4 字的词语数组`);
};

export function discoverEffects(root = effectRoot) {
  const seen = new Set();
  return readdirSync(root, { withFileTypes: true }).filter(e => e.isDirectory()).map(entry => {
    const dir = join(root, entry.name);
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
    if (!/^[a-z][a-z0-9_]*$/.test(manifest.id) || manifest.id !== entry.name) fail(`词效目录与 id 不一致：${entry.name}`);
    if (typeof manifest.name !== 'string' || !manifest.name || /[<>"&]/.test(manifest.name) || seen.has(manifest.name)) fail(`词效名称为空、无效或重复：${manifest.name}`);
    seen.add(manifest.name);
    if (typeof manifest.description !== 'string' || !manifest.description) fail(`${manifest.name} 缺少描述`);
    words(manifest.triggers, `${manifest.name} 的 triggers`);
    if (!manifest.triggers.length) fail(`${manifest.name} 至少需要一个触发词`);
    if (manifest.excludes !== undefined) words(manifest.excludes, `${manifest.name} 的 excludes`);
    if (manifest.avoid !== undefined && (!Array.isArray(manifest.avoid) || manifest.avoid.some(n => !catalog.some(m => m.name === n)))) fail(`${manifest.name} 的 avoid 引用了不存在的动作`);
    for (const key of ['negatable', 'runs']) if (manifest[key] !== undefined && typeof manifest[key] !== 'boolean') fail(`${manifest.name} 的 ${key} 必须是布尔值`);
    if (!Number.isFinite(manifest.order)) fail(`${manifest.name} 的 order 无效`);
    if (manifest.linger !== undefined && !(Number.isFinite(manifest.linger) && manifest.linger >= 0 && manifest.linger <= 3)) fail(`${manifest.name} 的 linger 必须是 0–3 秒`);
    if (manifest.echoes !== undefined) {
      if (!Array.isArray(manifest.echoes)) fail(`${manifest.name} 的 echoes 必须是数组`);
      for (const e of manifest.echoes) {
        const fills = e.fill === undefined ? [] : [e.fill].flat();
        if ((Array.isArray(e.fill) && fills.length < 2) || [...fills, ...(e.stroke === undefined ? [] : [e.stroke])].some(c => !colour.test(c))
          || (!fills.length && e.stroke === undefined)) fail(`${manifest.name} 的 echoes 颜色无效`);
        for (const key of ['width', 'blur']) if (e[key] !== undefined && !(Number.isFinite(e[key]) && e[key] > 0)) fail(`${manifest.name} 的 echoes.${key} 无效`);
      }
    }
    if (manifest.sample !== undefined) {
      const { text, word, motion } = manifest.sample ?? {};
      if (typeof text !== 'string' || typeof word !== 'string' || !word || !text.includes(word) || [...text].length > 20
        || (motion !== undefined && !catalog.some(m => m.name === motion))) fail(`${manifest.name} 的 sample 需要一句含示例词的歌词（可选一个已有动作）`);
    }
    if (!existsSync(join(dir, 'animate.js'))) fail(`${manifest.name} 缺少 animate.js`);
    return { ...manifest, sticker: existsSync(join(dir, 'draw.js')), dir };
  }).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

export const effects = discoverEffects();
export const publicEffects = () => effects.map(({ dir, ...e }) => e);

// Self-contained: inlined into the render runtime as well as used at build time.
export function seeded(text) {
  let h = 2166136261;
  for (const c of text) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const r1 = v => Math.round(v * 10) / 10;
export const kit = {
  poly(points) {
    let d = '', length = 0;
    points.forEach(([x, y], i) => {
      d += `${i ? 'L' : 'M'}${r1(x)} ${r1(y)}`;
      if (i) length += Math.hypot(x - points[i - 1][0], y - points[i - 1][1]);
    });
    // The middle of the shape: where GSAP turns and scales it unless the drawer names another pivot.
    const pivot = [0, 1].map(k => r1((Math.min(...points.map(q => q[k])) + Math.max(...points.map(q => q[k]))) / 2));
    return { d, length: Math.ceil(length) + 1, pivot };
  },
  curve(fn, n = 36) { return kit.poly(Array.from({ length: n + 1 }, (_, i) => fn(i / n))); },
  turn([x, y], angle, [ox, oy] = [0, 0]) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return [ox + x * c - y * s, oy + x * s + y * c];
  },
  // Closed outlines for filled parts: no length, so they are never dashed.
  shape(points) { const { d, pivot } = kit.poly(points); return { d: d + 'Z', pivot }; },
  circle(x, y, r) { return { d: `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(r * 2)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-r * 2)} 0Z`, length: Math.ceil(Math.PI * 2 * r) + 1, pivot: [r1(x), r1(y)] }; },
  star(x, y, r, inner = .2, points = 4, spin = 0) {
    return { ...kit.shape(Array.from({ length: points * 2 }, (_, i) => {
      const a = spin + i * Math.PI / points - Math.PI / 2, q = i % 2 ? r * inner : r;
      return [x + q * Math.cos(a), y + q * Math.sin(a)];
    })), pivot: [r1(x), r1(y)] };
  },
  // A shaft of light pointing away from the origin: from radius a to b, half-width u to v.
  wedge(angle, a, b, u, v, origin = [0, 0]) {
    return kit.shape([[a, -u], [b, -v], [b, v], [a, u]].map(p => kit.turn(p, angle, origin)));
  },
  // A pointed oval lying along `angle` from its base: flame tongues, feathers, leaves.
  leaf(x, y, length, width, angle = -Math.PI / 2, belly = .38, bend = 0) {
    const side = sign => Array.from({ length: 13 }, (_, i) => {
      const t = i / 12, w = width / 2 * Math.sin(Math.PI * Math.pow(t, belly * 1.6 + .2)) * (1 - t * .25);
      return [t * length, sign * w + bend * length * t * t];
    });
    return kit.shape([...side(-1), ...side(1).reverse().slice(1, -1)].map(([px, py]) => kit.turn([px, py], angle, [x, y])));
  },
};

export async function effectDrawers() {
  const result = {};
  for (const e of effects) if (e.sticker) {
    const { default: draw } = await import(pathToFileURL(join(e.dir, 'draw.js')));
    if (typeof draw !== 'function') fail(`${e.name} 的 draw.js 缺少绘制函数`);
    result[e.name] = draw;
  }
  return result;
}

// Runs after every template and the dye, on its own wrappers, so it never fights a template's tweens.
export async function effectRuntime() {
  const implementations = [];
  for (const e of effects) {
    const { default: animate } = await import(pathToFileURL(join(e.dir, 'animate.js')));
    if (typeof animate !== 'function') fail(`${e.name} 缺少动画函数`);
    implementations.push(`${JSON.stringify(e.name)}:${animate.toString()}`);
  }
  return `const EFFECTS={${implementations.join(',\n')}};
const seeded=${seeded.toString()};
for(const el of document.querySelectorAll('.stanza')){
 if(!el.dataset.effect)continue;
 const [a,b]=JSON.parse(el.dataset.effectChars),sing=JSON.parse(el.dataset.effectSing),hits=JSON.parse(el.dataset.effectHits||'[]');
 const start=+el.dataset.start,end=start+(+el.dataset.duration),sung=sing[0][0],out=el.dataset.effectOut?+el.dataset.effectOut:end;
 // A word sung at the very end of its line starts a little early so the effect is seen before the line leaves.
 const word={start:Math.max(start+.1,sung-Math.max(0,Math.min(.7,1.2-(end-sung)))),end:sing[sing.length-1][1]};
 const fx=[];for(let i=a;i<b;i++)fx.push(document.getElementById(el.id+'-fx-'+i));
 // Coloured copies of each glyph of the word, one list per layer in the manifest.
 const echoes=Array.from({length:+(el.dataset.effectEchoes||0)},(_,k)=>fx.map((_,j)=>document.getElementById(el.id+'-echo-'+k+'-'+(a+j))));
 const body=el.dataset.effectSticker==='true'?document.getElementById(el.id+'-sticker'):null;
 const parts=body?Array.from({length:+body.dataset.parts},(_,k)=>document.getElementById(el.id+'-sp-'+k)):[];
 // Glyphs and echoes must be home by the tail; sticker parts must be gone by out, which may be after the line.
 EFFECTS[el.dataset.effect]({tl,fx,echoes,parts,body,sing,sung,word,hits,start,end,out:out-.1,tail:Math.min(end-.06,Math.max(word.end+.2,Math.min(end-.1,word.end+1.8))),
  rng:seeded(el.id+':'+el.dataset.effect),negated:el.dataset.effectNegated==='true'});
}`;
}
