export default function animate({ tl, fx, parts, sing, word, hits, tail }) {
  let pulses = hits.filter(t => t >= word.start - .06 && t <= tail - .6);
  if (pulses.length < 2) pulses = sing.map(([s]) => s).concat(word.end + .2);
  pulses = pulses.filter((t, i, all) => !i || t - all[i - 1] >= .34).slice(0, 4);
  pulses.forEach((t, j) => {
    const gap = Math.min(.7, (pulses[j + 1] ?? t + .7) - t);
    fx.forEach(g => {
      tl.to(g, { scale: 1.11, y: -3, duration: .09, ease: 'power2.out' }, t);
      tl.to(g, { scale: 1, y: 0, duration: Math.min(.3, gap - .1), ease: 'sine.out' }, t + .09);
    });
    parts.forEach((p, ring) => {
      const at = t + ring * .06, L = +p.dataset.length;
      if (j === 0) tl.fromTo(p, { opacity: 0, y: 0, scale: 1, strokeDashoffset: L }, { opacity: .8, strokeDashoffset: 0, duration: .12, ease: 'power1.out' }, at);
      else {
        tl.set(p, { y: 0, scale: 1 }, at);
        tl.to(p, { opacity: .8, duration: .08, ease: 'none' }, at);
      }
      tl.to(p, { opacity: 0, y: -16, scale: 1.18, duration: Math.min(.55, gap - .16), ease: 'sine.out' }, at + .12);
    });
  });
}
