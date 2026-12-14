// Compare JIZURA's phrase-length proposal and the final host-timed cuts with
// identical input lines, recorded start/end times, tempo data and profile.
import {readFileSync} from 'node:fs';
import {engine} from './engine.mjs';
import {profiles,compose} from './plan.mjs';

const file=new URL('../../.hyperframes/demos/jizura-study/study.json',import.meta.url);
const {lines,plans,meta}=JSON.parse(readFileSync(file,'utf8'));
const {duration,beats,energy}=plans[0];
const {J}=engine();
function measure(plan){
  let cuts=0,recaps=0,single=0,emphasisSplits=0;
  const offsets=[];
  const examples=[];
  for(const [i,line] of lines.entries()){
    if(line.locked)continue;
    const items=plan.cuts.filter(c=>c.line===i&&c.layout!=='interlude');
    cuts+=items.length;
    recaps+=items.filter(c=>c.recap).length;
    const parts=items.filter(c=>!c.recap);
    if(parts.map(c=>c.text).join('')!==line.text)throw Error('Incomplete text '+line.id);
    const start=line.highlight?line.text.indexOf(line.highlight):-1;
    const end=start<0?-1:start+line.highlight.length;
    let text='';
    for(const part of parts){
      if(text){
        if(start>=0&&text.length>start&&text.length<end)emphasisSplits++;
        const onset=line.sing[[...text].length]?.[0];
        if(onset!=null)offsets.push(Math.abs(onset-part.start));
      }
      if([...part.text].length===1)single++;
      text+=part.text;
    }
    if(line.id==='line39')examples.push(...items.map(c=>[c.text,Number(c.start.toFixed(3))]));
  }
  offsets.sort((a,b)=>a-b);
  const percentile=p=>Math.round(1000*offsets[Math.floor((offsets.length-1)*p)]);
  return {cuts,recaps,single,emphasisSplits,boundaries:offsets.length,over100ms:offsets.filter(s=>s>.100001).length,
    medianMs:percentile(.5),p90Ms:percentile(.9),maxMs:percentile(1),examples};
}
console.log(meta.version,meta.commit,meta.revision);
for(const profile of profiles){
  const native=J.plan;
  let before;
  J.plan=(...args)=>{
    const result=native(...args);
    before??=measure(result);
    return result;
  };
  try{
    const after=measure(compose(J,{lines,duration,beats,energy},profile));
    console.log(JSON.stringify({name:profile.name,before,after}));
  }finally{J.plan=native;}
}
