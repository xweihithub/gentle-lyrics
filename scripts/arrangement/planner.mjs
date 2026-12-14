import { catalog, publicCatalog } from '../motion-registry.mjs';
import { effects, publicEffects } from '../effect-registry.mjs';
import { normalizeConfig, round } from '../lyrics-config.mjs';
import { askJSON } from './model.mjs';
import { effectCandidates } from './effects.mjs';
import { retimeLine, retimeConfig } from './timing.mjs';
import { lineFromUnits, splitUnits, alignText, parseLRC, splitLongLines } from './transcript.mjs';

export function energyAt(map,start,end){
  let sum=0,span=0;
  for(const p of map.energy_phases??[]){const d=Math.max(0,Math.min(end,p.end)-Math.max(start,p.start));sum+=d*p.energy;span+=d;}
  return span?Math.max(0,Math.min(1,sum/span)):.4;
}
export async function prepareLyrics(units,map,song,provided=''){
  const duration=map.audio.duration_sec;
  const grouping=provided?'返回 {"summary":"60字以内的全曲理解","moods":["情绪"],"gentleness":0.0到1.0}。':`返回 {"summary":"60字以内的全曲理解","moods":["情绪"],"gentleness":0.0到1.0,"groups":[[起始索引,结束索引不包含,"verse或chorus或bridge或outro"]]}。groups 必须按顺序完整覆盖所有 words 索引，每个组文字不超过10字，按语义和停顿分句；不能漏词、重复、改词。重复副歌使用相同的句界。`;
  const description=await askJSON(`根据歌词语境和所给音乐特征判断整曲的主要情绪、意象与力度，保留歌曲原有的柔和或激烈程度。moods 优先描述主导情绪。只使用提供的信息，不推测乐器或演唱方式。${grouping}`,{
    song,lyrics:provided||undefined,
    music:{tempo:map.tempo,energyBySection:Array.from({length:12},(_,i)=>({start:round(i*duration/12),end:round((i+1)*duration/12),energy:round(energyAt(map,i*duration/12,(i+1)*duration/12))}))},
    words:provided?undefined:units.map((u,i)=>[i,u.text,round(u.start),round(u.end)]),
  },{maxTokens:provided?500:4000,validate:value=>{
    if(typeof value?.summary!=='string'||!value.summary.trim()||!Array.isArray(value.moods)||value.moods.some(m=>typeof m!=='string'||!m.trim()))throw new Error('模型的全曲理解格式无效。');
    if(!Number.isFinite(value.gentleness)||value.gentleness<0||value.gentleness>1)throw new Error('模型的全曲柔和程度必须在 0–1 之间。');
    if(!provided){let cursor=0;const valid=Array.isArray(value.groups)&&value.groups.length&&value.groups.every(g=>{const ok=Array.isArray(g)&&g[0]===cursor&&Number.isInteger(g[1])&&g[1]>g[0]&&g[1]<=units.length;cursor=g[1];return ok;})&&cursor===units.length;if(!valid)throw new Error('模型分句遗漏或重复了歌词，请重试。');}
  }});
  if(typeof description.summary!=='string'||!Array.isArray(description.moods))throw new Error('模型的全曲理解格式无效。');
  let lines;
  if(provided.trim()){
    const lrc=parseLRC(provided,duration);
    lines=splitLongLines(alignText(lrc.length?lrc:provided.split(/\r?\n/).filter(x=>x.trim()).map(text=>({text})),units,duration));
  }else{
    const groups=description.groups;
    let cursor=0;const valid=Array.isArray(groups)&&groups.length&&groups.every(g=>{
      const ok=Array.isArray(g)&&Number.isInteger(g[0])&&Number.isInteger(g[1])&&g[0]===cursor&&g[1]>g[0]&&g[1]<=units.length;cursor=g[1];return ok;
    })&&cursor===units.length;
    if(!valid)throw new Error('模型分句遗漏或重复了歌词，未生成预览。请重试。');
    const chunks=groups.flatMap(([a,b,type])=>splitUnits(units.slice(a,b)).map(words=>({words,type})));
    lines=chunks.map((g,i)=>{
      const line=lineFromUnits(g.words,i,chunks[i+1]?.words[0].start,duration);
      return line?{...line,sectionType:['verse','chorus','bridge','outro'].includes(g.type)?g.type:'verse'}:null;
    }).filter(Boolean);
  }
  lines.forEach((l,i)=>{l.start=round(l.start);l.end=round(Math.min(l.end,lines[i+1]?.start??duration));});
  return {lines,analysis:{summary:description.summary,moods:description.moods,gentleness:description.gentleness,basis:'歌词上下文与本地音频特征；并非直接听觉模型分析'}};
}

