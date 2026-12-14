import { readFileSync } from 'node:fs';
const clean = s => s.replace(/\s+/g,'').trim();
const letters = s => [...s].filter(c=>/[\p{L}\p{N}]/u.test(c)).join('');

// whisper.cpp's token JSON can contain partial UTF-8 sequences. Reassemble the
// bytes before decoding; never silently put replacement glyphs into the lyrics.
export function readWhisper(file,duration) {
  const json=JSON.parse(readFileSync(file).toString('latin1'));
  const decoder=new TextDecoder('utf-8',{fatal:true});
  const units=[];let pending=[],begin=0,end=0,prob=[];
  for(const segment of json.transcription??[]){
    if(!pending.length) begin=segment.offsets.from/1000;
    end=segment.offsets.to/1000;pending.push(Buffer.from(segment.text,'latin1'));
    prob.push(...(segment.tokens??[]).filter(t=>t.p!==undefined).map(t=>t.p));
    let text;try{text=decoder.decode(Buffer.concat(pending));}catch{continue;}
    text=clean(text);
    if(text && !/^\[.*\]$/.test(text) && end>begin && begin<duration){
      units.push({text,start:Math.max(0,begin),end:Math.min(end,duration),confidence:prob.length?prob.reduce((a,b)=>a+b,0)/prob.length:0});
    }
    pending=[];prob=[];
  }
  if(pending.length) throw new Error('转写包含未完成的文字编码，请重新转写。');
  if(!units.length) throw new Error('没有识别出可用歌词，请提供歌词或 LRC 后重试。');
  return units;
}

export function splitUnits(units,maxChars=10) {
  const result=[];let bucket=[];
  const flush=()=>{if(bucket.length){result.push(bucket);bucket=[];}};
  for(const word of units){
    if([...word.text].length>maxChars) throw new Error('转写词组过长，需要更细的时间戳，不能按字数伪造分词时间。');
    if(bucket.length && (bucket.reduce((n,w)=>n+[...w.text].length,0)+[...word.text].length>maxChars || word.start-bucket.at(-1).end>.6)) flush();
    bucket.push(word);
    if(/[，。！？；,.!?;]$/.test(word.text)) flush();
  }
  flush();return result;
}
export function lineFromUnits(units,index,nextStart,duration) {
  let text='',words=[];
  for(const unit of units){
    const part=letters(unit.text);if(!part)continue;
    const charStart=[...text].length;text+=part;
    const start=Math.max(unit.start,words.at(-1)?.end??unit.start);
    if(unit.end>start) words.push({text:part,charStart,charEnd:[...text].length,start,end:unit.end});
  }
  if(!text) return null;
  const start=units[0].start,end=Math.min(duration,nextStart??duration,units.at(-1).end+.28);
  if(end-start<.034)return null;
  return {id:`line${index+1}`,text,start,end,words:words.filter(w=>w.end<=end),motion:'平静浮现',highlight:text.slice(0,1),
    source:{type:'whisper',confidence:Math.round(units.reduce((n,w)=>n+w.confidence,0)/units.length*100)/100},
    review:['自动转写与词级时间待核对']};
}

export function parseLRC(text,duration) {
  let offset=Number(text.match(/\[offset:([+-]?\d+)\]/i)?.[1]??0)/1000;
  const cues=[];
  for(const row of text.split(/\r?\n/)){
    const matches=[...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const content=clean(row.replace(/\[[^\]]*\]/g,''));
    for(const m of matches){const start=Number(m[1])*60+Number(m[2])+offset;if(start>=0&&start<duration)cues.push({text:content,start});}
  }
  cues.sort((a,b)=>a.start-b.start);
  return cues.map((c,i)=>({...c,end:cues[i+1]?.start??duration})).filter(c=>c.text&&c.end>c.start && !/^(作词|作曲|编曲|制作人|词[:：]|曲[:：]|混音|母带|录音|发行|版权)/.test(c.text));
}

