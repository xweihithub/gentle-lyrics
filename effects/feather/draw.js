// One continuous stroke: the shaft with barbs zigzagging out and back, so it can be drawn on.
function feather(kit, rng, at, angle, size) {
  const n = 9, points = [[0, size * .55]];
  for (let j = 0; j <= n; j++) {
    const s = j / n, y = size * (.4 - s * .9), x = 3.5 * Math.sin(Math.PI * s), barb = size * .2 * Math.sin(Math.PI * Math.min(1, s * 1.15)) ** .8;
    points.push([x, y]);
    if (j < n) for (const side of [-1, 1]) points.push([x + side * barb, y + barb * .55 + rng() * 1.5], [x, y]);
  }
  return { role: 'feather', ...kit.poly(points.map(p => kit.turn(p, angle, at))), width: 1.5 };
}

export default function draw({ rng, kit, half }) {
  return [feather(kit, rng, [-half - 46, -46], -.5, 62), feather(kit, rng, [half + 50, -14], .55, 52)];
}
