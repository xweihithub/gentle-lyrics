import { createServer } from 'node:http';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync, openSync, closeSync, createReadStream, statSync } from 'node:fs';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { normalizeConfig, verifyAudio } from '../scripts/lyrics-config.mjs';
import { publicCatalog } from '../scripts/motion-registry.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(HERE);
const DATA = join(HERE, '.data');
const PROJECT = join(DATA, 'lyrics-studio');
const PORT = Number(process.env.LYRICS_STUDIO_PORT || 3036);
const PREVIEW_PORT = Number(process.env.LYRICS_STUDIO_PREVIEW_PORT || 3037);
const STATE_FILE = join(DATA, 'state.json');
const readJSON = path => JSON.parse(readFileSync(path, 'utf8'));
function atomicJSON(path, value) {
  writeFileSync(path + '.tmp', JSON.stringify(value, null, 2) + '\n');
  renameSync(path + '.tmp', path);
}
function hyperframes() {
  const cache = join(homedir(), '.npm/_npx');
  for (const dir of readdirSync(cache)) {
    const path = join(cache, dir, 'node_modules/hyperframes');
    try { if (readJSON(join(path, 'package.json')).version === '0.9.52') return path; } catch {}
  }
  throw new Error('未找到 HyperFrames 0.9.52，请先安装项目固定版本。');
}
const HF = hyperframes();
const CLI = join(HF, 'bin/hyperframes.mjs');
const execute = (args, cwd = ROOT) => new Promise((resolve, reject) => {
  const child = spawn(process.execPath, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  const timeout = setTimeout(() => { child.kill(); reject(new Error('处理超时，请重试')); }, 180000);
  child.stdout.on('data', b => { output = (output + b).slice(-10000); });
  child.stderr.on('data', b => { output = (output + b).slice(-10000); });
  child.on('error', error => { clearTimeout(timeout); reject(error); });
  child.on('close', code => { clearTimeout(timeout); code === 0 ? resolve(output) : reject(new Error(output.slice(-1600))); });
});
mkdirSync(DATA, { recursive: true });

if (process.argv.includes('--background')) {
  try {
    const response = await fetch(`http://127.0.0.1:${PORT}/api/health`);
    if ((await response.json()).app === 'lyrics-studio') {
      console.log(`歌词工作台 http://localhost:${PORT}`); process.exit(0);
    }
  } catch {}
  const log = openSync(join(DATA, 'server.log'), 'a');
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url)], {
    cwd: ROOT, detached: true, stdio: ['ignore', log, log], env: process.env,
  });
  child.unref(); closeSync(log);
  writeFileSync(join(DATA, 'server.pid'), String(child.pid));
  for (let i = 0; i < 80; i++) {
    await new Promise(resolve => setTimeout(resolve, 500));
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/api/health`);
      if ((await r.json()).app === 'lyrics-studio') {
        console.log(`歌词工作台 http://localhost:${PORT} · PID ${child.pid}`); process.exit(0);
      }
    } catch {}
  }
  throw new Error(`服务启动未完成，请查看 ${join(DATA, 'server.log')}`);
}