export function validateDecisions(value,lines){
  if(!Array.isArray(value?.lines)||value.lines.length!==lines.length)throw new Error('模型没有返回所有待编排歌词。');
  const ids=new Set();
  return value.lines.map(item=>{
    const line=lines.find(l=>l.id===item.id);
    if(!line||ids.has(item.id))throw new Error('模型返回了未知或重复的句子 id。');ids.add(item.id);
    if(typeof item.highlight!=='string'||!item.highlight||!line.text.includes(item.highlight))throw new Error(`重点词不在歌词中：${item.id}`);
    if(!Array.isArray(item.candidates)||!item.candidates.length||item.candidates.some(n=>!catalog.some(m=>m.name===n)))throw new Error(`未知动效候选：${item.id}`);
    if(!Number.isFinite(item.intensity)||item.intensity<0||item.intensity>1)throw new Error('模型力度必须在 0–1 之间。');
    if(typeof item.reason!=='string'||typeof item.emotion!=='string')throw new Error('模型缺少动作理由或情绪。');
    return item;
  });
}

export function validateTiers(value,lines){
  if(!Array.isArray(value?.lines)||value.lines.length!==lines.length)throw new Error('全曲分层没有返回所有句子。');
  const ids=new Set();
  return value.lines.map(item=>{
    const line=lines.find(l=>l.id===item.id);
    if(!line||ids.has(item.id))throw new Error('全曲分层返回了未知或重复的句子 id。');ids.add(item.id);
    if(!['calm','lift','peak'].includes(item.tier))throw new Error(`分层必须是 calm、lift 或 peak：${item.id}`);
    if(item.effect!==null&&!line.effects.some(e=>e.name===item.effect))throw new Error(`词效不在本句候选中：${item.id}`);
    return {id:item.id,tier:item.tier,effect:item.effect};
  });
}

// At most a third of the song is featured with a motion, a word effect and an accented word; the rest is only dyed.
// Peaks go first, then energy; neighbours of featured lines wait and a repeated lyric joins its twin.
export function capFeatured(lines,tiers,map){
  const cap=Math.max(1,Math.floor(lines.length/3)),chosen=new Set(lines.flatMap((l,i)=>l.locked&&l.plan?.tier!=='calm'?[i]:[]));
  const texts=new Set([...chosen].map(i=>lines[i].text));
  const open=lines.flatMap((l,i)=>{
    const t=tiers.get(l.id);
    return t&&t.tier!=='calm'?[{i,t,base:(t.tier==='peak'?10:0)+energyAt(map,l.start,l.end)+(t.effect?.3:0)}]:[];
  });
  while(chosen.size<cap){
    let best;
    for(const o of open){
      if(chosen.has(o.i))continue;
      const score=o.base+(texts.has(lines[o.i].text)?.3:0)-.25*[-2,-1,1,2].filter(d=>chosen.has(o.i+d)).length;
      if(!best||score>best.score+1e-9)best={...o,score};
    }
    if(!best)break;
    chosen.add(best.i);texts.add(lines[best.i].text);
  }
  for(const o of open)if(!chosen.has(o.i))o.t.tier='calm';
  for(const t of tiers.values())if(t.tier==='calm')t.effect=null;
  return tiers;
}

