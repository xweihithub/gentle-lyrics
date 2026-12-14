export default function draw({ rng, kit, half }) {
  return [-56, -70, -84].map((y0, k) => {
    const a = -half - 96 - rng() * 30 + k * 18, b = half + 4 + rng() * 26 - k * 14, phase = rng() * 6.28, r = 7 + rng() * 4;
    const points = Array.from({ length: 41 }, (_, i) => {
      const t = i / 40;
      return [a + (b - a) * t, y0 + 4.5 * Math.sin(phase + t * 7.5) * (1 - t * .5)];
    });
    // The streak ends in a small curl that leaves tangent to the stroke.
    const [ex, ey] = points.at(-1), v = k % 2 ? 1 : -1, cy = ey + v * r;
    for (let i = 1; i <= 20; i++) {
      const u = i / 20, th = -v * Math.PI / 2 + v * u * Math.PI * 1.6, rr = r * (1 - u * .45);
      points.push([ex + rr * Math.cos(th), cy + rr * Math.sin(th)]);
    }
    return { role: 'streak', ...kit.poly(points), width: k === 1 ? 2 : 1.6 };
  });
}
