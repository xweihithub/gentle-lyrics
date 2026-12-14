export default function animate({ tl, fx, word, tail, rng, negated }) {
  fx.forEach((g, k) => {
    const at = word.start + k * .06, tilt = (rng() < .5 ? -1 : 1) * (6 + rng());
    tl.to(g, { y: 12, rotation: tilt, scaleY: .92, duration: .55, ease: 'power2.in' }, at);
    if (negated) {
      tl.to(g, { y: -6, rotation: 0, scaleY: 1.06, duration: .45, ease: 'back.out(3)' }, at + .75);
      tl.to(g, { y: 0, scaleY: 1, duration: .4, ease: 'sine.inOut' }, at + 1.2);
    } else tl.to(g, { y: 0, rotation: 0, scaleY: 1, duration: .6, ease: 'sine.inOut' }, Math.max(at + .9, tail - .6));
  });
}