// One pass over the whole song so calm and climactic lines are judged against each other, not per batch.
export async function tierSong(config,map,{fresh=false}={}){
  const lines=config.lines.filter(l=>!l.locked).map(l=>({id:l.id,text:l.text,section:l.sectionType,
    energy:round(energyAt(map,l.start,l.end)),effects:effectCandidates(l).map(c=>({name:c.name,word:c.text}))}));
  if(!lines.length)return new Map();
  const target=Math.ceil(lines.length*.25);
  const result=await askJSON(`先通读整首歌，把每句分成三层：calm 是叙述、铺垫、过渡，整句只做逐字染色，没有动作、词效和重点词强调；lift 是情绪抬升或有画面的句子；peak 是全曲最核心、最想被记住的句子，约占一到两成，多在副歌和高能量处。
lift 和 peak 合计不超过全曲三分之一（最多 ${Math.max(1,Math.floor(config.lines.length/3))} 句），分布到各段主歌和每一遍副歌，其余都是 calm；重复的副歌句分在同一层。
每句的 effects 是按字面匹配到的词效候选。词效只让这个词本身动起来或长出线描贴纸，只用在 lift 和 peak 句上。词义在句中成立、值得被看见时选一个，否则为 null。
全曲约 ${target} 句使用词效；重复的副歌句沿用同一个词效；相邻两句不要用同一个词效。
只返回 {"lines":[{"id":"输入id","tier":"calm或lift或peak","effect":"候选词效名称或null"}]}。`,{
    song:config.song,analysis:config.analysis,effects:publicEffects().map(e=>({name:e.name,description:e.description})),lines,
  },{fresh,maxTokens:4000,validate:value=>validateTiers(value,lines)});
  const tiers=validateTiers(result,lines),byEnergy=new Map(lines.map(l=>[l.id,l.energy]));
  const cap=Math.ceil(lines.length*.2);
  tiers.filter(t=>t.tier==='peak').sort((a,b)=>byEnergy.get(b.id)-byEnergy.get(a.id)).slice(cap).forEach(t=>{t.tier='lift';});
  return capFeatured(config.lines,new Map(tiers.map(t=>[t.id,t])),map);
}

// Greedy rationing: unused effects and effect-free stretches outbid repeats, so verses and the bridge get theirs.
function pickEffects(lines,byId,map){
  const chosen=new Map(),counts=new Map(),unlocked=lines.filter(l=>!l.locked).length;
  const budget=Math.max(1,Math.ceil(unlocked*.3));
  const at=i=>chosen.get(i)?.name??(lines[i]?.locked?lines[i].effect?.name:undefined),on=j=>at(j)!==undefined;
  lines.forEach(l=>{if(l.locked&&l.effect)counts.set(l.effect.name,(counts.get(l.effect.name)??0)+1);});
  const options=lines.flatMap((line,i)=>{
    const d=byId.get(line.id);
    if(line.locked||!d?.effect||d.tier==='calm')return [];
    const base=({peak:2,lift:1,calm:.5}[d.tier]??1)+energyAt(map,line.start,line.end);
    return effectCandidates({...line,highlight:d.highlight}).map(c=>({i,c,base:base-(c.name===d.effect?0:1)}));
  });
  while(chosen.size<budget){
    let best;
    for(const o of options){
      const {i,c}=o,n=counts.get(c.name)??0;
      if(chosen.has(i)||n>=3||at(i-1)===c.name||at(i+1)===c.name)continue;
      if([i-2,i-1,i].some(s=>[s,s+1,s+2].every(j=>j===i||on(j))))continue;
      const score=o.base+(n?-.4*n:1.5)-.5*[-3,-2,-1,1,2,3].filter(d=>on(i+d)).length;
      if(!best||score>best.score+1e-9)best={...o,score};
    }
    if(!best)break;
    chosen.set(best.i,best.c);counts.set(best.c.name,(counts.get(best.c.name)??0)+1);
  }
  return chosen;
}

