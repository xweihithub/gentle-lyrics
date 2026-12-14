import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const output = new URL('./.data/verification/', import.meta.url).pathname;
mkdirSync(output, { recursive: true });
const browser = await puppeteer.launch({ executablePath: process.env.HYPERFRAMES_BROWSER_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 960, deviceScaleFactor: 1 });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  page.on('console', message => { if (message.type() === 'error') console.log('Browser console:', message.text().slice(0, 500)); });
  page.on('response', r => { if (r.status() >= 400) console.log('HTTP error:', r.status(), r.url()); });
  page.on('requestfailed', r => console.log('Request failed:',r.url(),r.failure()?.errorText));
  const ready = async () => {
    await page.waitForFunction(() => { const p = document.getElementById('player'); return p?.ready && p.painted && document.getElementById('preview-loading').hidden && !document.body.classList.contains('busy'); }, { timeout: 45000 });
  };
  await page.goto('http://localhost:3036', { waitUntil: 'networkidle2' }); await ready();
  await page.screenshot({ path: output + 'desktop.png', fullPage: true });
  const status = await page.evaluate(() => ({ title: document.title, player: { ready: document.getElementById('player').ready, time: document.getElementById('player').currentTime, duration: document.getElementById('player').duration }, rows: document.querySelectorAll('.lyric-row').length, motions: document.querySelectorAll('.motion-card').length, overflow: document.documentElement.scrollWidth > innerWidth }));
  console.log(JSON.stringify({ initial: status, errors }));
  assert.equal(status.rows, 3); assert.equal(status.motions, 8); assert.equal(status.overflow, false);
  const fontFrame = page.frames().find(f => f.url().includes('/api/projects/lyrics-studio/preview'));
  assert.ok(await fontFrame.evaluate(() => [...document.fonts].some(f => f.family === 'Xiaolai' && f.status === 'loaded')), 'Preview must load the real lyric font');
  if (process.argv.includes('--metrics')) {
    await page.setViewport({ width: 1024, height: 800 });
    console.log(await page.evaluate(() => Object.fromEntries(['.workspace','.preview-panel','.preview-heading','.preview-stage','.video-shell','hyperframes-player','.transport','.preview-hint','.timeline','.inspector'].map(s => { const el=document.querySelector(s), r=el.getBoundingClientRect(), c=getComputedStyle(el); return [s,{y:r.y,height:r.height,bottom:r.bottom,rows:c.gridTemplateRows,min:c.minHeight}]; }))));
    const f = page.frames().find(f => f.url().includes('/api/projects/lyrics-studio/preview'));
    console.log('fonts', await f.evaluate(() => ({ fonts: [...document.fonts].map(f => ({ family:f.family,status:f.status })), base:document.baseURI, css:[...document.querySelectorAll('style')].map(s=>s.textContent).join('').match(/@font-face[^}]*}/g), textStyle:getComputedStyle(document.querySelector('text')).fontFamily })));
  }
  if (process.argv.includes('--export')) {
    await page.click('#export');
    const [response] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/render')), page.click('#render-video')]);
    assert.equal(response.status(), 202);
    await page.screenshot({ path: output + 'export.png' });
    await page.waitForFunction(async () => {
      const state = await (await fetch('/api/state')).json();
      if (state.rendering.status === 'error') throw new Error(state.rendering.message);
      return state.rendering.status === 'done';
    }, { timeout: 180000, polling: 2000 });
    const exported = await page.evaluate(async () => (await (await fetch('/api/state')).json()).rendering);
    writeFileSync(output + 'export-result.json', JSON.stringify(exported, null, 2));
    console.log(JSON.stringify({ exported }));
  }
  if (process.argv.includes('--full') || process.argv.includes('--edit')) {
    const apiState = () => page.evaluate(async () => (await fetch('/api/state')).json());
    const initial = await apiState();
    const respond = async (path, action) => {
      const [response] = await Promise.all([page.waitForResponse(r => r.url().endsWith(path) && r.request().method() === 'POST'), action()]);
      assert.ok(response.ok(), await response.text());
      await ready();
    };
    await page.click('.lyric-row[data-id="two"]');
    assert.equal(await page.$eval('#selected-text', e => e.textContent), initial.config.lines[1].text);
    const checked = [];
    for (const motion of (process.argv.includes('--full') ? initial.catalog : [])) {
      await respond('/api/preview', () => page.click(`.motion-card[data-motion="${motion.name}"]`));
      await page.waitForFunction(() => !document.getElementById('player').paused, { timeout: 10000 });
      const actual = await page.evaluate(() => {
        const p = document.getElementById('player');
        return { range: [p.rangeStart, p.rangeEnd], paused: p.paused, audition: !document.getElementById('audition-badge').hidden };
      });
      assert.deepEqual(actual.range, [4.35, 7.68]); assert.equal(actual.audition, true);
      assert.deepEqual((await apiState()).config, initial.config, 'Audition must not save');
      const frame = page.frames().find(f => f.url().includes('/api/projects/lyrics-studio/preview'));
      await frame.waitForFunction(name => document.getElementById('two')?.dataset.motion === name, { timeout: 20000 }, motion.name);
      await ready();
      await page.evaluate(() => { const p = document.getElementById('player'); p.pause(); p.currentTime = 5.8; });
      await page.screenshot({ path: output + `motion-${motion.id}.png`, fullPage: true });
      checked.push(motion.name);
      console.log('Verified motion:', motion.name);
    }
    // Discard and test edits that survive a reload, including undo/redo.
    if (process.argv.includes('--full')) await respond('/api/preview', () => page.click('#discard'));
    await page.focus('#highlight'); await page.$eval('#highlight', el => el.select()); await page.type('#highlight', '握紧');
    assert.equal(await page.$eval('#highlight', el => el.value), '握紧');
    await respond('/api/preview', () => page.click('#selected-number'));
    await page.click('#lock');
    await respond('/api/save', () => page.click('#apply'));
    let saved = await apiState();
    assert.equal(saved.config.lines[1].highlight, '握紧'); assert.equal(saved.config.lines[1].locked, true);
    const stale = await page.evaluate(async revision => {
      const r = await fetch('/api/preview', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Lyrics-Studio': '1' }, body: JSON.stringify({ revision }) }); return r.status;
    }, initial.revision);
    assert.equal(stale, 409);
    await page.reload({ waitUntil: 'networkidle2' }); await ready();
    await page.click('.lyric-row[data-id="two"]');
    assert.equal(await page.$eval('#highlight', e => e.value), '握紧');
    assert.equal(await page.$eval('#lock', e => e.getAttribute('aria-pressed')), 'true');
    await respond('/api/undo', () => page.click('#undo'));
    assert.deepEqual((await apiState()).config, initial.config);
    await respond('/api/redo', () => page.click('#redo'));
    assert.equal((await apiState()).config.lines[1].highlight, '握紧');
    await respond('/api/undo', () => page.click('#undo'));
    // A reload also discards a temporary motion, including the rendered scene.
    await respond('/api/preview', () => page.click('.motion-card[data-motion="远去"]'));
    await page.evaluate(() => { window.onbeforeunload = null; });
    page.once('dialog', d => d.accept());
    await page.reload({ waitUntil: 'networkidle2' }); await ready();
    const frame = page.frames().find(f => f.url().includes('/api/projects/lyrics-studio/preview'));
    assert.equal(await frame.$eval('#two', e => e.dataset.motion), initial.config.lines[1].motion);
    await page.click('.lyric-row[data-id="two"]');
    // Change intensity, preview it, then restore without committing.
    await respond('/api/preview', () => page.$eval('#intensity', el => { el.value = '.4'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }));
    const intensityFrame = page.frames().find(f => f.url().includes('/api/projects/lyrics-studio/preview'));
    assert.equal(await intensityFrame.$eval('#two', e => JSON.parse(e.dataset.motionParams).intensity), .4);
    await respond('/api/preview', () => page.click('#discard'));
    // Invalid emphasis is rejected without altering saved state.
    await page.focus('#highlight'); await page.$eval('#highlight', el => el.select()); await page.type('#highlight', '不存在');
    await Promise.all([page.waitForResponse(r => r.url().endsWith('/api/preview') && r.status() === 400), page.click('#selected-number')]);
    assert.deepEqual((await apiState()).config, initial.config);
    await page.waitForFunction(() => !document.body.classList.contains('busy'));
    await respond('/api/preview', () => page.click('#discard'));
    await page.click('#play-all');
    await page.waitForFunction(() => document.getElementById('player').currentTime > .3 && !document.getElementById('player').paused);
    await page.click('#play');
    await page.click('#tab-style'); assert.equal(await page.$eval('#style-inspector', e => e.hidden), false);
    await page.click('#tab-line');
    await page.setViewport({ width: 1024, height: 800, deviceScaleFactor: 1 });
    await page.screenshot({ path: output + 'laptop.png', fullPage: true });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.ok(await page.evaluate(() => document.querySelector('.preview-panel').getBoundingClientRect().bottom <= document.querySelector('.timeline').getBoundingClientRect().top), 'Player must not overlap timeline');
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
    await page.screenshot({ path: output + 'mobile.png', fullPage: true });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.setViewport({ width: 1440, height: 960, deviceScaleFactor: 1 });
    await page.click('.lyric-row[data-id="one"]');
    await page.screenshot({ path: output + 'desktop.png', fullPage: true });
    assert.deepEqual(errors, []);
    writeFileSync(output + 'results.json', JSON.stringify({ checked, initial: status, persistence: true, undoRedo: true, revisionConflict: true, intensity: true, invalidEmphasis: true, auditionRestoredOnReload: true, responsive: [1440, 1024, 390], errors }, null, 2));
    console.log('Full interaction verification passed');
  }
} finally { await browser.close(); }
