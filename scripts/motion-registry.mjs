import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';

export const motionRoot = fileURLToPath(new URL('../motions/', import.meta.url));
export function discoverMotions(root = motionRoot) {
  const seen = new Set();
  return readdirSync(root, { withFileTypes: true }).filter(e => e.isDirectory()).map(entry => {
    const dir = join(root, entry.name);
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
    if (!/^[a-z][a-z0-9_]*$/.test(manifest.id) || manifest.id !== entry.name) throw new Error(`模板目录与 id 不一致：${entry.name}`);
    if (typeof manifest.name!=='string' || !manifest.name || /[<>"&]/.test(manifest.name) || seen.has(manifest.name)) throw new Error(`模板名称为空、无效或重复：${manifest.name}`);
    seen.add(manifest.name);
    for (const key of ['referenceDuration', 'minDuration', 'maxChars']) if (!(manifest[key] > 0)) throw new Error(`${manifest.name} 的 ${key} 无效`);
    if (!(manifest.accent > 0 && manifest.accent < manifest.referenceDuration)) throw new Error(`${manifest.name} 的动作重点无效`);
    if(!manifest.controls || Object.entries(manifest.controls).some(([k,v])=>!['accentAt','intensity','closeSpread','closeSqueeze'].includes(k)||typeof v!=='boolean'))throw new Error(`${manifest.name} 的 controls 无效`);
    if(!Number.isFinite(manifest.energy)||manifest.energy<0||manifest.energy>1)throw new Error(`${manifest.name} 的 energy 无效`);
    if(manifest.timing!==undefined){
      const timing=manifest.timing;
      if(!timing||typeof timing!=='object'||Array.isArray(timing))throw new Error(`${manifest.name} 的 timing 无效`);
      for(const key of ['stagger','attack','entryEnd'])if(timing[key]!==undefined&&(!Number.isFinite(timing[key])||timing[key]<0))throw new Error(`${manifest.name} 的 timing.${key} 无效`);
      if(manifest.accent+(timing.stagger??0)*(manifest.maxChars-1)>=manifest.referenceDuration)throw new Error(`${manifest.name} 的逐字重点超出模板时长`);
      if(timing.variants!==undefined&&(!Array.isArray(timing.variants)||timing.variants.some(v=>!Array.isArray(v.controls)||!v.controls.length||v.controls.some(k=>!manifest.controls[k])||!(v.accent>0&&v.accent<manifest.referenceDuration)||['attack','entryEnd'].some(k=>v[k]!==undefined&&(!Number.isFinite(v[k])||v[k]<0)))))throw new Error(`${manifest.name} 的 timing.variants 无效`);
    }
    return { ...manifest, ...JSON.parse(readFileSync(join(dir, 'example.json'), 'utf8')), dir };
  }).sort((a,b) => a.order-b.order || a.id.localeCompare(b.id));
}
export const catalog = discoverMotions();
export const motions = Object.fromEntries(catalog.map(m => [m.name, m.features ?? {}]));
export const publicCatalog = () => catalog.map(({ dir, ...m }) => m);
// Self-contained so the same implementation can be bundled into the offline
// composition. A staggered template anchors the first highlighted glyph.
export function referenceAccent(meta,index=0,params={}) {
  const variant=(meta.timing?.variants??[]).find(v=>v.controls.some(key=>params[key]!==undefined));
  return (variant?.accent??meta.accent)+(meta.timing?.stagger??0)*Math.max(0,index);
}
export function alignedClock(meta,index,params,at,length) {
  const variant=(meta.timing?.variants??[]).find(v=>v.controls.some(key=>params[key]!==undefined));
  const a=(variant?.accent??meta.accent)+(meta.timing?.stagger??0)*Math.max(0,index);
  const anchor=params.accentAt-at,r=meta.referenceDuration;
  // Preserve a short readable entrance and the authored attack. Extra time
  // becomes a hold before the attack rather than slow motion across the line.
  const attack=Math.min(variant?.attack??meta.timing?.attack??.35,a);
  const attackStart=a-attack;
  const entry=Math.min(variant?.entryEnd??meta.timing?.entryEnd??.8,attackStart);
  const rate=Math.min(1,length/r);
  const attackTime=Math.min(attack*rate,anchor*.48);
  const before=anchor-attackTime;
  const entryTime=Math.min(entry*rate,before*.82);
  const knots=[[0,0]];
  if(entry>0)knots.push([entry,entryTime]);
  if(attackStart>entry)knots.push([attackStart,before]);
  knots.push([a,anchor],[r,length]);
  return t=>{
    let i=1;while(i<knots.length-1&&t>knots[i][0])i++;
    const [x0,y0]=knots[i-1],[x1,y1]=knots[i];
    return at+y0+(t-x0)/(x1-x0)*(y1-y0);
  };
}
export async function motionStructures(){
  const result={};
  for(const m of catalog){const file=join(m.dir,'structure.js');result[m.name]=existsSync(file)?(await import(pathToFileURL(file))).default:{};}
  return result;
}

export const glyphSpacing = 84;
// The soft edge spans part of the next glyph as it crosses the space between them.
export const dyeFeather = .45;

// Average the sung position over a short time window. Integrating the original
// linear ramps preserves a steady beat exactly and blends changes in speed.
function dyeFront(times, positions, radius) {
  const count = times.length - 1, end = times[count];
  const areas = [0];
  for (let i = 0; i < count; i++) {
    areas.push(areas[i] + (positions[i] + positions[i + 1]) / 2 * (times[i + 1] - times[i]));
  }
  function area(t) {
    // Reflect the path at each end so the first onset and last release stay exact.
    if (t < 0) return area(-t) + 2 * positions[0] * t;
    if (t > end) return area(2 * end - t) + 2 * positions[count] * (t - end);
    let i = 0;
    while (i < count && times[i + 1] <= t) i++;
    if (i === count) return areas[count];
    const dt = t - times[i];
    const distance = positions[i + 1] - positions[i];
    return areas[i] + dt * (positions[i] + .5 * distance * dt / (times[i + 1] - times[i]));
  }
  return t => (area(t + radius) - area(t - radius)) / (2 * radius);
}

function animateDye(tl, el, sing, spacing) {
  for (let first = 0; first < sing.length;) {
    let stop = first + 1;
    // Short gaps belong to the phrase. A real rest holds the completed word.
    while (stop < sing.length && sing[stop][0] - sing[stop - 1][1] < .7) stop++;
    const start = sing[first][0], count = stop - first;
    const times = sing.slice(first, stop).map(([onset]) => onset - start);
    const end = sing[stop - 1][1] - start;
    times.push(end);
    const masks = Array.from({length:count}, (_, i) => {
      const rect = document.getElementById(el.id + '-sweep-' + (first + i));
      const from = +rect.dataset.from, to = +rect.dataset.to;
      const half = (to - from) / (2 * spacing);
      return {rect, from, to, left:i + .5 - half, right:i + .5 + half};
    });
    const positions = times.map((_, i) => i);
    positions[0] = Math.min(0, masks[0].left);
    positions[count] = Math.max(count, masks[count - 1].right);
    const radius = Math.min(.22, end / 2);
    const front = dyeFront(times, positions, radius);
    for (const {rect, from, to, left, right} of masks) {
      if (!end) {
        tl.set(rect, {attr:{x:to}}, start);
        continue;
      }
      const begin = Math.max(0, times[Math.max(0, Math.floor(left))] - radius);
      const finish = Math.min(end, times[Math.min(count, Math.ceil(right))] + radius);
      const ease = p => Math.max(0, Math.min(1, (front(begin + p * (finish - begin)) - left) / (right - left)));
      tl.fromTo(rect, {attr:{x:from}}, {attr:{x:to}, duration:finish - begin, ease}, start + begin);
    }
    first = stop;
  }
}

// Animate the line on its own layer. Word art follows its baseline but is free
// to finish after the lyric has left. No tween touches the timing clip itself.
function animatePhrase(tl, el, at, length, params) {
  const shape=el.dataset.entrance, scale=+el.dataset.size, end=at+length;
  const [x,y,rotation,zoom]={
    rise:[0,38,0,.995], drift:[-42,11,-1.6,1], sweep:[-55,18,-2,.98],
    swell:[0,26,0,.9], refrain:[0,48,-1.5,.87], drop:[0,-18,0,1.03],
  }[shape];
  const duration=Math.min(shape==='refrain'?.56:.43,length*.29);
  const exit=Math.min(.23,length*.15);
  const target='#'+el.id+'-phrase';
  const layers=[target];
  if(el.dataset.effectSticker) {
    layers.push('#'+el.id+'-sticker-phrase');
    if(el.dataset.front)layers.push('#'+el.id+'-sticker-front-phrase');
  }
  for(const layer of layers){
    tl.fromTo(layer,{x,y,rotation,scale:scale*zoom},
      {x:0,y:0,rotation:0,scale,duration,ease:'power3.out'},at);
  }
  tl.fromTo(target,{opacity:at===0?.9:.18},{opacity:1,duration:duration*.46,ease:'power2.out'},at);
  tl.to(target,{opacity:0,y:shape==='drift'?-11:-24,x:shape==='sweep'?30:0,
    duration:exit,ease:'power2.in'},end-exit);
  if(!el.dataset.pen)return;
  const pen='#'+el.id+'-pen', ink='#'+el.id+'-ink', nib='#'+el.id+'-nib';
  const start=Math.max(at,Math.min(end-length*.15,(params.accentAt??at+length*.55)-.08));
  const d=Math.min(.52,(end-start)*.62);
  tl.fromTo(pen,{opacity:0},{opacity:1,duration:d*.3,ease:'sine.out'},start);
  tl.fromTo(ink,{attr:{'stroke-dashoffset':1}},{attr:{'stroke-dashoffset':0},duration:d,ease:'power2.out'},start);
  tl.fromTo(nib,{x:0,scale:.55},{x:+el.dataset.pen,y:-2,scale:1.1,duration:d,ease:'power2.out'},start);
  tl.to(nib,{scale:.56,rotation:90,duration:d*.46,ease:'sine.out'},start+d);
}

// Bundle trusted local modules at build time. Rendered compositions never fetch code.
export async function motionRuntime() {
  const implementations = [];
  for (const motion of catalog) {
    const { default: animate } = await import(pathToFileURL(join(motion.dir, 'animation.js')));
    if (typeof animate !== 'function') throw new Error(`${motion.name} 缺少动画函数`);
    implementations.push(`${JSON.stringify(motion.name)}:${animate.toString()}`);
  }
  return `const total=+document.getElementById('lake-environment').dataset.duration;
const glyphs=selector=>[...document.querySelectorAll(selector)];
const strong=g=>g.dataset.emphasis==='true';
const slot=(i,n,step)=>420+(i-(n-1)/2)*step;
const DESCRIPTORS=${JSON.stringify(publicCatalog())};
const MOTIONS={${implementations.join(',\n')}};
const referenceAccent=${referenceAccent.toString()};
const alignedClock=${alignedClock.toString()};
const dyeFront=${dyeFront.toString()};
const animateDye=${animateDye.toString()};
const animatePhrase=${animatePhrase.toString()};
for(const el of document.querySelectorAll('.stanza')){
 const meta=DESCRIPTORS.find(m=>m.name===el.dataset.motion),at=+el.dataset.start,length=+el.dataset.duration;
 const params=JSON.parse(el.dataset.motionParams||'{}'),ratio=length/meta.referenceDuration;
 let clock=t=>at+t*ratio;
 if(meta.controls.accentAt && Number.isFinite(params.accentAt)){
  const focus=glyphs('#'+el.id+' .glyph').findIndex(strong);
  const anchor=params.accentAt-at,a=referenceAccent(meta,focus,params),r=meta.referenceDuration;
  clock=el.dataset.wordAligned==='true'?alignedClock(meta,focus,params,at,length):t=>at+(t<=a?t/a*anchor:anchor+(t-a)/(r-a)*(length-anchor));
 }
 const proxy={};
 for(const method of ['to','fromTo']) proxy[method]=(...args)=>{
  const p=args.pop(),vars=args.pop();
  tl[method](...args,{...vars,duration:clock(p+(vars.duration||0))-clock(p)},clock(p));
  return proxy;
 };
 animatePhrase(tl,el,at,length,params);
 MOTIONS[meta.name]({tl:proxy,glyphs,strong,slot,row:el.id,L:{t:t=>t,d:d=>d},intensity:meta.controls.intensity?(params.intensity??1):1,params,sung:!!el.dataset.sing});
 if(el.dataset.sing) animateDye(tl,el,JSON.parse(el.dataset.sing),${glyphSpacing});
}`;
}