// Align supplied text to observed ASR units by sequence matching, without
// inventing evenly-spaced word times. Low coverage is a visible review issue.
export function alignText(lines,units,duration) {
  if(lines.every(l=>Number.isFinite(l.start))){
    return lines.map((cue,i)=>{
      const nearby=units.filter(u=>u.start>=cue.start-.65&&u.start<cue.end);
      let aligned;
      try{aligned=alignText([{text:cue.text}],nearby,duration)[0];}catch{aligned={text:letters(cue.text),words:[],source:{confidence:0}};}
      const matched=aligned.words.filter(w=>w.start>=cue.start&&w.end<=cue.end);
      // A long LRC cue often includes the instrumental gap before the next line.
      // Bound the visual hold; do not let an ASR hallucination fill the interlude.
      const longCue=cue.end-cue.start>10;
      const end=longCue?Math.min(cue.end,cue.start+8.5,(matched.at(-1)?.end??cue.start+6.8)+1.2):cue.end;
      const words=matched.filter(w=>w.end<=end);
      const confidence=words.reduce((n,w)=>n+w.charEnd-w.charStart,0)/[...letters(cue.text)].length;
      return {id:`line${i+1}`,text:letters(cue.text),start:cue.start,end,words,motion:'平静浮现',highlight:[...letters(cue.text)][0],
        source:{type:'lrc+whisper',confidence,cueEnd:cue.end},
        review:[confidence<.8?'逐句歌词已匹配；词级转写不可靠，需核对重点时刻':'逐句歌词与自动对齐时间待核对',...(longCue?['句尾显示按阅读时长收束，间奏边界待核对']:[])]};
    });
  }
  const expected=lines.map(l=>letters(l.text??l));
  const target=[...expected.join('')],observed=[];
  units.forEach((u,i)=>[...letters(u.text)].forEach(c=>observed.push({c,i})));
  const rows=target.length+1,cols=observed.length+1;
  if(rows*cols>16000000) throw new Error('歌词过长，请分段导入。');
  const dp=Array.from({length:rows},()=>new Uint16Array(cols));
  for(let i=1;i<rows;i++)for(let j=1;j<cols;j++)dp[i][j]=target[i-1]===observed[j-1].c?dp[i-1][j-1]+1:Math.max(dp[i-1][j],dp[i][j-1]);
  const mapping=new Map();let i=target.length,j=observed.length;
  while(i&&j){if(target[i-1]===observed[j-1].c){mapping.set(--i,observed[--j].i);}else if(dp[i-1][j]>=dp[i][j-1])i--;else j--;}
  let cursor=0;
  return expected.map((text,k)=>{
    const ids=[...text].map((_,c)=>mapping.get(cursor+c));cursor+=[...text].length;
    const found=ids.filter(x=>x!==undefined),given=lines[k];
    if(!found.length && !Number.isFinite(given.start))throw new Error(`第 ${k+1} 句未能对齐，请提供 LRC 时间：${text}`);
    const start=given.start??units[found[0]].start,end=given.end??Math.min(duration,units[found.at(-1)].end+.2);
    const words=[];
    ids.forEach((id,c)=>{if(id===undefined)return;const unit=units[id];
      if(unit.start<start||unit.end>end)return;
      const last=words.at(-1);if(last?.unit===id&&last.charEnd===c){last.text+=[...text][c];last.charEnd++;}
      else if(!last||unit.start>=last.end)words.push({text:[...text][c],charStart:c,charEnd:c+1,start:unit.start,end:unit.end,unit:id});
    });
    return {id:`line${k+1}`,text,start,end,words:words.map(({unit,...w})=>w),motion:'平静浮现',highlight:[...text][0],
      source:{type:Number.isFinite(given.start)?'lrc+whisper':'text+whisper',confidence:found.length/[...text].length},
      review:found.length/[...text].length<.8?['歌词与转写匹配不足，请核对时间']:['自动对齐时间待核对']};
  });
}

export function splitLongLines(lines,max=10){
  return lines.flatMap(line=>{
    if([...line.text].length<=max)return [line];
    const pieces=[];let from=0;
    while(from<[...line.text].length){
      const upper=Math.min(from+max,[...line.text].length);
      let to=upper;
      if(upper<[...line.text].length){
        const options=(line.words??[]).map(w=>w.charStart).filter(x=>x>from+3&&x<=upper);
        if(!options.length)throw new Error(`长句「${line.text}」缺少拆句位置的词级时间，请补充时间或修改歌词。`);
        to=options.at(-1);
      }
      const words=(line.words??[]).filter(w=>w.charStart>=from&&w.charEnd<=to);
      const start=from===0?line.start:words[0]?.start;
      const next=(line.words??[]).find(w=>w.charStart>=to);
      const end=to===[...line.text].length?line.end:next?.start;
      if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw new Error('长句无法可靠拆分，请核对词级时间。');
      const text=[...line.text].slice(from,to).join('');
      pieces.push({...line,id:`${line.id}_${pieces.length+1}`,parentId:line.id,text,start,end,highlight:[...text][0],words:words.map(w=>({...w,charStart:w.charStart-from,charEnd:w.charEnd-from}))});
      from=to;
    }
    return pieces;
  });
}
