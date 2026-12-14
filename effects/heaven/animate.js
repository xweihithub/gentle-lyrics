export default function animate({ tl, fx, echoes, parts, word, tail, out, rng }) {
  const at = word.start - .1, [aura, lit] = echoes, by = role => parts.filter(p => p.dataset.role === role);
  const home = Math.max(at + .5, tail - .5), settle = Math.max(.15, Math.min(.45, tail - home)), dusk = Math.min(out - .2, Math.max(at + 1, out - .9)), fade = out - dusk;

  // The sky opens above the word and the clouds part.
  const [sky] = by('sky');
  tl.fromTo(sky, { opacity: 0, scale: .55 }, { opacity: 1, scale: 1, duration: .9, ease: 'power2.out' }, at);
  tl.to(sky, { opacity: 0, duration: fade, ease: 'sine.in' }, dusk);
  by('cloud').forEach((p, k) => {
    const t = at + k * .09, drift = +p.dataset.drift;
    tl.fromTo(p, { x: -drift * 1.4, y: 10 }, { x: 0, y: 0, duration: .8, ease: 'power2.out' }, t);
    tl.to(p, { x: drift, duration: Math.max(.1, out - t - .8), ease: 'none' }, t + .8);
    tl.fromTo(p, { opacity: 0 }, { opacity: 1, duration: .6, ease: 'sine.out' }, t);
    tl.to(p, { opacity: 0, duration: fade, ease: 'sine.in' }, dusk);
  });

  // Light pours down through the gap onto the word and breathes.
  by('beam').forEach((p, k) => {
    const t = at + .2 + k * .06, peak = +p.dataset.peak, turn = +p.dataset.turn, mid = (t + .7 + dusk) / 2;
    tl.fromTo(p, { opacity: 0, scale: .25 }, { opacity: peak, scale: 1, duration: .7, ease: 'power3.out' }, t);
    tl.fromTo(p, { rotation: -turn }, { rotation: turn, duration: out - t, ease: 'sine.inOut' }, t);
    if (mid - t - .7 > .1) {
      tl.to(p, { opacity: peak * (k % 2 ? .55 : 1), duration: mid - t - .7, ease: 'sine.inOut' }, t + .7);
      tl.to(p, { opacity: peak * (k % 2 ? 1 : .55), duration: dusk - mid, ease: 'sine.inOut' }, mid);
    }
    tl.to(p, { opacity: 0, duration: fade, ease: 'sine.in' }, dusk);
  });
  by('glint').forEach(p => {
    const fall = +p.dataset.fall;
    let t = at + .5 + rng() * Math.max(.2, (dusk - at) * .5);
    for (let n = 0; n < 2 && t + .8 < out; n++) {
      tl.fromTo(p, { y: 0, scale: 0, rotation: 0 }, { y: fall, scale: 1, rotation: 60, duration: .8, ease: 'sine.out' }, t);
      tl.fromTo(p, { opacity: 0 }, { opacity: 1, duration: .25, ease: 'power2.out' }, t);
      tl.to(p, { opacity: 0, duration: .45, ease: 'sine.in' }, t + .35);
      t += .95 + rng() * .5;
    }
  });

  // The word is lit from above and floats up a little while the light is on it.
  fx.forEach((g, k) => {
    const t = at + .3 + k * .07, all = [g, aura[k], lit[k]], hold = home - t - .7;
    tl.to(all, { y: -12, scale: 1.06, duration: .7, ease: 'sine.out' }, t);
    if (hold > .2) {
      tl.to(all, { y: -8, duration: hold / 2, ease: 'sine.inOut' }, t + .7);
      tl.to(all, { y: -12, duration: hold / 2, ease: 'sine.inOut' }, t + .7 + hold / 2);
    }
    tl.to(all, { y: 0, scale: 1, duration: settle, ease: 'sine.inOut' }, home);
    tl.fromTo([aura[k], lit[k]], { opacity: 0 }, { opacity: 1, duration: .6, ease: 'sine.out' }, t);
    tl.to([aura[k], lit[k]], { opacity: 0, duration: settle, ease: 'sine.in' }, home);
  });
}
