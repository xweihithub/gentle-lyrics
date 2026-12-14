import { highlightStart, round } from '../lyrics-config.mjs';

export const isRefrain = text => /^([啦啊哦哒])\1{3,}$/u.test(text);

// Recovery requires a clear majority, including a pass with neighbouring
// lyrics. Additional crops are correlated evidence, never an accuracy score.
export function recoverKeyword(line, units, baseline, refinement) {
  if (!refinement) return units;
  if (refinement.id !== line.id || refinement.text !== line.text || !Array.isArray(refinement.passes)) {
    throw new Error(`复核结果与歌词不一致：${line.id}`);
  }
  const index = units.findIndex(w => w.charStart === highlightStart([...line.text], line.highlight));
  if (index < 0 || units[index].timing.status === 'stable' || isRefrain(line.text)) return units;
  const passes = [...baseline.passes, ...refinement.passes];
  for (const pass of passes) {
    if (!Number.isFinite(pass.start) || !Number.isFinite(pass.end) || pass.words?.length !== units.length
      || pass.words.some((w, i) => w.text !== units[i].text || !Number.isFinite(w.start) || !Number.isFinite(w.end))) {
      throw new Error(`复核结果缺少有效字词时间：${line.id}`);
    }
  }
  const candidates = passes.map((p, i) => ({...p.words[index], pass: i, kind: p.kind,
    left: p.start, right: p.end})).filter(w => !w.repaired && w.end - w.start >= .035
      && w.end - w.start <= 3 && w.start > w.left + .02 && w.end <= w.right
      && w.start >= line.start - .65 && w.end <= line.end + .46).sort((a,b) => a.start-b.start);
  let cluster = [];
  for (let i = 0; i < candidates.length; i++) {
    const group = candidates.slice(i).filter(w => w.start - candidates[i].start <= .15);
    if (group.length > cluster.length) cluster = group;
  }
  if (cluster.length < Math.max(4, Math.ceil(passes.length * .6)) || !cluster.some(w => w.kind === 'context')) return units;
  // Keep a valid primary observation when the majority supports it. Otherwise
  // choose the observed median, rather than manufacture an interpolated time.
  const observed = cluster.find(w => w.pass === 0) ?? cluster[Math.floor(cluster.length / 2)];
  const old = units[index];
  if (index && observed.start < units[index-1].end || units[index+1] && observed.end > units[index+1].start) return units;
  const output = structuredClone(units);
  output[index] = {...old, start:observed.start, end:observed.end,
    timing:{...old.timing, status:'stable', reasons:[],
      agreementMs:Math.round((cluster.at(-1).start-cluster[0].start)*1000),
      recovery:{method:'context-consensus', support:cluster.length, total:passes.length,
        contextSupport:cluster.filter(w=>w.kind==='context').length,
        observations:cluster.map(w=>round(w.start)), previousReasons:old.timing.reasons}}};
  return output;
}
