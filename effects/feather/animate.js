export default function animate({ tl, fx, parts, word, tail }) {
  const at = word.start - .05, drift = Math.max(.8, tail - at - .7 - .16 * (parts.length - 1));
  parts.forEach((p, k) => {
    const L = +p.dataset.length, t = at + k * .16, side = k ? 1 : -1;
    tl.fromTo(p, { opacity: 0, strokeDashoffset: L, y: -6, rotation: 0, x: 0 }, { opacity: .75, strokeDashoffset: 0, y: 0, duration: .7, ease: 'sine.out' }, t);
    tl.to(p, { x: side * 12, y: 18, rotation: side * 14, duration: drift / 2, ease: 'sine.inOut' }, t + .7);
    tl.to(p, { x: -side * 6, y: 36, rotation: -side * 6, duration: drift / 2, ease: 'sine.inOut' }, t + .7 + drift / 2);
    tl.to(p, { opacity: 0, duration: .45, ease: 'sine.in' }, t + .7 + drift - .45);
  });
  // A small lift on the word, as if the feathers were shaken from it.
  fx.forEach((g, k) => {
    tl.to(g, { y: -7, duration: .35, ease: 'sine.out' }, at + k * .05);
    tl.to(g, { y: 0, duration: .6, ease: 'sine.inOut' }, at + .35 + k * .05);
  });
}
