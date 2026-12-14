import { realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';
import { spawnSync } from 'node:child_process';

import { motions, catalog } from './motion-registry.mjs';
import { effects } from './effect-registry.mjs';
import { directionKit } from './stages/direction.mjs';
export { motions };
export const round = value => Math.round(value * 1000) / 1000;
export const highlightStart = (chars, highlight) => {
  const marked = [...highlight];
  return chars.findIndex((_, i) => marked.every((char, k) => chars[i + k] === char));
};
const fail = message => { throw new Error(message); };
const object = (value, name) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${name}必须是对象`);
};
const string = (value, name) => {
  if (typeof value !== 'string') fail(`${name}必须是字符串`);
};
const unit = (value, name) => {
  if (!Number.isFinite(value) || value < 0 || value > 1) fail(`${name}必须是 0–1 的数值`);
};
const seconds = (value, name) => {
  if (!Number.isFinite(value) || value < 0) fail(`${name}必须是不小于 0 的秒数`);
  if (value * 1000 > Number.MAX_SAFE_INTEGER) fail(`${name}超过可表示的毫秒精度`);
};
const strings = (value, name) => {
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string' || !item.trim())) fail(`${name}必须是非空字符串数组`);
};
const identifier = (value, name) => {
  if (typeof value !== 'string' || !/^[a-z][a-z0-9_]*$/.test(value)) fail(`${name}必须以小写字母开头，只包含小写字母、数字和下划线`);
};
const window = (item, name, duration) => {
  seconds(item.start, `${name}的 start`);
  seconds(item.end, `${name}的 end`);
  if (item.end <= item.start) fail(`${name}的结束时间必须晚于开始时间`);
  if (round(item.end) > duration || item.end > duration) fail(`${name}结束于 ${item.end} 秒，超过总时长 ${duration} 秒`);
};

// The matcher shares validated planning and timing data with the lyric renderer.
function validatePlanning(config) {
  if (config.analysis !== undefined) {
    object(config.analysis, 'analysis');
    if (config.analysis.summary !== undefined) string(config.analysis.summary, 'analysis.summary');
    if (config.analysis.moods !== undefined) strings(config.analysis.moods, 'analysis.moods');
  }
  if (!Array.isArray(config.sections)) fail('sections 必须是数组');
  const sections = new Map();
  config.sections.forEach((section, i) => {
    const name = `第 ${i + 1} 个段落`;
    object(section, name);
    identifier(section.id, `${name}的 id`);
    if (sections.has(section.id)) fail(`段落 id「${section.id}」重复`);
    if (!['intro', 'verse', 'chorus', 'bridge', 'instrumental', 'outro', 'other'].includes(section.type)) fail(`${name}的 type 无效`);
    window(section, name, config.duration);
    if (i && section.start < config.sections[i - 1].end) fail(`${name}与上一段落时间重叠`);
    if (section.label !== undefined) string(section.label, `${name}的 label`);
    if (section.moods !== undefined) strings(section.moods, `${name}的 moods`);
    if (section.energy !== undefined) unit(section.energy, `${name}的 energy`);
    sections.set(section.id, section);
  });
  config.lines.forEach((line, i) => {
    const name = `第 ${i + 1} 句`;
    if (line.sectionId !== undefined) {
      const section = sections.get(line.sectionId);
      if (!section) fail(`${name}引用了不存在的段落「${line.sectionId}」`);
      if (line.start < section.start || line.end > section.end) fail(`${name}超出所属段落的时间范围`);
    }
    for (const [field, kind] of [['words', '词'], ['beatWords', '节拍字']]) {
      const list = line[field];
      if (list === undefined) continue;
      if (!Array.isArray(list)) fail(`${name}的 ${field} 必须是数组`);
      list.forEach((word, k) => {
        const label = `${name}第 ${k + 1} 个${kind}`;
        object(word, label);
        window(word, label, line.end);
        if (word.start < line.start) fail(`${label}早于句子开始时间`);
        if (!Number.isInteger(word.charStart) || !Number.isInteger(word.charEnd)
          || word.charStart < 0 || word.charEnd <= word.charStart || word.charEnd > [...line.text].length) fail(`${label}的字符范围无效`);
        if ([...line.text].slice(word.charStart, word.charEnd).join('') !== word.text) fail(`${label}的 text 与字符范围不一致`);
        if (k && (word.start < list[k - 1].end || word.charStart < list[k - 1].charEnd)) fail(`${label}与上一个${kind}时间或字符重叠`);
      });
    }
    if (line.locked !== undefined && typeof line.locked !== 'boolean') fail(`${name}的 locked 必须是布尔值`);
    if (line.accentMode !== undefined && !['auto','manual'].includes(line.accentMode)) fail(`${name}的 accentMode 无效`);
    if (line.accentSource !== undefined && !['manual','template','alignment','transcript','beat'].includes(line.accentSource)) fail(`${name}的 accentSource 无效`);
    if (line.motionParams !== undefined) {
      object(line.motionParams, `${name}的 motionParams`);
      const meta = catalog.find(m => m.name === line.motion);
      for (const key of Object.keys(line.motionParams)) if (!meta?.controls[key]) fail(`${name}的动作不支持参数 ${key}`);
      if (line.motionParams.intensity !== undefined) unit(line.motionParams.intensity, `${name}的动作力度`);
      for (const [key, label] of [['closeSpread', '拉开距离'], ['closeSqueeze', '收紧程度']]) {
        if (line.motionParams[key] !== undefined) unit(line.motionParams[key], `${name}的${label}`);
      }
      if (line.motionParams.accentAt !== undefined) {
        const at = line.motionParams.accentAt, margin = Math.min(.25, (line.end-line.start)*.15);
        if (!Number.isFinite(at) || at < line.start+margin || at > line.end-margin) fail(`${name}的动作重点过于接近边界`);
      }
    }
    if (line.plan !== undefined) {
      object(line.plan, `${name}的 plan`);
      for (const field of ['emotion', 'intent', 'reason']) if (line.plan[field] !== undefined) string(line.plan[field], `${name}的 plan.${field}`);
      for (const field of ['intensity', 'energy']) if (line.plan[field] !== undefined) unit(line.plan[field], `${name}的 plan.${field}`);
      if (line.plan.accentAt !== undefined) {
        seconds(line.plan.accentAt, `${name}的 plan.accentAt`);
        if (line.plan.accentAt < line.start || line.plan.accentAt >= line.end) fail(`${name}的 accentAt 必须在句子显示期间`);
      }
      if (line.plan.tier !== undefined && !['calm', 'lift', 'peak'].includes(line.plan.tier)) fail(`${name}的 plan.tier 必须是 calm、lift 或 peak`);
    }
    if (line.effect !== undefined) validateEffect(line, name);
  });
}

function validateEffect(line, name) {
  const fx = line.effect;
  object(fx, `${name}的 effect`);
  const meta = effects.find(e => e.name === fx.name);
  if (!meta) fail(`${name}的词效「${fx.name}」不存在，可选：${effects.map(e => e.name).join(' / ')}`);
  if (!Number.isInteger(fx.charStart) || !Number.isInteger(fx.charEnd) || fx.charStart < 0
    || fx.charEnd <= fx.charStart || fx.charEnd > [...line.text].length) fail(`${name}的词效字符范围无效`);
  if ([...line.text].slice(fx.charStart, fx.charEnd).join('') !== fx.text) fail(`${name}的词效 text 与字符范围不一致`);
  if (fx.negated !== undefined && typeof fx.negated !== 'boolean') fail(`${name}的词效 negated 必须是布尔值`);
  if (fx.hits !== undefined) {
    if (!Array.isArray(fx.hits) || fx.hits.length > 16) fail(`${name}的词效 hits 最多 16 个`);
    fx.hits.forEach((t, k) => {
      if (!Number.isFinite(t) || t < line.start || t > line.end || (k && t < fx.hits[k - 1])) fail(`${name}的词效 hits 必须是句内递增的秒数`);
    });
  }
  if (meta.avoid?.includes(line.motion)) fail(`${name}的动作「${line.motion}」会移动重点字，不能与词效「${fx.name}」同用`);
}

export function normalizeConfig(input) {
  object(input, '配置');
  const config = structuredClone(input);
  config.schemaVersion ??= 1;
  if (config.schemaVersion !== 1) fail('只支持 schemaVersion: 1');
  seconds(config.duration, '总时长');
  if (config.duration < 0.4) fail('总时长至少 0.4 秒，结尾淡出需要 0.4 秒');
  config.duration = round(config.duration);
  if (!Array.isArray(config.lines) || !config.lines.length) fail('lines 至少需要一句歌词');
  const ids = new Set(['root', 'moonwords', 'song']);
  config.lines.forEach((line, i) => {
    const name = `第 ${i + 1} 句`;
    object(line, name);
    line.id ??= ['one', 'two', 'three'][i] ?? `line${i + 1}`;
    identifier(line.id, `${name}的 id`);
    if (ids.has(line.id)) fail(`${name}的 id「${line.id}」重复或保留`);
    ids.add(line.id);
    if (!Object.hasOwn(motions, line.motion)) fail(`${name}的 motion「${line.motion}」不存在，可选：${Object.keys(motions).join(' / ')}`);
    const chars = typeof line.text === 'string' ? [...line.text] : [];
    if (!chars.length || chars.length > 10) fail(`${name}的 text 必须是 1–10 个字；长歌词请拆成多个显示句`);
    if (!line.text.trim()) fail(`${name}的 text 不能全是空白`);
    window(line, name, config.duration);
    if (round(line.end - line.start) < 0.034 || round(round(line.end) - round(line.start)) < 0.034) fail(`${name}至少 0.034 秒，30 fps 下需要一帧`);
    if (i && line.start < config.lines[i - 1].end) fail(`${name}与上一句时间重叠`);
    if (typeof line.highlight !== 'string' || !line.highlight || highlightStart(chars, line.highlight) < 0) fail(`${name}的强调词必须出现在该句中`);
  });
  config.song ??= { title: '倔强', artist: '愿望讲给我听' };
  object(config.song, 'song');
  for (const field of ['title', 'artist']) {
    config.song[field] ??= '';
    string(config.song[field], `song.${field}`);
  }
  config.sections ??= [];
  if (config.karaoke !== undefined && typeof config.karaoke !== 'boolean') fail('karaoke 必须是布尔值');
  if (config.background !== undefined) {
    object(config.background, 'background');
    string(config.background.seed, 'background.seed');
    if(config.background.performance!==undefined){
      object(config.background.performance,'background.performance');
      config.background.performance=directionKit().prepare(config.background.performance);
    }
  }
  validatePlanning(config);
  config.audio ??= { src: 'assets/song-excerpt.m4a' };
  object(config.audio, 'audio');
  const audio = config.audio;
  string(audio.src, 'audio.src');
  if (!audio.src.startsWith('assets/') || audio.src.split('/').some(part => !part || part === '..' || part === '.')
    || /[\\\u0000-\u001f?#]/.test(audio.src)) fail('audio.src 必须是 assets/ 内的本地文件路径，不支持 URL 或上级目录');
  audio.start ??= 0;
  audio.sourceStart ??= 0;
  audio.volume ??= 1;
  audio.duration ??= round(config.duration - audio.start);
  for (const field of ['start', 'sourceStart', 'duration']) {
    seconds(audio[field], `audio.${field}`);
    audio[field] = round(audio[field]);
  }
  if (audio.duration < 0.034 || round(audio.start + audio.duration) > config.duration) fail('音频时长至少 0.034 秒，且不能超出视频总时长');
  if (!Number.isFinite(audio.volume) || audio.volume < 0 || audio.volume > 3.98) fail('audio.volume 必须是 0–3.98 的数值');
  return config;
}

export function verifyAudio(audio, root) {
  return probeAudio(audio,root).duration;
}

export function probeAudio(audio, root) {
  let path;
  try {
    path = realpathSync(join(root, audio.src));
    const inside = relative(realpathSync(join(root, 'assets')), path);
    if (inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside) || !statSync(path).isFile()) fail('音频必须是 assets/ 内的普通文件');
  } catch (error) {
    fail(`音频文件无法读取：${audio.src}（${error.message}）`);
  }
  const result = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=codec_type,duration:format=duration:format_tags=genre', '-of', 'json', path], { encoding: 'utf8', timeout: 15000 });
  if (result.error || result.status !== 0) fail(`音频无法解析，请确认文件有效且已安装 FFmpeg/ffprobe：${audio.src}`);
  let info;
  try { info = JSON.parse(result.stdout); } catch { fail(`无法读取音频信息：${audio.src}`); }
  if (!info.streams?.length) fail(`文件不包含音轨：${audio.src}`);
  const duration = Number(info.streams[0].duration ?? info.format?.duration);
  if (!Number.isFinite(duration) || duration <= 0) fail(`无法确定音频时长：${audio.src}`);
  // Allow one frame for container/codec duration rounding, never silently loop or pad.
  if (audio.sourceStart + audio.duration > duration + 1 / 30) fail(`音频素材只有 ${round(duration)} 秒，sourceStart + duration 超出可用长度`);
  return {duration,genre:String(info.format?.tags?.genre??info.format?.tags?.GENRE??'').slice(0,100)};
}
