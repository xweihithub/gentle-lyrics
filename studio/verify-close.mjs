import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
const output = new URL('./.data/verification/close/', import.meta.url).pathname;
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
    assert.ok(response.ok(), await response.text()); await ready();
  };
  const slider = (id, value) => action('/api/preview', () => page.$eval('#' + id, (el, v) => {
    el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  }, String(value)));
  const metrics = async time => {
    await page.evaluate(time => { const p = document.getElementById('player'); p.pause(); p.currentTime = time; }, time);
    const frame = page.frames().find(f => f.url().includes('/api/projects/lyrics-studio/preview'));
    await frame.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    return frame.evaluate(() => {
      const nodes = [...document.querySelectorAll('#two .glyph')];
      const centers = nodes.map(n => { const r = n.querySelector('.solid').getBoundingClientRect(); return r.x + r.width / 2; });
      return { width: centers[3] - centers[0], centers, params: JSON.parse(document.getElementById('two').dataset.motionParams || '{}'), emphasized: nodes.map(n => n.dataset.emphasis === 'true'), fonts: [...document.fonts].map(f => f.status) };
    });
  };
  await page.goto('http://localhost:3036/?line=two', { waitUntil: 'networkidle2' }); await ready();
  assert.equal(await page.$eval('#selected-number', e => e.textContent), '第 02 句');
  await action('/api/preview', () => page.click('#close-preset'));
  assert.equal(await page.$eval('#highlight', e => e.value), '握紧双手');
  await slider('close-spread', 0); await slider('close-squeeze', 0);
  const gentleEntry = await metrics(4.55), gentleHold = await metrics(6.05);
  await action('/api/preview', () => page.click('#close-preset'));
  const strongEntry = await metrics(4.55);
  await (await page.$('.video-shell')).screenshot({ path: output + 'opening.png' });
  const strongHold = await metrics(6.05);
  await (await page.$('.video-shell')).screenshot({ path: output + 'grasp.png' });
  assert.ok(strongEntry.width > gentleEntry.width + 20, `More spread must visibly open the phrase: ${gentleEntry.width} -> ${strongEntry.width}`);
  assert.ok(strongHold.width < gentleHold.width * .9, `Squeeze must visibly reduce letter spacing: ${gentleHold.width} -> ${strongHold.width}`);
  assert.deepEqual(strongHold.emphasized, [true, true, true, true, false, false, false, false]);
  assert.ok(strongHold.fonts.every(status => status === 'loaded'));
  await action('/api/preview', () => page.click('#compare-original'));
  const original = await metrics(6.05);
  assert.deepEqual(original.params, {});
  assert.equal(await page.$eval('#audition-badge', e => e.textContent), '对比中 · 原始效果');
  await action('/api/preview', () => page.click('#compare-edit'));
  const restored = await metrics(6.05);
  assert.deepEqual(restored.params, strongHold.params);
  await action('/api/save', () => page.click('#apply'));
  await page.reload({ waitUntil: 'networkidle2' }); await ready();
  assert.equal(await page.$eval('#highlight', e => e.value), '握紧双手');
  assert.equal(await page.$eval('#close-spread', e => e.value), '0.8');
  assert.equal(await page.$eval('#close-squeeze', e => e.value), '0.85');
  await metrics(6.05);
  await page.screenshot({ path: output + 'workbench.png', fullPage: true });
  assert.deepEqual(errors, []);
  const result = { gentleEntry, gentleHold, strongEntry, strongHold, comparisonRestoresDraft: true, persisted: true, errors };
  writeFileSync(output + 'results.json', JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
} finally { await browser.close(); }
