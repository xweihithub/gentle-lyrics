import { seeded } from './effect-registry.mjs';

const r = v => Math.round(v * 100) / 100;
const clamp = v => Math.min(1, Math.max(0, v));

// How bright the scene is over the song, as [second, 0–1] keys: section sets the level, line energy shades it.
export function breath(config) {
  const total = config.duration, lines = config.lines.filter(line => Number.isFinite(line.plan?.energy));
  if (lines.length < 2) return [[0, .2], [r(total * .45), .5], [r(total), .85]];
  const energy = lines.map(line => line.plan.energy), low = Math.min(...energy), span = Math.max(...energy) - low || 1;
  const raw = energy.map(e => (e - low) / span);
  const smooth = raw.map((v, i) => (raw[i - 1] ?? v) * .25 + v * .5 + (raw[i + 1] ?? v) * .25);
  const settled = { chorus: .82, verse: .22, instrumental: .3 };
  const level = (time, lift, peak) => {
    const base = settled[config.sections.find(part => time >= part.start && time < part.end)?.type];
    return clamp((base === undefined ? lift : base * .6 + lift * .4) + (peak ? .08 : 0));
  };
  const keys = [[0, r(level(0, smooth[0], false) * .6)]];
  const add = (time, value) => { if (time > keys.at(-1)[0] + .3 && time < total - .3) keys.push([r(time), r(value)]); };
  lines.forEach((line, i) => {
    const before = lines[i - 1];
    if (before && line.start - before.end > 6) add((before.end + line.start) / 2, level((before.end + line.start) / 2, (smooth[i - 1] + smooth[i]) / 2, false) * .8);
    add((line.start + line.end) / 2, level((line.start + line.end) / 2, smooth[i], line.plan.tier === 'peak'));
  });
  keys.push([r(total), r(keys.at(-1)[1] * .7)]);
  return keys;
}

const skies = [
  ['暮蓝', '#153561', '#5285aa', '#ffae8d'],
  ['碧潮', '#10395a', '#419698', '#ffbd88'],
  ['晚樱', '#352e64', '#947eaa', '#ffa691'],
  ['星湾', '#173663', '#5588bb', '#ffad78'],
];

export function backdrop(config) {
  const rng = seeded('backdrop:' + (config.background?.seed ?? config.song.title + '/' + config.song.artist));
  const [sky, mid, mist, rim] = skies[Math.floor(rng() * skies.length)];
  const coast = Math.floor(rng() * 4);
  const name = sky + ' · ' + ['松岛','远岬','群峰','灯港'][coast];
  const scene = {
    coast, seed: Math.floor(rng() * 1e8), duration: config.duration,
    light: breath(config), choruses: [], breaks: [], accents: [],
  };
  for (const { type, start, end } of config.sections ?? []) {
    if (type === 'chorus') scene.choruses.push([start, end]);
    if (type === 'instrumental') scene.breaks.push([start, end]);
  }
  for (const line of config.lines) {
    if (line.plan?.tier === 'peak' || line.motion === '飞升消失') {
      scene.accents.push(line.motionParams?.accentAt ?? (line.start + line.end) / 2);
    }
  }
  const markup = `<div id="landscape-camera" class="landscape-camera" data-look="${name}" data-breath="${JSON.stringify(scene.light)}" data-layout-ignore="true">
    <div class="sky" style="background:linear-gradient(180deg,transparent 0%,${mid} 38%,${mist} 57%,${rim} 67%)"></div>
    <div class="sky" id="bd-bright" style="background:linear-gradient(180deg,#302153 0%,#293d74 40%,#c5758b 56%,#ffb26b 64%)"></div>
    <canvas class="night-sea" id="night-sea" width="1080" height="1920" data-layout-allow-overflow="true" data-scene='${JSON.stringify(scene)}'></canvas>
    <svg id="bd-dust" class="sky" width="1080" height="1920" aria-hidden="true" fill="#ffdf98">${Array.from({length:22},(_,i)=>`<circle id="ember-${i}" cx="${r(rng()*1080)}" cy="${r(1020+rng()*860)}" r="${r(1+rng()*2.2)}"/>`).join('')}</svg>
  </div>`;
  return { markup, name };
}

// Bundled with the composition. Both Studio and offline frame captures are absolute-time clocks.
export function animateSky(tl, total, seeded, paintSea) {
  const camera = document.getElementById('landscape-camera');
  const light = JSON.parse(camera.dataset.breath);
  tl.fromTo('#landscape-camera',{scale:1.025,x:-9},{scale:1.052,x:12,duration:total-.01,ease:'sine.inOut'},0);
  light.forEach(([t,v],i)=>{
    for (const [id, value] of [['#bd-bright',v],['#bd-dust',Math.min(1,Math.max(0,(v-.5)/.35))]]) {
      if(i) tl.to(id,{opacity:value,duration:t-light[i-1][0],ease:'sine.inOut'},light[i-1][0]);
      else tl.set(id,{opacity:value},0);
    }
  });
  for(let i=0;i<22;i++){
    const n=Math.max(1,Math.round(total/(4+i%6)));
    tl.fromTo('#ember-'+i,{opacity:0,x:0,y:0},{opacity:.9,x:18+i*2,y:-34-i*3,duration:(total-.01)/n,ease:'sine.inOut',repeat:n-1,yoyo:true},0);
  }
  const canvas=document.getElementById('night-sea');
  if (!canvas.getContext) return;
  const repaint=paintSea(canvas,JSON.parse(canvas.dataset.scene),seeded);
  camera.repaint=repaint;
  const draw=t=>{if(camera.style.visibility!=='hidden')repaint(t);};
  const clock={get seconds(){return 0;},set seconds(t){draw(t);}};
  tl.fromTo(clock,{seconds:0},{seconds:total,duration:total,ease:'none'},0);
  window.addEventListener('hf-seek',e=>draw(e.detail.time));
  draw(0);
}
