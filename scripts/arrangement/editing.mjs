import { normalizeConfig, round } from '../lyrics-config.mjs';
import { assignSections } from './sections.mjs';
import { assignBeatWords, retimeLine } from './timing.mjs';
import { placeEffect } from './effects.mjs';

// Nudging by ear keeps what the aligner found: every time in the line moves together, and its window follows as far as the neighbours leave room.
function shiftLine(config,line,by){
  if(!Number.isFinite(by)||!by||Math.abs(by)>1)throw new Error('挪动的时间无效');
  const i=config.lines.indexOf(line),within=(lo,hi,v)=>Math.max(lo,Math.min(hi,v)),was=JSON.stringify(line);
  const move=within((config.lines[i-1]?.end??0)-line.start,(config.lines[i+1]?.start??config.duration)-line.end,by);
  line.start=round(line.start+move);line.end=round(line.end+move);
  const timed=[...line.words??[],...line.beatWords??[]];
  const inner=timed.length?within(line.start-Math.min(...timed.map(w=>w.start)),line.end-Math.max(...timed.map(w=>w.end)),by):move;
  for(const w of timed){w.start=round(w.start+inner);w.end=round(w.end+inner);}
  if(line.motionParams?.accentAt!==undefined){
    const margin=Math.min(.25,(line.end-line.start)*.15)+.001;
    line.motionParams.accentAt=round(within(line.start+margin,line.end-margin,line.motionParams.accentAt+inner));
    if(line.accentTarget?.time!==undefined)line.accentTarget.time=line.motionParams.accentAt;
  }
  if(JSON.stringify(line)===was)throw new Error(by<0?'前一句紧挨着，这句不能再早了':'后一句紧挨着，这句不能再晚了');
  line.timingSource='manual';
}

export function editLine(config,id,patch,{map}={}){
  const candidate=structuredClone(config),line=candidate.lines.find(l=>l.id===id);
  if(!line)throw new Error('未找到这句歌词');
  if(!patch||typeof patch!=='object'||Array.isArray(patch))throw new Error('修改内容必须是对象');
  const before=config.lines.find(l=>l.id===id);
  for(const field of ['text','highlight','motion','start','end','motionParams','locked','accentMode']){
    if(patch[field]!==undefined)line[field]=structuredClone(patch[field]);
  }
  if(line.text!==before.text||line.start!==before.start||line.end!==before.end){
    line.words=[];line.review=['手动修改后需核对词级时间'];line.motionParams??={};delete line.motionParams.accentAt;
    delete line.alignment;line.accentSource='template';
    if(line.start!==before.start||line.end!==before.end)line.timingSource='manual';
    delete line.beatWords;assignBeatWords(line,{map,audio:candidate.audio});
  }
  if(patch.shift!==undefined)shiftLine(candidate,line,patch.shift);
  if(patch.effect===null)delete line.effect;
  else if(patch.effect!==undefined&&(patch.effect?.name!==before.effect?.name||patch.effect?.text!==before.effect?.text))line.effect=placeEffect(line,patch.effect,{map,audio:candidate.audio});
  else if(line.effect&&(line.text!==before.text||line.start!==before.start||line.end!==before.end)){
    if(line.text.includes(line.effect.text))line.effect=placeEffect(line,line.effect,{map,audio:candidate.audio});else delete line.effect;
  }
  if(patch.accentMode==='manual'||(patch.accentMode===undefined&&patch.motionParams?.accentAt!==undefined&&patch.motionParams.accentAt!==before.motionParams?.accentAt)){
    line.accentMode='manual';line.accentSource='manual';
    delete line.accentTarget;
  }else if(patch.accentMode==='auto')line.accentSource='template';
  // A lock-only save must preserve the line exactly. Recompute when the user
  // changes the target word, template or explicitly restores automatic timing.
  if(patch.accentMode==='auto'||line.highlight!==before.highlight||line.motion!==before.motion){
    const locked=line.locked;line.locked=false;retimeLine(line,{map,audio:candidate.audio});
    if(locked===undefined)delete line.locked;else line.locked=locked;
  }
  const changed=['text','highlight','motion','start','end','motionParams','effect'].some(key=>JSON.stringify(line[key])!==JSON.stringify(before[key]));
  if(changed){
    line.plan={...line.plan,reason:'手动调整；锁定后重新编排会保留此句'};
    // Calm lines are drawn plain, so a hand-picked word, motion or effect must lift the line to show.
    if(line.plan.tier==='calm'&&['highlight','motion','effect'].some(key=>JSON.stringify(line[key])!==JSON.stringify(before[key])))line.plan.tier='lift';
    if(line.motionParams?.intensity!==undefined)line.plan.intensity=line.motionParams.intensity;
    if(line.motionParams?.accentAt!==undefined)line.plan.accentAt=line.motionParams.accentAt;else delete line.plan.accentAt;
  }
  // Instrumental sections have no lyric members. Rebuild them from gaps instead
  // of applying min/max to an empty member list when saving any line.
  candidate.analysis??={};assignSections(candidate);
  return normalizeConfig(candidate);
}

// Undo puts back the whole saved line, so word timing an edit discarded comes back too.
export function restoreLine(config,id,line){
  const candidate=structuredClone(config),index=candidate.lines.findIndex(l=>l.id===id);
  if(index<0)throw new Error('未找到这句歌词');
  if(line?.id!==id)throw new Error('撤销内容不是这句歌词');
  candidate.lines[index]=structuredClone(line);
  candidate.analysis??={};assignSections(candidate);
  return normalizeConfig(candidate);
}
