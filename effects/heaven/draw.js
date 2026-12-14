// A flat-bottomed cloud as one filled outline: four puffs standing on a rounded base, all wound the same way so they merge.
function cloud(kit, x, y, w) {
  const puffs = [[-.3, -.08, .18], [-.07, -.2, .26], [.18, -.14, .22], [.36, -.05, .15]], r = Math.round(w * .08), a = Math.round(x - w * .42), b = Math.round(x + w * .42);
  return { d: puffs.map(([px, py, pr]) => kit.circle(x + px * w, y + py * w, pr * w).d).join('') + `M${a} ${Math.round(y)}a${r} ${r} 0 0 0 0 ${r * 2}H${b}a${r} ${r} 0 0 0 0 ${-r * 2}Z`, pivot: [x, y] };
}

export default function draw({ rng, kit, half, frame }) {
  // The opening in the sky sits above the word, pulled inwards when the word is near an edge of the frame.
  const sx = Math.max(Math.min(0, frame.right - 250), frame.left + 250), sy = -310, long = 60 - sy;
  const parts = [
    { role: 'sky', ...kit.circle(sx, sy - 10, 235), fill: { radial: [sx, sy - 10, 235], stops: [[0, '#BDE0F4', .9], [.5, '#CBE6F3', .55], [1, '#DCEEF4', 0]] } },
  ];
  const light = { radial: [sx, sy, long + 20], stops: [[0, '#FFF3C2', 0], [.14, '#FBE19A', .75], [.7, '#F5CE74', .4], [1, '#F5CE74', 0]] };
  const beams = 6;
  for (let k = 0; k < beams; k++) {
    // Each shaft leaves the gap between the clouds at its own place, so the light falls as a curtain, not a cone.
    const u = k / (beams - 1) * 2 - 1, from = [sx + u * 42, sy], tx = u * (half + 46) + (rng() - .5) * 16, angle = Math.atan2(40 - sy, tx - from[0]), broad = k % 2 === 0;
    parts.push({ role: 'beam', ...kit.wedge(angle, 40, (40 - sy) / Math.sin(angle) + 20, broad ? 9 : 5, broad ? 26 + rng() * 8 : 13 + rng() * 5, from), fill: light, blur: 3.5, pivot: from,
      data: { peak: broad ? .75 : .55, turn: Math.round((k % 2 ? -1 : 1) * (1.2 + rng()) * 10) / 10 } });
  }
  const white = ['#FFFFFF', '#FFFFFF', '#EAD7D6'];
  for (const [dx, dy, w, drift] of [[26, -66, 124, 10], [-112, 12, 214, -26], [118, 32, 176, 26]])
    parts.push({ role: 'cloud', ...cloud(kit, sx + dx, sy + dy, w), fill: white, blur: 1.2, data: { drift } });
  // Glints drifting down the light onto the word.
  for (let k = 0; k < 8; k++) {
    const u = .25 + rng() * .7, x = sx + (rng() * 2 - 1) * (half + 30) * u * .9 - sx * u, y = sy + (20 - sy) * u;
    parts.push({ role: 'glint', ...kit.star(x, y, 9 + rng() * 9, .16), fill: '#FFFBE6', stroke: '#F0C766', width: 1, front: true, data: { fall: Math.round(18 + rng() * 22) } });
  }
  return parts;
}
