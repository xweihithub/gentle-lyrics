import { effects } from '../effect-registry.mjs';
import { round, highlightStart } from '../lyrics-config.mjs';

const NEG = ['不要', '不能', '不会', '不再', '别再', '不', '别', '没', '莫', '勿'];
const negatedAt = (chars, at) => NEG.some(n => chars.slice(Math.max(0, at - 2), at).join('').endsWith(n));
const occurrences = (chars, word) => {
  const w = [...word], found = [];
  for (let i = 0; i + w.length <= chars.length; i++) if (w.every((c, k) => chars[i + k] === c)) found.push(i);
  return found;
};

export function effectCandidates(line) {
  const chars = [...line.text];
  const hs = line.highlight ? highlightStart(chars, line.highlight) : -1, he = hs + [...(line.highlight ?? '')].length;
  const result = [];
  for (const e of effects) {
    const blocked = (e.excludes ?? []).flatMap(x => occurrences(chars, x).map(i => [i, i + [...x].length]));
    const triggers = [...e.triggers].sort((a, b) => [...b].length - [...a].length);
    let best;
    for (let i = 0; i < chars.length; i++) {
      for (const t of triggers) {
        const n = [...t].length;
        if (chars.slice(i, i + n).join('') !== t) continue;
        let end = i + n;
        if (blocked.some(([a, b]) => a < end && i < b)) continue;
        if (e.runs && n === 1) while (chars[end] === t) end++;
        const score = (hs >= 0 && hs < end && i < he ? 10 : 0) + (end - i);
        if (!best || score > best.score) best = { score, name: e.name, text: chars.slice(i, end).join(''), charStart: i, charEnd: end,
          ...(e.negatable && negatedAt(chars, i) ? { negated: true } : {}) };
        break;
      }
    }
    if (best) result.push(best);
  }
  return result.sort((a, b) => b.score - a.score).map(({ score, ...c }) => c);
}

export function effectHits(map, audio, start, end) {
  if (!Array.isArray(map?.events)) return [];
  const offset = (audio?.start ?? 0) - (audio?.sourceStart ?? 0), hits = [];
  const events = map.events.filter(e => Number.isFinite(e.t) && (e.drum === 'kick' || e.drum === 'snare') && e.energy >= .15).sort((a, b) => a.t - b.t);
  for (const e of events) {
    const t = round(e.t + offset);
    if (t < start || t > end || (hits.length && t - hits.at(-1) < .12)) continue;
    hits.push(t);
    if (hits.length === 16) break;
  }
  return hits;
}

export function placeEffect(line, { name, text }, { map, audio } = {}) {
  const meta = effects.find(e => e.name === name);
  if (!meta) throw new Error(`词效「${name}」不存在，可选：${effects.map(e => e.name).join(' / ')}`);
  const chars = [...line.text], found = typeof text === 'string' && text ? occurrences(chars, text) : [];
  if (!found.length) throw new Error(`词效所用的词「${text ?? ''}」不在这句歌词中`);
  const n = [...text].length, hs = line.highlight ? highlightStart(chars, line.highlight) : -1, he = hs + [...(line.highlight ?? '')].length;
  const at = found.find(i => hs >= 0 && hs < i + n && i < he) ?? found[0];
  const effect = { name, text, charStart: at, charEnd: at + n };
  if (meta.negatable && negatedAt(chars, at)) effect.negated = true;
  const hits = effectHits(map, audio, line.start, line.end);
  if (hits.length) effect.hits = hits;
  return effect;
}

// Line times move after reserveEntrance; beats must stay inside the line.
export function refreshHits(line, { map, audio } = {}) {
  if (!line.effect) return;
  const hits = map && !line.locked ? effectHits(map, audio, line.start, line.end)
    : (line.effect.hits ?? []).filter(t => t >= line.start && t <= line.end);
  if (hits.length) line.effect.hits = hits; else delete line.effect.hits;
}
