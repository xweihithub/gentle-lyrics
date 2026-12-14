import test from 'node:test';
import assert from 'node:assert/strict';
import { recoverKeyword, isRefrain } from './arrangement/alignment-recovery.mjs';
import { retimeConfig, refrainBeat } from './arrangement/timing.mjs';
import { editLine } from './arrangement/editing.mjs';

const unit=(text,charStart,start,end)=>({text,charStart,charEnd:charStart+1,start,end,timing:{status:'stable',endStable:true,reasons:[]}});
function fixture(){
  const line={id:'a',text:'我不放',highlight:'不',start:1,end:5};
  const units=[unit('我',0,1.2,1.6),unit('不',1,2,2.5),unit('放',2,3,3.5)];
  units[1].timing={status:'review',reasons:['起音不稳定']};
  const pass=(start,kind='window',repaired=false)=>({start:.5,end:5.5,kind,words:units.map((w,i)=>({...w,...(i===1?{start,end:start+.3,repaired}:{repaired:false})}))});
  return {line,units,baseline:{passes:[pass(2),pass(2.4)]},refinement:{id:'a',text:line.text,passes:[pass(2.42),pass(2.38),pass(2.41,'context'),pass(2.43,'context'),pass(2.39,'context')]},pass};
}
test('context majority replaces an outlying primary timestamp with a measured observation',()=>{
  const f=fixture(),r=recoverKeyword(f.line,f.units,f.baseline,f.refinement);
  assert.equal(r[1].start,2.41);assert.equal(r[1].timing.recovery.support,6);
  assert.equal(r[1].timing.recovery.contextSupport,3);assert.equal(f.units[1].start,2);
});
test('a split vote, missing context, repaired timestamps or overlapping neighbours cannot recover a word',()=>{
  for(const mutate of [
    f=>f.refinement.passes=[f.pass(2.4),f.pass(2.4),f.pass(2.4),f.pass(2.4),f.pass(2.4)],
    f=>f.refinement.passes=[f.pass(2.4,'context',true),f.pass(2.4,'context',true),f.pass(2.4,'context',true)],
    f=>f.refinement.passes=[f.pass(1.9,'context'),f.pass(1.9,'context'),f.pass(2.7,'context'),f.pass(2.7,'context'),f.pass(2.7,'context')],
    f=>f.units[2].start=2.6,
  ]){const f=fixture();mutate(f);assert.equal(recoverKeyword(f.line,f.units,f.baseline,f.refinement)[1].timing.status,'review');}
});
test('malformed recovery reports fail rather than accept partial coverage',()=>{
  const f=fixture();f.refinement.passes[0].words.pop();assert.throws(()=>recoverKeyword(f.line,f.units,f.baseline,f.refinement),/字词时间/);
});

function opening(){
  return {duration:10,audio:{src:'assets/song-excerpt.m4a'},sections:[],lines:[
    {id:'a',text:'我不放',highlight:'不放',motion:'平静浮现',start:1,end:5,
      words:[unit('我',0,1.2,2),unit('不',1,3,3.5),unit('放',2,4.3,4.72)],
      alignment:{units:[unit('我',0,1.2,2),unit('不',1,3,3.5),unit('放',2,4.3,4.72)]}},
    {id:'b',text:'握紧双手',highlight:'握紧',motion:'合拢',start:5,end:8,words:[unit('握',0,5.08,5.4),unit('紧',1,5.4,5.7)],alignment:{units:[]},motionParams:{intensity:.5}},
  ]};
}
test('sentence-initial words borrow only available trailing silence for an entrance',()=>{
  const c=opening(),r=retimeConfig(c);
  assert.equal(r.lines[1].start,4.76);assert.equal(r.lines[0].end,4.76);
  assert.equal(r.lines[1].motionParams.accentAt,5.08);
  assert.equal(r.lines[1].timingAdjustment.leadMs,320);
  assert.deepEqual(retimeConfig(r),r);
});
test('locked/manual neighbours and unconfirmed sung tails prevent early entrances',()=>{
  for(const mutate of [c=>c.lines[0].locked=true,c=>c.lines[0].timingSource='manual',c=>c.lines[0].alignment.units.at(-1).timing.endStable=false,c=>c.lines[1].timingSource='manual']){
    const c=opening();mutate(c);const r=retimeConfig(c);assert.equal(r.lines[1].start,5);assert.equal(r.lines[0].end,5);
  }
});

const beatMap={grid:{beats_sec:[4,4.5,5,5.5,6]},events:[{t:4.48,energy:.3},{t:5.02,energy:.2}]};
const refrain=()=>({id:'r',text:'啦啦啦啦',highlight:'啦啦',motion:'升起',start:3,end:7,alignment:{units:[]},words:[]});
test('only repeated nonlexical refrains can use explicit beat fallback; no word times are invented',()=>{
  const c={duration:8,lines:[refrain()],audio:{src:'assets/song-excerpt.m4a',duration:8}};
  const r=retimeConfig(c,{map:beatMap});assert.equal(r.lines[0].accentSource,'beat');assert.equal(r.lines[0].accentTarget.kind,'refrain-beat');
  assert.deepEqual(r.lines[0].words,[]);assert.equal(r.lines[0].motionParams.accentAt,5);
  assert.equal(refrainBeat({...refrain(),text:'我不放'},beatMap),undefined);
  assert.equal(isRefrain('啦啦啦啦啦'),true);assert.equal(isRefrain('啊我的爱'),false);
  assert.equal(retimeConfig(c).lines[0].accentSource,'template');
});
test('beat fallback requires an observed event and maps audio source offsets to video time',()=>{
  assert.equal(refrainBeat(refrain(),{...beatMap,events:[]}),undefined);
  const r=refrainBeat({...refrain(),start:9,end:13},beatMap,{start:8,sourceStart:2,duration:8});
  assert.equal(r.time,r.sourceTime+6);
});
test('saving an automatic refrain retains its beat while manual timing takes precedence',()=>{
  const c=retimeConfig({duration:8,lines:[refrain()],audio:{src:'assets/song-excerpt.m4a',duration:8}},{map:beatMap});
  const saved=editLine(c,'r',{accentMode:'auto',motionParams:{intensity:.5}},{map:beatMap});assert.equal(saved.lines[0].accentSource,'beat');
  const manual=editLine(saved,'r',{accentMode:'manual',motionParams:{accentAt:4.8}},{map:beatMap});assert.equal(retimeConfig(manual,{map:beatMap}).lines[0].motionParams.accentAt,4.8);
});
