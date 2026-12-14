export default function animate({ tl, fx, parts, word }) {
  const gust = word.start - .08;
  parts.forEach((p, k) => {
    const L = +p.dataset.length, at = gust - .28 + k * .09;
    tl.fromTo(p, { opacity: 0, strokeDashoffset: L, x: -24 }, { opacity: .62, strokeDashoffset: 0, x: 8, duration: .55, ease: 'power2.out' }, at);
    tl.to(p, { opacity: 0, strokeDashoffset: -L * .92, x: 48, duration: .72, ease: 'sine.in' }, at + .6);
  });
  // Bent from the root: lean with the gust, overshoot back, then settle.
  fx.forEach((g, k) => {
    const at = gust + k * .07;
    tl.to(g, { rotation: 6, skewX: -11, x: 5, duration: .3, ease: 'power2.out' }, at);
    tl.to(g, { rotation: -3, skewX: 5, x: -2, duration: .5, ease: 'sine.inOut' }, at + .3);
    tl.to(g, { rotation: 1.5, skewX: -2.5, x: 1, duration: .48, ease: 'sine.inOut' }, at + .8);
    tl.to(g, { rotation: 0, skewX: 0, x: 0, duration: .5, ease: 'sine.out' }, at + 1.28);
  });
}