export function choreograph(config,decisions,map){
  const output=structuredClone(config),byId=new Map(decisions.map(d=>[d.id,d]));
  const motifs=new Map();let previous=null,strongCount=0,unlocked=output.lines.filter(l=>!l.locked).length;
  const budget=Math.max(1,Math.ceil(unlocked*.28)),picked=pickEffects(output.lines,byId,map);
  output.lines.forEach((line,index)=>{
    if(line.locked){previous=catalog.find(m=>m.name===line.motion);motifs.set(line.text,line.motion);return;}
    const decision=byId.get(line.id);if(!decision)throw new Error(`缺少 ${line.id} 的编排结果`);
    const span=line.end-line.start,energy=energyAt(map,line.start,line.end),effect=picked.get(index);
    const avoid=effects.find(e=>e.name===effect?.name)?.avoid??[];
    let feasible=catalog.filter(m=>m.maxChars>=[...line.text].length && m.minDuration<=span && !avoid.includes(m.name));
    if(!feasible.length)feasible.push(catalog.find(m=>m.id==='quiet'));
    if(decision.tier==='calm')feasible=[feasible.find(m=>m.id==='quiet')??[...feasible].sort((a,b)=>a.energy-b.energy)[0]];
    else if(decision.tier==='lift'&&feasible.some(m=>m.energy<=.6))feasible=feasible.filter(m=>m.energy<=.6);
    let choices=feasible.map(m=>{
      const rank=decision.candidates.indexOf(m.name);
      let score=rank<0?-2:3-rank;
      if(m.id==='quiet')score+=.6;
      if(decision.tier==='peak')score+=m.energy*2.5;
      if(previous?.energy>.6&&m.energy>.6)score-=5;
      if(m.energy>.6&&strongCount>=budget)score-=5;
      if(m.name===previous?.name&&m.id!=='quiet')score-=.9;
      if(motifs.get(line.text)===m.name)score+=1.4;
      // A gentle interpretation should not choose a fixed, high-impact template.
      if(m.id==='slam'&&output.analysis.gentleness>.65)score-=2.8;
      return {m,score};
    }).sort((a,b)=>b.score-a.score||a.m.order-b.m.order);
    const chosen=choices[0].m;
    if(chosen.energy>.6)strongCount++;
    line.motion=chosen.name;line.highlight=decision.highlight;
    const intensity=round(Math.max(.25,Math.min(1,decision.intensity*(.7+.3*energy))));
    line.motionParams={};
    if(chosen.controls.intensity)line.motionParams.intensity=intensity;
    line.accentMode='auto';line.accentSource='template';
    line.plan={emotion:decision.emotion,intent:decision.intent??decision.emotion,energy:round(energy),intensity,
      reason:decision.reason+(chosen.name!==decision.candidates[0]?`；结合阅读时长和前后句节奏，采用${chosen.name}`:'')};
    if(decision.tier)line.plan.tier=decision.tier;
    if(effect){line.effect={...effect};line.plan.reason+=`；「${effect.text}」用词效${effect.name}`;}else delete line.effect;
    retimeLine(line);
    if(span<1.8)line.review=[...new Set([...(line.review??[]),'显示时间偏短，请核对阅读速度'])];
    motifs.set(line.text,line.motion);previous=chosen;
  });
  return retimeConfig(output,{map});
}

export async function arrange(config,map,{onProgress=()=>{},fresh=false}={}){
  const targets=config.lines.filter(l=>!l.locked),decisions=[];
  onProgress('全曲分层：平静句与重点句');
  const tiers=await tierSong(config,map,{fresh});
  for(let i=0;i<targets.length;i+=12){
    const batch=targets.slice(i,i+12);
    onProgress(`理解与编排 ${i+1}–${Math.min(i+12,targets.length)} / ${targets.length} 句`);
    const result=await askJSON(`根据全曲基调和前后文，为本批每句选择重点词、情绪和2个动效候选。
叙述句多数采用平静浮现；按表达含义选择，不机械套关键词。高潮可以增强，治愈歌曲保持克制。不要用动作强度代替情绪理解。
tier 是全曲分层结果：calm 句首选平静浮现；lift 句可以适度动作；peak 句是全曲重点，可以选更有力量的动作。
只返回 {"lines":[{"id":"输入id","highlight":"原句中的词","emotion":"情绪","candidates":["名称","名称"],"intensity":0.5,"reason":"20字以内理由"}]}。不得修改歌词或时间。`,{
      song:config.song,analysis:config.analysis,templates:publicCatalog().map(m=>({name:m.name,tags:m.tags,description:m.description,energy:m.energy})),
      context:config.lines.map(l=>l.text).join(' / '),
      lines:batch.map(l=>({id:l.id,text:l.text,start:l.start,end:l.end,section:l.sectionType,energy:round(energyAt(map,l.start,l.end)),tier:tiers.get(l.id)?.tier})),
    },{fresh,validate:value=>validateDecisions(value,batch)});
    decisions.push(...validateDecisions(result,batch).map(d=>({...d,...tiers.get(d.id)})));
  }
  return choreograph(config,decisions,map);
}
