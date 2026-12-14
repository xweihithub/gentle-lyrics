const $ = id => document.getElementById(id);
const player = $('player');
const symbols = { 平静浮现: '≈', 砸落: '↓', 合拢: '›‹', 升起: '↗', 飞升消失: '⇡', 飘散: '⁙', 坠落: '⇣', 心跳: '♡', 远去: '↖' };
const escape = text => String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = value => structuredClone(value);
const format = (t, precise = false) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(precise ? 2 : 0).padStart(precise ? 5 : 2, '0')}`;
let state, selectedId, draft, busy = false, dirty = false, audition = false, loop = false, noticeTimer, previewSerial = 0;
let peaks = [], audioContext;
let closeTouched = false, comparingOriginal = false;

function notify(text, error = false) {
  clearTimeout(noticeTimer);
  $('notice').textContent = text; $('notice').hidden = false; $('notice').classList.toggle('error', error);
  noticeTimer = setTimeout(() => { $('notice').hidden = true; }, error ? 7000 : 3000);
}
async function request(path, data = {}) {
  const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Lyrics-Studio': '1' }, body: JSON.stringify({ ...data, revision: state.revision }) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || '操作失败');
  return result;
}
function markBusy(value) {
  busy = value; document.body.classList.toggle('busy', value);
  $('save-status').textContent = value ? '正在更新预览' : dirty ? '有未采用修改' : '已保存到本机';
  $('apply').disabled = value || !dirty; $('discard').disabled = value || !dirty;
  $('undo').disabled = value || !state?.canUndo; $('redo').disabled = value || !state?.canRedo;
  for (const id of ['play', 'play-all', 'previous', 'next', 'loop', 'lock']) $(id).disabled = value;
}
const current = () => state.config.lines.find(line => line.id === selectedId);
const midpoint = () => draft.start + (draft.end - draft.start) * .52;
function seek(time) { player.currentTime = time; updateTime(); }
function updateDirty() {
  dirty = JSON.stringify(draft) !== JSON.stringify(current());
  $('edit-state').textContent = dirty ? '修改尚未采用 · 可随时恢复' : '当前为已保存的编排';
  $('edit-state').classList.toggle('dirty', dirty);
  $('audition-badge').hidden = !audition;
  $('audition-badge').textContent = comparingOriginal ? '对比中 · 原始效果' : '试听中 · 当前调整';
  $('compare-original').setAttribute('aria-pressed', String(comparingOriginal));
  $('compare-edit').setAttribute('aria-pressed', String(audition && !comparingOriginal));
  markBusy(busy);
}
function readDraft() {
  draft.highlight = $('highlight').value.trim();
  draft.start = Number($('start').value); draft.end = Number($('end').value);
  const meta = state.catalog.find(m => m.name === draft.motion);
  draft.motionParams ??= {};
  if (meta.controls.intensity && (Number($('intensity').value) !== 1 || draft.motionParams.intensity !== undefined)) draft.motionParams.intensity = Number($('intensity').value);
  else delete draft.motionParams.intensity;
  if (draft.motion === '合拢' && (closeTouched || draft.motionParams.closeSpread !== undefined || draft.motionParams.closeSqueeze !== undefined)) {
    draft.motionParams.closeSpread = Number($('close-spread').value);
    draft.motionParams.closeSqueeze = Number($('close-squeeze').value);
  }
  if (!Object.keys(draft.motionParams).length && current()?.motionParams === undefined) delete draft.motionParams;
  updateDirty();
}
const payload = line => ({ ...line, motionParams: line.motionParams ?? {} });
function closeOutputs() {
  $('close-spread-value').textContent = `${(1 + 1.25 * Number($('close-spread').value)).toFixed(1)}×`;
  $('close-squeeze-value').textContent = `${Math.round(Number($('close-squeeze').value) * 100)}%`;
}
function drawCloseControls() {
  $('close-controls').hidden = draft.motion !== '合拢';
  $('close-spread').value = draft.motionParams?.closeSpread ?? 0;
  $('close-squeeze').value = draft.motionParams?.closeSqueeze ?? 0;
  $('close-target').textContent = `「${draft.highlight}」两侧靠近 → 收紧 → 停留`;
  closeOutputs();
}
function drawRows() {
  const config = state.config;
  $('lyrics-list').innerHTML = config.lines.map((line, index) => {
    const start = line.text.indexOf(line.highlight);
    const marked = escape(line.text.slice(0, start)) + '<mark>' + escape(line.highlight) + '</mark>' + escape(line.text.slice(start + line.highlight.length));
    return `<li><button class="lyric-row ${line.id === selectedId ? 'selected' : ''}" data-id="${escape(line.id)}" aria-pressed="${line.id === selectedId}"><div class="line-top"><span>${String(index + 1).padStart(2, '0')}</span><span>${format(line.start, true)} — ${format(line.end, true)}</span></div><div class="line-text">${marked}</div><div class="line-bottom"><span class="motion-tag">${escape(line.motion)}</span><span>${line.locked ? '◆ 已锁定' : '可调整'}</span><span class="playing-indicator">♫</span></div></button></li>`;
  }).join('');
  $('lyrics-list').querySelectorAll('button').forEach(button => button.onclick = () => select(button.dataset.id));
  $('timeline-clips').innerHTML = config.lines.map((line, i) => `<button class="timeline-clip ${line.id === selectedId ? 'selected' : ''}" data-id="${line.id}" style="left:${100 * line.start / config.duration}%;width:calc(${100 * (line.end - line.start) / config.duration}% - 3px)" aria-label="跳转到第${i + 1}句"><span>${String(i + 1).padStart(2, '0')}</span><span>${escape(line.text)}</span></button>`).join('');
  $('timeline-clips').querySelectorAll('button').forEach(button => button.onclick = event => { event.stopPropagation(); select(button.dataset.id); });
  const locks = config.lines.filter(l => l.locked).length;
  $('saved-count').textContent = locks ? `${locks} 句已锁定 · 修改已保存在本机` : '修改自动保存在本机';
}
function drawMotionControls() {
  const meta = state.catalog.find(m => m.name === draft.motion);
  $('motion-grid').innerHTML = state.catalog.map(m => `<button class="motion-card ${m.name === draft.motion ? 'selected' : ''} ${audition && m.name === draft.motion ? 'audition' : ''}" data-motion="${escape(m.name)}" aria-pressed="${m.name === draft.motion}" title="试听${escape(m.name)}"><span class="motion-symbol" aria-hidden="true">${symbols[m.name] ?? '◇'}</span><span class="motion-title">${escape(m.name)}</span><span class="motion-check">✓</span></button>`).join('');
  $('motion-grid').querySelectorAll('button').forEach(button => button.onclick = () => auditionMotion(button.dataset.motion));
  $('motion-name').textContent = meta.name;
  $('motion-description').textContent = meta.description + (meta.timingNote ? '。固定节奏，不自动踩拍。' : '');
  $('intensity-field').hidden = !meta.controls.intensity || draft.motion === '合拢';
  $('intensity').value = draft.motionParams?.intensity ?? 1;
  const ascend = draft.motion === '飞升消失';
  $('intensity-label').textContent = ascend ? '飞升高度' : '动作力度';
  $('intensity-low').textContent = ascend ? '原地淡出' : '轻一点';
  $('intensity-high').textContent = ascend ? '飞得更高' : '更明显';
  $('ascend-hint').hidden = !ascend;
  $('ascend-hint').textContent = `「${draft.highlight}」停留读清 → 向上飞升 → 高处淡出。拖动后自动试听。`;
  // Put the active template's concrete controls beside the emphasized word.
  $('motion-explanation').after($('intensity-field'));
  $('intensity-field').after($('compare-controls'));
  $('ascend-controls').hidden = !ascend;
  if (ascend) $('ascend-controls').append($('intensity-field'), $('compare-controls'));
  if (draft.motion === '合拢') $('close-controls').querySelector('.close-hint').before($('compare-controls'));
  intensityOutput();
  drawCloseControls();
}
function intensityOutput() {
  const value = Number($('intensity').value);
  $('intensity-value').textContent = draft.motion === '飞升消失'
    ? `${(520 * value / 84).toFixed(1)} 个字高` : `${Math.round(value * 100)}%`;
}
function drawEditor() {
  const index = state.config.lines.findIndex(line => line.id === selectedId);
  $('selected-number').textContent = `第 ${String(index + 1).padStart(2, '0')} 句`;
  $('selected-text').textContent = draft.text;
  $('highlight').value = draft.highlight; $('start').value = draft.start; $('end').value = draft.end;
  $('line-time').textContent = `${draft.start.toFixed(2)} — ${draft.end.toFixed(2)}s`;
  $('lock').setAttribute('aria-pressed', String(!!draft.locked));
  $('lock').textContent = draft.locked ? '◆ 已锁定' : '◇ 锁定本句';
  drawMotionControls(); updateDirty();
}
function ranges() {
  player.loop = loop;
  player.rangeStart = loop ? draft.start : null;
  player.rangeEnd = loop ? draft.end : null;
  $('loop').setAttribute('aria-pressed', String(loop));
}
async function select(id, seek = true) {
  if (busy) return;
  if (dirty && id !== selectedId) return notify('请先采用或恢复当前句的修改，再切换句子。');
  selectedId = id; draft = clone(current()); audition = false; closeTouched = false; comparingOriginal = false;
  drawRows(); drawEditor(); ranges();
  if (seek && player.ready) { player.pause(); player.currentTime = midpoint(); updateTime(); }
}
function loadPreview(url, time, play = false) {
  const serial = ++previewSerial;
  player.pause(); $('preview-loading').hidden = false;
  const onReady = () => {
    if (serial !== previewSerial) return;
    ranges(); seek(Math.max(0, Math.min(state.config.duration - .04, time)));
    if (play) player.play();
  };
  const onPainted = () => { if (serial === previewSerial) $('preview-loading').hidden = true; };
  player.addEventListener('ready', onReady, { once: true });
  player.addEventListener('painted', onPainted, { once: true });
  player.setAttribute('src', url);
  setTimeout(() => {
    if (serial === previewSerial && !player.ready) {
      $('preview-loading').textContent = '画面加载稍慢，可刷新重试';
    }
  }, 15000);
}
async function auditionMotion(motion) {
  if (busy) return;
  readDraft();
  if (draft.motion !== motion) {
    draft.motion = motion;
    delete draft.motionParams; // Parameters belong to their original template.
    closeTouched = false;
  }
  try {
    markBusy(true);
    const result = await request('/api/preview', { id: selectedId, line: payload(draft) });
    audition = true; loop = true; comparingOriginal = false;
    drawMotionControls(); updateDirty();
    loadPreview(result.previewURL, draft.start, true);
  } catch (error) { notify(error.message, true); }
  finally { markBusy(false); }
}
async function previewDraft() { await auditionMotion(draft.motion); }
async function save() {
  if (busy) return;
  readDraft();
  try {
    markBusy(true); player.pause();
    state = await request('/api/save', { id: selectedId, line: payload(draft) });
    draft = clone(current()); audition = false; closeTouched = false; comparingOriginal = false;
    drawRows(); drawEditor(); loadPreview(state.previewURL, midpoint());
    notify('已采用修改，并保存到本机');
  } catch (error) { notify(error.message, true); }
  finally { markBusy(false); }
}
async function discard() {
  if (busy) return;
  try {
    markBusy(true); const result = await request('/api/preview');
    draft = clone(current()); audition = false; closeTouched = false; comparingOriginal = false; drawEditor();
    loadPreview(result.previewURL, midpoint()); notify('已恢复到上次保存的编排');
  } catch (error) { notify(error.message, true); }
  finally { markBusy(false); }
}
async function history(action) {
  if (busy) return;
  if (dirty) return notify('先采用或恢复试听中的修改，再撤销已保存的版本。');
  try {
    markBusy(true); state = await request(`/api/${action}`);
    draft = clone(current()); audition = false; closeTouched = false; comparingOriginal = false; drawRows(); drawEditor();
    loadPreview(state.previewURL, midpoint()); notify(action === 'undo' ? '已撤销上次修改' : '已重做修改');
  } catch (error) { notify(error.message, true); }
  finally { markBusy(false); }
}
function updateTime() {
  if (!state) return;
  const time = player.currentTime || 0;
  $('clock').textContent = `${format(time, true)} / ${format(state.config.duration, true)}`;
  $('playhead').style.left = `${Math.min(100, 100 * time / state.config.duration)}%`;
  $('scrub').setAttribute('aria-valuenow', time.toFixed(2));
  $('play').textContent = player.paused ? '▶' : 'Ⅱ';
  $('play').setAttribute('aria-label', player.paused ? '播放' : '暂停');
  document.querySelectorAll('.lyric-row').forEach(button => {
    const line = state.config.lines.find(l => l.id === button.dataset.id);
    button.classList.toggle('playing', !player.paused && time >= line.start && time < line.end);
  });
}
function playPause() {
  if (!player.ready || busy) return;
  if (!player.paused) player.pause();
  else {
    if (player.currentTime >= state.config.duration - .05) player.currentTime = loop ? draft.start : 0;
    player.play();
  }
  updateTime();
}
function drawWave() {
  const canvas = $('waveform'), bounds = canvas.getBoundingClientRect(), scale = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, bounds.width * scale); canvas.height = bounds.height * scale;
  const ctx = canvas.getContext('2d'); ctx.scale(scale, scale); ctx.fillStyle = '#a6b999';
  if (!peaks.length) return;
  const count = Math.floor(bounds.width / 4);
  for (let i = 0; i < count; i++) {
    const value = peaks[Math.floor(i / count * peaks.length)];
    const height = Math.max(2, value * 28);
    ctx.fillRect(i * 4, (bounds.height - height) / 2, 2, height);
  }
}
async function waveform() {
  try {
    audioContext = new AudioContext();
    const response = await fetch('/audio');
    const audio = await audioContext.decodeAudioData(await response.arrayBuffer());
    const channel = audio.getChannelData(0), config = state.config;
    peaks = Array.from({ length: 800 }, (_, i) => {
      const time = i / 800 * config.duration;
      if (time < config.audio.start || time >= config.audio.start + config.audio.duration) return 0;
      const start = Math.floor((time - config.audio.start + config.audio.sourceStart) * audio.sampleRate);
      let max = 0;
      for (let n = start; n < Math.min(channel.length, start + audio.sampleRate * config.duration / 800); n += 4) max = Math.max(max, Math.abs(channel[n]));
      return max;
    });
    const max = Math.max(...peaks, .001); peaks = peaks.map(p => p / max);
    $('wave-note').textContent = '原始音频波形'; drawWave(); await audioContext.close();
  } catch { $('wave-note').textContent = '波形暂不可用'; }
}
function scrubTo(event) {
  if (!player.ready || busy) return;
  const bounds = $('scrub').getBoundingClientRect();
  loop = false; ranges(); seek(Math.min(state.config.duration - .04, Math.max(0, (event.clientX - bounds.left) / bounds.width * state.config.duration)));
}
$('scrub').onpointerdown = event => {
  if (event.target.closest('button')) return;
  $('scrub').setPointerCapture(event.pointerId); scrubTo(event);
};
$('scrub').onpointermove = event => { if ($('scrub').hasPointerCapture(event.pointerId)) scrubTo(event); };
$('scrub').onkeydown = event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault(); loop = false; ranges(); seek(Math.max(0, Math.min(state.config.duration - .04, player.currentTime + (event.key === 'ArrowRight' ? .1 : -.1))));
};
for (const event of ['timeupdate', 'play', 'pause', 'ended', 'ready']) player.addEventListener(event, updateTime);
player.addEventListener('error', () => notify('预览加载失败，请刷新页面重试。', true));
$('play').onclick = playPause;
$('play-all').onclick = () => { loop = false; ranges(); seek(0); player.play(); };
$('loop').onclick = () => { loop = !loop; ranges(); if (loop) { seek(draft.start); player.play(); } };
$('mute').onclick = () => { player.muted = !player.muted; $('mute').textContent = player.muted ? '×' : '♪'; $('mute').setAttribute('aria-label', player.muted ? '开启声音' : '静音'); };
for (const [id, delta] of [['previous', -1], ['next', 1]]) $(id).onclick = () => {
  const index = state.config.lines.findIndex(line => line.id === selectedId);
  select(state.config.lines[(index + delta + state.config.lines.length) % state.config.lines.length].id);
};
$('fullscreen').onclick = () => $('preview-stage').requestFullscreen().catch(() => notify('当前浏览器不支持全屏，请放大窗口查看。'));
$('highlight').oninput = readDraft;
$('highlight').onchange = previewDraft;
$('selected-text').onmouseup = () => {
  const selection = window.getSelection(), text = selection?.toString().trim();
  if (text && $('selected-text').contains(selection.anchorNode) && draft.text.includes(text)) {
    $('highlight').value = text; readDraft(); previewDraft(); selection.removeAllRanges();
  }
};
$('intensity').oninput = () => { intensityOutput(); readDraft(); };
$('intensity').onchange = previewDraft;
for (const id of ['close-spread', 'close-squeeze']) {
  $(id).oninput = () => { closeTouched = true; closeOutputs(); readDraft(); };
  $(id).onchange = previewDraft;
}
$('close-preset').onclick = async () => {
  if (busy) return;
  if (draft.text.includes('握紧双手')) $('highlight').value = '握紧双手';
  $('close-spread').value = .8; $('close-squeeze').value = .85;
  $('intensity').value = 1;
  closeTouched = true; readDraft();
  if (draft.motionParams) delete draft.motionParams.accentAt;
  await previewDraft();
};
$('compare-edit').onclick = previewDraft;
$('compare-original').onclick = async () => {
  if (busy) return;
  readDraft();
  const original = state.baseline.lines.find(line => line.id === selectedId);
  if (!original) return;
  try {
    markBusy(true);
    const line = { ...draft, motion: original.motion, highlight: original.highlight, motionParams: original.motionParams ?? {} };
    const result = await request('/api/preview', { id: selectedId, line });
    audition = true; loop = true; comparingOriginal = true; updateDirty();
    loadPreview(result.previewURL, draft.start, true);
  } catch (error) { notify(error.message, true); }
  finally { markBusy(false); }
};
for (const id of ['start', 'end']) { $(id).oninput = readDraft; $(id).onchange = previewDraft; }
$('lock').onclick = () => {
  if (busy) return;
  draft.locked = !draft.locked;
  $('lock').textContent = draft.locked ? '◆ 已锁定' : '◇ 锁定本句';
  $('lock').setAttribute('aria-pressed', String(draft.locked)); updateDirty();
};
$('apply').onclick = save; $('discard').onclick = discard;
$('undo').onclick = () => history('undo'); $('redo').onclick = () => history('redo');
for (const tab of ['line', 'style']) $(`tab-${tab}`).onclick = () => {
  for (const name of ['line', 'style']) {
    $(`tab-${name}`).classList.toggle('active', name === tab); $(`tab-${name}`).setAttribute('aria-selected', String(name === tab));
    $(`${name}-inspector`).hidden = name !== tab;
  }
};
document.addEventListener('keydown', event => {
  if (/INPUT|TEXTAREA|SELECT/.test(event.target.tagName) || $('export-dialog').open) return;
  if (event.code === 'Space') { event.preventDefault(); playPause(); }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault(); history(event.shiftKey ? 'redo' : 'undo');
  }
});
window.addEventListener('beforeunload', event => { if (dirty) { event.preventDefault(); event.returnValue = ''; } });
$('export').onclick = () => { $('export-dialog').showModal(); renderStatus(state.rendering); };
$('close-export').onclick = () => $('export-dialog').close();
$('export-dialog').onclick = event => { if (event.target === $('export-dialog')) { const r = event.target.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) event.target.close(); } };
function renderStatus(job) {
  $('render-video').disabled = busy || dirty || job.status === 'running';
  $('download-video').hidden = job.status !== 'done';
  $('render-status').textContent = dirty ? '请先采用修改，再生成视频。' : job.status === 'running' ? job.message + '…' : job.status === 'done' ? `版本 ${job.revision} 已导出。` : job.status === 'error' ? '导出失败：' + job.message : '导出会先检查画面，再生成 MP4。';
}
$('render-video').onclick = async () => {
  try { const result = await request('/api/render'); state.rendering = result.rendering; renderStatus(result.rendering); }
  catch (error) { notify(error.message, true); }
};
setInterval(async () => {
  if (!state || state.rendering.status !== 'running') return;
  try { const response = await fetch('/api/state'), next = await response.json(); state.rendering = next.rendering; renderStatus(next.rendering); }
  catch { $('render-status').textContent = '连接暂时中断，正在重新查询导出状态…'; }
}, 2000);
new ResizeObserver(drawWave).observe($('waveform'));
try {
  await customElements.whenDefined('hyperframes-player');
  const response = await fetch('/api/state'); if (!response.ok) throw new Error('无法读取作品'); state = await response.json();
  state = await request('/api/preview'); // A reload abandons the temporary audition and restores the saved version.
  const requestedLine = new URLSearchParams(location.search).get('line');
  selectedId = state.config.lines.some(line => line.id === requestedLine) ? requestedLine : state.config.lines[0].id; draft = clone(current());
  $('song-title').textContent = state.config.song.title; $('song-label').textContent = state.config.song.title + ' · 三句小样'; $('artist').textContent = state.config.song.artist;
  $('line-count').textContent = String(state.config.lines.length).padStart(2, '0');
  $('total-duration').textContent = `00:00 — ${format(state.config.duration)}`;
  $('scrub').setAttribute('aria-valuemax', state.config.duration);
  $('ruler').innerHTML = Array.from({ length: 12 }, (_, i) => `<span>${format(state.config.duration * i / 11)}</span>`).join('');
  drawRows(); drawEditor(); loadPreview(state.previewURL, midpoint()); waveform();
} catch (error) { notify(error.message, true); $('save-status').textContent = '连接失败'; }
