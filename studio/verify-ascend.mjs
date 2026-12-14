import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';

const output = new URL('./.data/verification/ascend/', import.meta.url).pathname;
const apply = process.argv.includes('--apply');
mkdirSync(output, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.HYPERFRAMES_BROWSER_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  const ready = () => page.waitForFunction(() => {
    const p = document.getElementById('player');
    return p?.ready && p.painted && document.getElementById('preview-loading').hidden && !document.body.classList.contains('busy');
  }, { timeout: 45000 });
  const action = async (path, callback) => {
    const [response] = await Promise.all([page.waitForResponse(r => r.url().endsWith(path) && r.request().method() === 'POST'), callback()]);
    const result = await response.json();
    assert.ok(response.ok(), JSON.stringify(result));
    await page.waitForFunction(src => document.getElementById('player').getAttribute('src') === src, {}, result.previewURL);
    await ready();
    await page.waitForFunction(src => [...document.querySelector('hyperframes-player').shadowRoot.querySelectorAll('iframe')]
      .some(frame => frame.contentDocument?.readyState === 'complete' && new URL(frame.contentWindow.location.href).searchParams.get('v') === new URL(src, location.href).searchParams.get('v')), {}, result.previewURL);
  };
  const slider = value => action('/api/preview', () => page.$eval('#intensity', (el, v) => {
    el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  }, String(value)));
  const sample = async time => {
    await page.evaluate(time => { const p = document.getElementById('player'); p.pause(); p.currentTime = time; }, time);
    const url = await page.$eval('#player', p => new URL(p.getAttribute('src'), location.href).href);
    const frame = page.frames().find(f => f.url().includes('/api/projects/lyrics-studio/preview') && new URL(f.url()).searchParams.get('v') === new URL(url).searchParams.get('v'));
    await frame.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    return frame.evaluate(() => ({
      motion: document.getElementById('three').dataset.motion,
      glyphs: [...document.querySelectorAll('#three .glyph')].map(g => ({
        emphasis: g.dataset.emphasis === 'true',
        y: Number(gsap.getProperty(g, 'y')),
        opacity: Number(getComputedStyle(g.querySelector('.solid')).opacity),
        trails: [...g.querySelectorAll('.ghost')].map(n => Number(getComputedStyle(n).opacity)),
      })),
      fonts: [...document.fonts].map(f => f.status),
    }));
  };
  await page.goto('http://localhost:3036/?line=three', { waitUntil: 'networkidle2' }); await ready();
  const before = await page.evaluate(async () => (await fetch('/api/state')).json());
  writeFileSync(output + 'before-state.json', JSON.stringify(before, null, 2));
  await action('/api/preview', () => page.click('[data-motion="飞升消失"]'));
  assert.equal(await page.$eval('#intensity-label', e => e.textContent), '飞升高度');
  await slider(.4); const low = await sample(10.4);
  await slider(1); const high = await sample(10.4);
  assert.ok(high.glyphs[6].y < low.glyphs[6].y - 100, 'height slider visibly increases upward travel');
  assert.equal(high.glyphs[0].y, 0, 'ordinary words stay in the lyric row');
  assert.deepEqual(high.glyphs.map(g => g.emphasis), [false, false, false, false, false, false, true, true]);
  assert.equal(high.glyphs[6].y, high.glyphs[7].y, '天堂 travels together');
  const sequence = [];
  for (const [name, time] of [['read', 8.8], ['lift', 9.7], ['flight', 10.4], ['gone', 10.9]]) {
    sequence.push({ name, time, ...await sample(time) });
    await new Promise(resolve => setTimeout(resolve, 200));
    await (await page.$('.video-shell')).screenshot({ path: output + name + '.png' });
  }
  assert.ok(sequence.at(-1).glyphs.every(g => g.opacity === 0 && g.trails.every(o => o === 0)), 'no solid or trail remains at the end');
  for (let i = 0; i < 3; i++) {
    await action('/api/preview', () => page.click('#compare-original'));
    assert.equal((await sample(10.4)).motion, '升起');
    await action('/api/preview', () => page.click('#compare-edit'));
    assert.equal((await sample(10.4)).motion, '飞升消失');
  }
  const unsaved = await page.evaluate(async () => (await fetch('/api/state')).json());
  assert.deepEqual(unsaved.config, before.config, 'auditions never save implicitly');
  if (apply) {
    await action('/api/save', () => page.click('#apply'));
    await page.reload({ waitUntil: 'networkidle2' }); await ready();
    const saved = await page.evaluate(async () => (await fetch('/api/state')).json());
    assert.deepEqual(saved.config.lines.slice(0, 2), before.config.lines.slice(0, 2));
    assert.equal(saved.config.lines[2].motion, '飞升消失');
    assert.equal(saved.config.lines[2].highlight, '天堂');
  }
  await sample(10.1);
  await page.screenshot({ path: output + 'workbench.png', fullPage: true });
  assert.deepEqual(errors, []);
  const result = { applied: apply, heightControl: true, comparison: true, low, high, sequence, errors };
  writeFileSync(output + 'results.json', JSON.stringify(result, null, 2));
  if (!apply) await page.evaluate(async () => fetch('/api/preview', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Lyrics-Studio': '1' }, body: JSON.stringify({ revision: (await (await fetch('/api/state')).json()).revision }) }));
  console.log(JSON.stringify({ applied: apply, lowY: low.glyphs[6].y, highY: high.glyphs[6].y, fullyGone: true, errors }));
} finally { await browser.close(); }
