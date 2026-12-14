export default function animate({ tl, fx, word, hits, tail }) {
  // The last glyph's settle must finish by the tail.
  const last = tail - .74 - .03 * (fx.length - 1);
  let beats = hits.filter(t => t >= word.start - .06 && t <= last);
  // Without enough drum hits, three jumps are squeezed into whatever room the line leaves.
  const step = Math.max(.18, Math.min(.4, (last - word.start) / 2));
  if (beats.length < 3) beats = [0, 1, 2, 3, 4].map(d => word.start + d * step).filter(t => t <= last + 1e-6);
  beats = beats.filter((t, i, all) => !i || t - all[i - 1] >= .17).slice(0, 6);
  if (!beats.length) beats = [Math.min(word.start, last)];
  fx.forEach((g, k) => {
    beats.forEach((t, j) => {
      const s = (j + k) % 2 ? 1 : -1, gap = Math.min(.44, (beats[j + 1] ?? t + .44) - t), at = t + k * .03;
      tl.to(g, { y: -24 - k % 2 * 8, x: 7 * s, rotation: 17 * s, scale: 1.2, duration: gap * .38, ease: 'power2.out' }, at);
      tl.to(g, { y: 3, x: -3 * s, rotation: -6 * s, scale: .94, duration: gap * .52, ease: 'power2.in' }, at + gap * .38);
    });
    tl.to(g, { y: 0, x: 0, rotation: 0, scale: 1, duration: .34, ease: 'back.out(2.2)' }, beats.at(-1) + .4 + k * .03);
  });
}
