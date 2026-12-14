import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, WORK, settings, hash, readJSON, writeJSON, run } from './common.mjs';
import { normalizeConfig, round, verifyAudio, highlightStart } from '../lyrics-config.mjs';
import { catalog } from '../motion-registry.mjs';
import { recoverKeyword, isRefrain } from './alignment-recovery.mjs';
import { assignSections } from './sections.mjs';

export function assessLine(line, result) {
  if(result?.id!==line.id||result.text!==line.text||result.passes?.length!==2)throw new Error(`对齐结果与歌词不一致：${line.id}`);
  const [wide,tight]=result.passes;
  if(!Array.isArray(wide.words)||!wide.words.length||!Array.isArray(tight.words)||wide.words.length!==tight.words.length)throw new Error(`对齐结果缺少字词：${line.id}`);
  const chars=[...line.text];let cursor=0;
  const units=wide.words.map((word,i)=>{
    const other=tight.words[i],letters=[...word.text];
    if(!letters.length||word.text!==other.text)throw new Error(`两次对齐的文字不一致：${line.id}`);
    while(cursor<chars.length&&!/[\p{L}\p{N}]/u.test(chars[cursor]))cursor++;
    const charStart=cursor;cursor+=letters.length;
    if(chars.slice(charStart,cursor).join('')!==word.text)throw new Error(`对齐字符范围错误：${line.id}`);
    if([word.start,word.end,other.start,other.end].some(t=>!Number.isFinite(t)))throw new Error(`对齐时间无效：${line.id}`);
    const reasons=[];
    const delta=Math.abs(word.start-other.start),endDelta=Math.abs(word.end-other.end);
    if(delta>.15)reasons.push('两次定位的起点相差超过 150 毫秒');
    if(word.repaired||other.repaired)reasons.push('模型修正过异常时间顺序');
    if(word.end-word.start<.035||other.end-other.start<.035)reasons.push('字词时间过短或缺失');
    if(word.end-word.start>3)reasons.push('拖音较长，需核对边界');
    if(word.start<line.start-.65||word.end>line.end+.46)reasons.push('超出歌词附近范围');
    if(i&&word.start<wide.words[i-1].end-.001)reasons.push('相邻字词时间重叠');
    if(word.start<wide.start+.02||word.start<tight.start+.02)reasons.push('起点靠近裁切边界');
    return {text:word.text,charStart,charEnd:cursor,start:round(word.start),end:round(word.end),
      timing:{status:reasons.length?'review':'stable',agreementMs:Math.round(delta*1000),endAgreementMs:Math.round(endDelta*1000),
        endStable:endDelta<=.25&&!word.repaired&&!other.repaired,reasons}};
  });
  if(chars.slice(cursor).some(c=>/[\p{L}\p{N}]/u.test(c)))throw new Error(`对齐结果遗漏句尾：${line.id}`);
  return units;
}

export function mergeAlignment(input, report, refinement) {
  if(report?.version!==1||!Array.isArray(report.lines))throw new Error('歌词对齐报告格式无效');
  const output=structuredClone(input),byId=new Map();
  for(const result of report.lines){if(byId.has(result.id))throw new Error('对齐报告包含重复句子');byId.set(result.id,result);}
  const targets=output.lines.filter(l=>!l.locked);
  if(byId.size!==targets.length||targets.some(l=>!byId.has(l.id)))throw new Error('对齐报告没有完整覆盖待处理歌词');
  const originals=input.lines;
  for(const line of targets){
    const original={...line,start:line.alignment?.originalStart??line.start,end:line.alignment?.originalEnd??line.end};
    const result=byId.get(line.id);
    const words=recoverKeyword(original,assessLine(original,result),result,refinement?.lines.find(r=>r.id===line.id));
    const first=words[0];
    line.alignment={method:'qwen3-forced-aligner',model:report.model,version:1,
      originalStart:line.alignment?.originalStart??line.start,originalEnd:line.alignment?.originalEnd??line.end,
      basis:'两次音频窗口定位的一致性与时间边界检查，不代表人工确认的准确率',units:words};
    if(first?.charStart===0&&first.timing.status==='stable'&&line.timingSource!=='manual'&&line.accentMode!=='manual'&&line.accentSource!=='manual'){
      line.start=round(Math.max(output.audio?.start??0,first.start-.08));
    }
  }
  // Resolve incoming boundaries before calculating outgoing ones: an automatic
  // next line must never trim the end of a manually timed or locked neighbour.
  output.lines.forEach((line,i)=>{
    if(!i||line.locked)return;
    const previous=output.lines[i-1];
    if(line.start<=previous.start)line.start=originals[i].start;
    if(previous.locked||previous.timingSource==='manual'||previous.accentMode==='manual'||previous.accentSource==='manual'){
      line.start=Math.max(line.start,previous.end);
    }
  });
  output.lines.forEach((line,i)=>{
    if(line.locked)return;
    const original=originals[i],words=line.alignment.units,next=output.lines[i+1];
    // Keep a failed/overlapping boundary at its original position; never move a
    // locked neighbour or silently replace a user's manual timing.
    if(i&&line.start<=output.lines[i-1].start)line.start=original.start;
    const last=words.at(-1);
    if(line.timingSource!=='manual'&&line.accentMode!=='manual'&&line.accentSource!=='manual'&&last?.timing.endStable&&last.charEnd===[...line.text].length){
      line.end=round(Math.min(output.duration,last.end+.35));
    }
    if(next)line.end=round(Math.min(line.end,next.start));
    if(i&&output.lines[i-1].locked)line.start=Math.max(line.start,output.lines[i-1].end);
    if(line.end-line.start<.034)throw new Error(`对齐后句子边界冲突，请核对：${line.text}`);
    let previousEnd=line.start;
    line.words=words.flatMap(w=>{
      const end=Math.min(w.end,line.end);
      const valid=w.start>=previousEnd&&end>w.start;
      if(!valid){w.timing.status='review';w.timing.reasons.push('不在可用显示区间内');return [];}
      previousEnd=end;
      // Adjacent sung vowels can overlap a display cut. Preserve the observed
      // onset and raw end in alignment.units; only clip the display word span.
      return [{...w,end,timing:{...w.timing,...(end<w.end?{displayEndClipped:true}:{})}}];
    });
    const bad=words.filter(w=>w.timing.status!=='stable').length;
    line.alignment.stableWords=words.length-bad;line.alignment.totalWords=words.length;
    line.review=(line.review??[]).filter(s=>!/(转写|对齐|词级|重点词|句尾显示|间奏边界|自动时间)/.test(s));
    if(bad)line.review.push(`${bad} 个字词的时间需核对，可靠重点词仍可自动卡点`);
    if(line.accentMode!=='manual'&&line.accentSource!=='manual'){
      if(line.motionParams)delete line.motionParams.accentAt;
      if(line.plan)delete line.plan.accentAt;
    }
  });
  output.analysis??={};
  if(output.sections?.length){
    // Keep membership and ids, especially those attached to locked lines.
    for(const section of output.sections){
      const members=output.lines.filter(l=>l.sectionId===section.id);
      if(members.length){section.start=members[0].start;section.end=members.at(-1).end;}
    }
    output.sections=output.sections.filter((section,i,all)=>{
      if(section.type==='instrumental'){
        section.start=all[i-1]?.end??section.start;section.end=all[i+1]?.start??section.end;
      }
      return section.end>section.start;
    });
  }else{
    assignSections(output);
    output.lines=output.lines.map((line,i)=>originals[i].locked?structuredClone(originals[i]):line);
  }
  // Clocks are installed after merging, so validate structure without stale
  // automatic accents. Manually set values continue through normal validation.
  return normalizeConfig(output);
}

