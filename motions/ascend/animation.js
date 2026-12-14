export default function animate({ tl, glyphs, strong, row, L, intensity = 1 }) {
  const amp = value => value * intensity;
  const letters = glyphs(`#${row} .glyph`);
  letters.forEach((glyph, index) => {
    // Keep the whole sentence readable before the emphasized word takes off.
    const entry = Math.min(index * .035, .3);
    tl.fromTo(glyph, { opacity: 0, y: amp(14) }, {
      opacity: 1, y: 0, duration: L.d(.4), ease: 'sine.out',
    }, L.t(entry));

    const solid = glyph.querySelector('.solid');
    if (!strong(glyph)) {
      tl.to(solid, { opacity: 0, duration: L.d(.46), ease: 'sine.in' }, L.t(2.62));
      return;
    }

    // The highlight travels as one word: a gentle lift, then continuous ascent.
    // Its opacity only falls after a visible climb; it never returns to the line.
    tl.to(glyph, { y: amp(-48), duration: L.d(.38), ease: 'power1.in' }, L.t(1.42));
    tl.to(glyph, { y: amp(-520), duration: L.d(1.28), ease: 'power1.in' }, L.t(1.8));
    tl.to(solid, { opacity: 0, duration: L.d(.75), ease: 'sine.in' }, L.t(2.35));

    // Light outlines trail the moving letters, and clear before the clip ends.
    for (const [selector, offset, opacity] of [
      ['.ghost:not(.ghost-far)', 28, .24], ['.ghost-far', 55, .1],
    ]) {
      const ghost = glyph.querySelector(selector);
      tl.fromTo(ghost, { opacity: 0, y: 0 }, {
        opacity: opacity * intensity, y: amp(offset), duration: L.d(.35), ease: 'sine.out',
      }, L.t(1.8));
      tl.to(ghost, { opacity: 0, y: amp(offset * 1.5), duration: L.d(.65), ease: 'sine.in' }, L.t(2.45));
    }
  });
}
