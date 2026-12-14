import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

// Fixed-rate amplitude + attack. Decode only at build time so seeks, renders
// and live playback respond to the same transients, even in a muted browser.
export function dynamics(samples) {
  const bands = [];
  let low=0, last=0;
  for(let i=0;i<samples.length;i+=200){
    let bass=0, signal=0;
    for(let j=i;j<Math.min(samples.length,i+200);j++){
      const s=samples[j]/32768;
      low+=(s-low)*.14;
      bass+=low*low; signal+=s*s;
    }
    const level=Math.sqrt((bass*2+signal)/200);
    bands.push(level*.56+Math.max(0,level-last)*2.6);
    last=last*.54+level*.46;
  }
  const max=[...bands].sort((a,b)=>a-b)[Math.floor(bands.length*.985)]||1;
  let env=0;
  return bands.map(v=>{env=Math.max(env*.80,Math.min(1,v/max));return Math.round(env*100);});
}

// Two slow envelopes for the weight of the low end and the sheen of attacks.
// Use the same 6 kHz decode as the original pulse, including its trim points.
export function timbre(samples){
  const bass=[],treble=[];
  let low=0,mid=0;
  for(let i=0;i<samples.length;i+=200){
    let body=0,air=0;
    for(let j=i;j<Math.min(i+200,samples.length);j++){
      const s=samples[j]/32768;
      low+=.12*(s-low);
      mid+=.73*(s-mid);
      body+=low*low;
      air+=(s-mid)**2;
    }
    bass.push(Math.sqrt(body/200));
    treble.push(Math.sqrt(air/200));
  }
  function smooth(values,attack,release){
    const peak=[...values].sort((a,b)=>a-b)[Math.floor(values.length*.99)]||1;
    let level=0;
    return values.map(v=>{
      const target=Math.min(1,v/peak);
      level+=(target-level)*(target>level?attack:release);
      return Math.round(100*level);
    });
  }
  return {bass:smooth(bass,.34,.105),treble:smooth(treble,.54,.16)};
}

// Pick the strongest attack in successive phrases, with a minimum gap so
// a new flower has time to unfurl. All times here are source-clip relative.
export function attacks(pulse){
  const events=[];
  let begin=0;
  while(begin<pulse.length){
    let best=-1,strength=0;
    for(let i=begin;i<Math.min(begin+90,pulse.length);i++){
      const jump=pulse[i]-(pulse[i-1]??0);
      const weight=.62*jump+.38*pulse[i];
      if(jump>5&&weight>strength){best=i;strength=weight;}
    }
    if(best<0){begin+=90;continue;}
    events.push([best,pulse[best]]);
    begin=best+51;
  }
  return events;
}

export function songDynamics(root,audio){
  if(!audio.volume)return {pulse:[]};
  const result=spawnSync('ffmpeg',['-nostdin','-v','error','-ss',String(audio.sourceStart),'-i',join(root,audio.src),'-t',String(audio.duration),'-vn','-ac','1','-ar','6000','-f','s16le','-'],{maxBuffer:32*1024*1024});
  if(result.status!==0){
    console.warn('音量分析不可用，保留段落与歌词动效。');
    return {pulse:[]};
  }
  const bytes=result.stdout;
  const pcm=new Int16Array(bytes.buffer,bytes.byteOffset,Math.floor(bytes.length/2));
  const pulse=dynamics(pcm);
  return {pulse,...timbre(pcm),attacks:attacks(pulse)};
}

export const songPulse=(root,audio)=>songDynamics(root,audio).pulse;
