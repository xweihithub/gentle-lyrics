// Concentric sound arcs opening upward from the word, clear of the neighbouring characters.
export default function draw({ kit, half }) {
  const base = Math.max(36, half * .55);
  return [0, 1, 2].map(i => {
    const r = base + i * 17, span = .62 - i * .08;
    return { role: 'arc', ...kit.curve(t => {
      const th = -Math.PI / 2 + (t - .5) * 2 * span;
      return [r * Math.cos(th), -14 + r * Math.sin(th)];
    }, 20), width: 2.4 - i * .3 };
  });
}
