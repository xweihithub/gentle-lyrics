const r = n => Math.round(n * 1000) / 1000;

// Per-character [start, end] in song seconds. Characters the aligner skipped are
// placed between their neighbours for display only; words are never rewritten.
function singTimes(line) {
  const n = [...line.text].length, times = Array(n).fill(null);
  for (const w of line.words ?? []) {
    const span = w.charEnd - w.charStart, step = (w.end - w.start) / span;
    for (let c = w.charStart; c < w.charEnd; c++) times[c] = [w.start + (c - w.charStart) * step, w.start + (c - w.charStart + 1) * step];
  }
  if (!times.some(Boolean)) return [];
  for (let c = 0; c < n; c++) {
    if (times[c]) continue;
    const prev = times.slice(0, c).findLast(Boolean), next = times.slice(c + 1).find(Boolean);
    const start = prev ? prev[1] : Math.max(line.start, next[0] - .2);
    const end = next ? Math.max(start, next[0]) : Math.min(line.end, start + .3);
    times[c] = [start, end];
  }
  return times.map(([s, e]) => [r(s), r(e)]);
}

export default {
  verseAttributes: ({ line }) => {
    const times = singTimes(line);
    return (times.length ? ` data-sing="${JSON.stringify(times)}"` : '') + (line.accentSource === 'beat' ? ' data-sing-beat="true"' : '');
  },
  glyph: ({ id, index, text, fill, emphasis }) => {
    const size = emphasis ? 84 : 76;
    return `<clipPath id="${id}-sung-${index}" clipPathUnits="userSpaceOnUse"><rect id="${id}-sweep-${index}" x="${-size * .58}" y="${-size * 1.05}" width="0" height="${size * 1.45}"/></clipPath>`
      + `<g class="sung" fill="${fill}" clip-path="url(#${id}-sung-${index})" data-layout-ignore="true" data-width="${size * 1.16}">${text}</g>`;
  },
};
