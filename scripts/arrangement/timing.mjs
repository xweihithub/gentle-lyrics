import { catalog, referenceAccent } from '../motion-registry.mjs';
import { highlightStart, normalizeConfig, round } from '../lyrics-config.mjs';
import { isRefrain } from './alignment-recovery.mjs';
import { refreshHits } from './effects.mjs';

const protectedTiming = line => line.locked || line.timingSource === 'manual'
  || line.accentMode === 'manual' || line.accentSource === 'manual';

export function reserveEntrance(config) {
  config.lines.forEach((line,i) => {
    if(protectedTiming(line)||!catalog.find(m=>m.name===line.motion)?.controls.accentAt) return;
    const first=line.words?.find(w=>w.charStart===0);
    if(!line.alignment||first?.timing.status!=='stable'||highlightStart([...line.text],line.highlight)!==0
      ||first.start-line.start>=.25) return;
    const previous=config.lines[i-1];
    let earliest=config.audio?.start??0;
    if(previous){
      const last=previous.alignment?.units.at(-1);
      if(protectedTiming(previous)||!last?.timing.endStable||last.charEnd!==[...previous.text].length) earliest=previous.end;
      else earliest=Math.max(last.end+.04,...(previous.words??[]).map(w=>w.end+.04),
        previous.start+Math.min(1.8,previous.end-previous.start),(previous.motionParams?.accentAt??previous.start)+.25);
    }
    const start=round(Math.max(earliest,first.start-.32));
    if(first.start-start<.251||start>=line.start) return;
    line.timingAdjustment={kind:'entrance-lead',from:line.start,to:start,leadMs:Math.round((first.start-start)*1000)};
    line.start=start;
    if(previous&&previous.end>start) previous.end=start;
  });
  // Retain section membership and manual/locked line metadata.
  for(const section of config.sections??[]){
    const members=config.lines.filter(l=>l.sectionId===section.id);
    if(members.length){section.start=members[0].start;section.end=members.at(-1).end;}
  }
  (config.sections??[]).forEach((s,i,all)=>{
    if(s.type==='instrumental'){s.start=all[i-1]?.end??s.start;s.end=all[i+1]?.start??s.end;}
  });
}

export function refrainBeat(line,map,audio) {
  if(!isRefrain(line.text)||!map?.grid?.beats_sec||!Array.isArray(map.events)) return;
  const offset=(audio?.start??0)-(audio?.sourceStart??0);
  const meta=catalog.find(m=>m.name===line.motion);
  if(!meta?.controls.accentAt)return;
  const desired=line.start+referenceAccent(meta,0,line.motionParams)*(line.end-line.start)/meta.referenceDuration;
  const candidates=map.grid.beats_sec.filter(Number.isFinite).map(sourceTime=>({sourceTime,time:round(sourceTime+offset)}))
    .filter(b=>b.time>=line.start+.4&&b.time<=line.end-.4&&b.time>=(audio?.start??0)
      &&b.time<=(audio?.start??0)+(audio?.duration??Infinity)
      &&map.events.some(e=>Number.isFinite(e.t)&&e.energy>=.15&&Math.abs(e.t-b.sourceTime)<=.12));
  candidates.sort((a,b)=>Math.abs(a.time-desired)-Math.abs(b.time-desired)||a.time-b.time);
  return candidates[0];
}

export function retimeLine(line,{map,audio}={}) {
  if (line.locked) return line;
  const meta = catalog.find(m => m.name === line.motion);
  line.motionParams ??= {};
  if (line.accentMode === 'manual' || line.accentSource === 'manual') return line;
  line.accentMode = 'auto';
  delete line.motionParams.accentAt;
  delete line.accentTarget;
  if (line.plan) delete line.plan.accentAt;
  line.review = (line.review ?? []).filter(s => !/^(重点词|连续衬词)/.test(s));
  line.accentSource = 'template';
  if (!meta?.controls.accentAt) return line;
  const from = highlightStart([...line.text], line.highlight);
  // A word containing the highlight is insufficient: its start may refer to an
  // earlier syllable. Require the highlight's own first character boundary.
  const word = (line.words ?? []).find(w => w.charStart === from);
  const reliable = line.alignment ? word?.timing?.status === 'stable'
    : word && (line.source?.confidence ?? 1) >= .8;
  const margin = Math.min(.25, (line.end - line.start) * .15);
  if (!reliable || word.start < line.start + margin || word.start > line.end - margin) {
    const beat=refrainBeat(line,map,audio);
    if(beat){
      line.motionParams.accentAt=beat.time;line.accentSource='beat';
      line.accentTarget={kind:'refrain-beat',...beat,basis:'检测到的音乐节拍；连续衬词未确认逐字起音'};
      line.review=line.review.filter(s=>!/^\d+ 个字词的时间需核对/.test(s));
      line.review.push('连续衬词暂不逐字对应；动作自动跟随音乐节拍');
      if(line.plan)line.plan.accentAt=beat.time;
      return line;
    }
    line.review.push('重点词缺少可靠词级时间或过近句界，保留模板节奏');
    return line;
  }
  const accentAt = round(word.start);
  line.motionParams.accentAt = accentAt;
  line.accentSource = line.alignment ? 'alignment' : 'transcript';
  line.accentTarget={kind:'word-onset',charStart:from,time:accentAt};
  if (line.plan) line.plan.accentAt = accentAt;
  return line;
}

// 连续衬词 have no trustworthy per-syllable onsets. Light them on the coarsest
// subdivision (2, 1, ½ or ¼ beats) that fits every syllable inside the line.
export function refrainBeatWords(line,map,audio) {
  if(!isRefrain(line.text)||!Array.isArray(map?.grid?.beats_sec)) return;
  const offset=(audio?.start??0)-(audio?.sourceStart??0),chars=[...line.text],stop=line.end-.3,last=chars.length-1;
  const beats=map.grid.beats_sec.filter(Number.isFinite).map(b=>b+offset).filter(t=>t>=line.start&&t<stop);
  if(beats.length<2) return;
  const gap=(beats.at(-1)-beats[0])/(beats.length-1);
  const step=[4,2,1,.5,.25].find(s=>s>=1?last*s<beats.length:beats[0]+last*s*gap<stop);
  if(!step) return;
  const starts=chars.map((_,i)=>round(step>=1?beats[i*step]:beats[0]+i*step*gap));
  return chars.map((text,i)=>{
    const tail=step>=1?(beats[i*step+1]??starts[i]+gap):starts[i]+step*gap;
    return {text,charStart:i,charEnd:i+1,start:starts[i],end:round(Math.min(line.end,starts[i+1]??Infinity,tail))};
  });
}

export function assignBeatWords(line,{map,audio}={}) {
  if(!map||line.locked) return;
  const words=refrainBeatWords(line,map,audio);
  if(words) line.beatWords=words; else delete line.beatWords;
}

export function retimeConfig(config,{map}={}) {
  const output = structuredClone(config);
  reserveEntrance(output);
  output.lines.forEach(line=>{retimeLine(line,{map,audio:output.audio});assignBeatWords(line,{map,audio:output.audio});refreshHits(line,{map,audio:output.audio});});
  return normalizeConfig(output);
}