const seed = normalizeConfig(readJSON(join(ROOT, 'lyrics.config.json')));
let state = existsSync(STATE_FILE) ? readJSON(STATE_FILE) : { config: seed, baseline: seed, undo: [], redo: [], revision: 1 };
let rendering = existsSync(join(DATA, 'render.json')) ? readJSON(join(DATA, 'render.json')) : { status: 'idle' };
let busy = false;
let previewVersion = 0;
let previewStarted = false, previewBuild = '';
mkdirSync(join(PROJECT, 'compositions'), { recursive: true });
// The prototype owns its render project; the active arrangement workflow keeps its own files.
for (const file of ['index.html', 'compositions/moonwords.html', 'lyrics.schema.json']) {
  if (!existsSync(join(PROJECT, file))) cpSync(join(ROOT, file), join(PROJECT, file));
}
for (const folder of ['fonts', 'backgrounds', 'vendor']) {
  if (!existsSync(join(PROJECT, 'assets', folder))) cpSync(join(ROOT, 'assets', folder), join(PROJECT, 'assets', folder), { recursive: true });
}
function ensureAudio(config) {
  const target = join(PROJECT, config.audio.src);
  if (!existsSync(target)) { mkdirSync(dirname(target), { recursive: true }); cpSync(join(ROOT, config.audio.src), target); }
}
atomicJSON(join(PROJECT, 'package.json'), {
  name: 'lyrics-studio', private: true, type: 'module',
  scripts: { check: `node "${CLI}" check`, snapshot: `node "${CLI}" snapshot` },
});
atomicJSON(join(PROJECT, 'meta.json'), { id: 'lyrics-studio', name: '歌词工作台预览' });
async function build(config) {
  const checked = normalizeConfig(config);
  ensureAudio(checked); verifyAudio(checked.audio, PROJECT);
  atomicJSON(join(PROJECT, 'lyrics.config.json'), checked);
  await execute([join(ROOT, 'scripts/sync-lyrics.mjs'), '--project', PROJECT]);
  const sceneFile = join(PROJECT, 'compositions/moonwords.html');
  const scene = readFileSync(sceneFile, 'utf8').replace(/ data-studio-build="[a-f0-9]+"/g, '');
  previewBuild = createHash('sha256').update(scene).digest('hex').slice(0, 16);
  writeFileSync(sceneFile, scene.replace('data-composition-id="moonwords"', `data-composition-id="moonwords" data-studio-build="${previewBuild}"`));
  if (previewStarted) await awaitPreviewBuild();
  previewVersion++;
  return checked;
}
async function awaitPreviewBuild() {
  // HyperFrames can briefly serve its previous compiled document after a write.
  // Only announce the preview when its HTML contains this exact composition.
  for (let attempt = 0; attempt < 30; attempt++) {
    const response = await fetch(`http://127.0.0.1:${PREVIEW_PORT}/api/projects/lyrics-studio/preview`, { signal: AbortSignal.timeout(5000) });
    if (response.ok && (await response.text()).includes(`data-studio-build="${previewBuild}"`)) return;
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  throw new Error('预览尚未同步，请稍后重新试听');
}
await build(state.config);
atomicJSON(STATE_FILE, state);
await execute([CLI, 'preview', PROJECT, '--background', '--port', String(PREVIEW_PORT)]);
previewStarted = true;
await awaitPreviewBuild();

function snapshot() {
  return { config: state.config, baseline: state.baseline, revision: state.revision,
    canUndo: state.undo.length > 0, canRedo: state.redo.length > 0,
    catalog: publicCatalog(), rendering, previewVersion,
    previewURL: `/api/projects/lyrics-studio/preview?__hf_shader_capture_scale=1&__hf_shader_loading=player&v=${previewVersion}`,
  };
}
function json(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}
async function body(req) {
  const chunks = []; let length = 0;
  for await (const part of req) { length += part.length; if (length > 1000000) throw new Error('请求过大'); chunks.push(part); }
  return JSON.parse(Buffer.concat(chunks).toString());
}
function file(res, path, download) {
  const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.png': 'image/png' };
  const headers = { 'Content-Type': types[extname(path)] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Content-Length': statSync(path).size };
  if (download) headers['Content-Disposition'] = `attachment; filename="${download}"`;
  res.writeHead(200, headers); createReadStream(path).pipe(res);
}
function edited(input) {
  const config = structuredClone(state.config);
  const line = config.lines.find(line => line.id === input.id);
  if (!line) throw new Error('找不到这句歌词');
  for (const key of ['highlight', 'motion', 'start', 'end', 'motionParams', 'locked']) {
    if (input.line[key] !== undefined) line[key] = input.line[key];
  }
  const original = state.config.lines.find(l => l.id === input.id);
  if (line.start !== original.start || line.end !== original.end) {
    line.words = []; if (line.plan) delete line.plan.accentAt;
  }
  for (const section of config.sections) {
    const lines = config.lines.filter(l => l.sectionId === section.id);
    if (lines.length) { section.start = Math.min(...lines.map(l => l.start)); section.end = Math.max(...lines.map(l => l.end)); }
  }
  return normalizeConfig(config);
}
const server = createServer(async (req, res) => {
  let ownsLock = false;
  try {
    const host = req.headers.host;
    if (![`localhost:${PORT}`, `127.0.0.1:${PORT}`].includes(host)) return json(res, 403, { error: '仅支持本机访问' });
    const url = new URL(req.url, `http://${host}`);
    if (req.method === 'GET') {
      // Keep the trusted local composition and its fonts on the same origin as the player.
      // Only this prototype's read-only preview and the official runtime are proxied.
      if (url.pathname === '/api/runtime.js' || url.pathname === '/api/projects/lyrics-studio/preview'
        || url.pathname.startsWith('/api/projects/lyrics-studio/preview/')) {
        const response = await fetch(`http://127.0.0.1:${PREVIEW_PORT}${url.pathname}${url.search}`);
        const headers = Object.fromEntries(response.headers);
        delete headers['content-length']; delete headers['content-encoding']; delete headers.connection;
        headers['cache-control'] = 'no-store';
        res.writeHead(response.status, headers);
        return res.end(Buffer.from(await response.arrayBuffer()));
      }
      if (url.pathname === '/api/health') return json(res, 200, { app: 'lyrics-studio', ok: true });
      if (url.pathname === '/favicon.ico') { res.writeHead(204); return res.end(); }
      if (url.pathname === '/api/state') return json(res, 200, snapshot());
      if (url.pathname === '/api/config') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="lyrics-studio.config.json"' });
        return res.end(JSON.stringify(state.config, null, 2));
      }
      if (url.pathname === '/api/video' && rendering.status === 'done') return file(res, rendering.path, 'gentle-lyrics.mp4');
      if (url.pathname === '/audio') return file(res, join(PROJECT, state.config.audio.src));
      if (url.pathname === '/vendor/player.js') return file(res, join(HF, 'dist/hyperframes-player.global.js'));
      const pages = { '/': 'index.html', '/app.js': 'app.js', '/style.css': 'style.css' };
      if (pages[url.pathname]) return file(res, join(HERE, pages[url.pathname]));
      return json(res, 404, { error: '未找到内容' });
    }
    if (req.method !== 'POST' || req.headers['x-lyrics-studio'] !== '1'
      || (req.headers.origin && ![`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`].includes(req.headers.origin))) {
      return json(res, 403, { error: '请求来源无效' });
    }
    if (busy) return json(res, 409, { error: '正在更新预览，请稍候' });
    busy = true; ownsLock = true;
    const input = await body(req);
    if (input.revision !== state.revision) return json(res, 409, { error: '作品已在其他窗口更新，请刷新后重试' });
    if (url.pathname === '/api/preview') {
      await build(input.line ? edited(input) : state.config);
      return json(res, 200, snapshot());
    }
    if (url.pathname === '/api/save') {
      const config = await build(edited(input));
      state.undo.push(state.config); state.undo = state.undo.slice(-40); state.redo = [];
      state.config = config; state.revision++; atomicJSON(STATE_FILE, state);
      return json(res, 200, snapshot());
    }
    if (['/api/undo', '/api/redo'].includes(url.pathname)) {
      const from = url.pathname === '/api/undo' ? 'undo' : 'redo', to = from === 'undo' ? 'redo' : 'undo';
      if (!state[from].length) throw new Error('没有可恢复的版本');
      const config = await build(state[from].at(-1));
      state[to].push(state.config); state[from].pop(); state.config = config;
      state.revision++; atomicJSON(STATE_FILE, state); return json(res, 200, snapshot());
    }
    if (url.pathname === '/api/render') {
      if (rendering.status === 'running') throw new Error('视频正在导出');
      const exportDir = join(DATA, `export-${state.revision}-${Date.now()}`);
      await build(state.config);
      cpSync(PROJECT, exportDir, { recursive: true, filter: p => !p.includes('/.hyperframes') });
      const output = join(exportDir, 'gentle-lyrics.mp4');
      rendering = { status: 'running', revision: state.revision, message: '正在检查画面' };
      execute([CLI, 'check', exportDir]).then(() => {
        rendering.message = '正在渲染 MP4';
        return execute([CLI, 'render', exportDir, '--quality', 'draft', '--output', output]);
      }).then(() => { rendering = { status: 'done', revision: rendering.revision, path: output }; atomicJSON(join(DATA, 'render.json'), rendering); })
        .catch(error => { rendering = { status: 'error', message: error.message }; atomicJSON(join(DATA, 'render.json'), rendering); });
      return json(res, 202, snapshot());
    }
    return json(res, 404, { error: '操作不存在' });
  } catch (error) { json(res, 400, { error: error.message }); }
  finally { if (ownsLock) busy = false; }
});
server.listen(PORT, '127.0.0.1', () => console.log(`歌词工作台 http://localhost:${PORT}`));