export async function alignLyrics(config,{onProgress=()=>{}}={}){
  config=normalizeConfig(config);verifyAudio(config.audio,ROOT);
  const targets=config.lines.filter(l=>!l.locked);
  if(!targets.length)return structuredClone(config);
  const options=settings(),python=join(ROOT,'.venv-alignment/bin/python');
  if(!existsSync(python))throw new Error('逐词对齐环境尚未安装，请按 docs/arranger.md 安装本地对齐依赖。');
  const model=options.alignmentModel??'Qwen/Qwen3-ForcedAligner-0.6B';
  const audio=join(ROOT,config.audio.src);
  const request={duration:config.duration,audio:config.audio,lines:targets.map(l=>({id:l.id,text:l.text,start:l.alignment?.originalStart??l.start,end:l.alignment?.originalEnd??l.end}))};
  const audioHash=hash(readFileSync(audio));
  async function getReport(request,refine=false){
    const key=hash({version:1,model,audio:audioHash,request});
    const prefix=refine?'alignment-refine':'alignment';
    const reportPath=join(WORK,'cache',`${prefix}-${key}.json`);
    if(existsSync(reportPath)){onProgress(refine?'复用重点词上下文复核结果':'复用已有逐词对齐结果');return readJSON(reportPath);}
    const input=join(WORK,'cache',`${prefix}-${key}.input.json`);writeJSON(input,request);
    let pending='';
    await run(python,[join(ROOT,'scripts/arrangement/align-lyrics.py'),'--audio',audio,'--input',input,'--output',reportPath,'--model',model,'--device',options.alignmentDevice??'auto',...(refine?['--refine']:[])],{
      timeout:1800000,env:{...process.env,HF_HOME:join(ROOT,'.hyperframes/models/huggingface'),HF_HUB_OFFLINE:'1'},
      onProgress:chunk=>{pending+=chunk;const rows=pending.split('\n');pending=rows.pop();for(const row of rows)try{const item=JSON.parse(row);if(item.message)onProgress(item.message);}catch{}},
    });
    return readJSON(reportPath);
  }
  const report=await getReport(request),refineLines=[];
  for(const line of targets){
    if(line.accentMode==='manual'||line.accentSource==='manual'||isRefrain(line.text)||!catalog.find(m=>m.name===line.motion)?.controls.accentAt)continue;
    const original=request.lines.find(l=>l.id===line.id),result=report.lines?.find(r=>r.id===line.id);
    const units=assessLine(original,result),focus=highlightStart([...line.text],line.highlight);
    if(units.find(w=>w.charStart===focus)?.timing.status==='stable')continue;
    const i=config.lines.findIndex(l=>l.id===line.id);
    const neighbours=config.lines.slice(Math.max(0,i-1),i+2).map(l=>({text:l.text,start:l.alignment?.originalStart??l.start,end:l.alignment?.originalEnd??l.end}));
    const context={text:neighbours.map(l=>l.text).join(''),start:neighbours[0].start,end:neighbours.at(-1).end,
      offset:i>0?[...neighbours[0].text].filter(c=>/[\p{L}\p{N}]/u.test(c)).length:0};
    // Long instrumental gaps don't provide useful linguistic context.
    refineLines.push({...original,...(context.end-context.start<=20?{context}:{})});
  }
  const refinement=refineLines.length?await getReport({...request,lines:refineLines},true):undefined;
  if(refinement&&(refinement.version!==1||!Array.isArray(refinement.lines)||refinement.lines.length!==refineLines.length
    ||new Set(refinement.lines.map(l=>l.id)).size!==refineLines.length||refineLines.some(l=>!refinement.lines.find(r=>r.id===l.id))))throw new Error('重点词复核报告不完整');
  return mergeAlignment(config,report,refinement);
}
