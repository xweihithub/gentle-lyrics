import test from 'node:test';
import assert from 'node:assert/strict';
import { assessLine, mergeAlignment } from './arrangement/alignment.mjs';
import { retimeConfig, retimeLine } from './arrangement/timing.mjs';
import { editLine } from './arrangement/editing.mjs';
import { alignedClock, referenceAccent, catalog } from './motion-registry.mjs';

const line=()=>({id:'a',text:'我不放',start:1,end:5,highlight:'不放',motion:'合拢',motionParams:{intensity:.6,closeSpread:.3}});
const config=()=>({duration:12,lines:[line()],audio:{src:'assets/song-excerpt.m4a',start:0,sourceStart:0,duration:11}});
function report(l=line()){
  const words=[...l.text].map((text,i)=>({text,start:1.3+i,end:1.7+i,repaired:false}));
  return {version:1,model:'fixture',lines:[{id:l.id,text:l.text,passes:[{start:.35,end:5.45,words},{start:.85,end:5.12,words:words.map(w=>({...w,start:w.start+.02,end:w.end+.02}))}]}]};
}
test('known lyrics get character times; old low ASR coverage no longer blocks stable keywords',()=>{
  const c=config();c.lines[0].source={confidence:.2};
  const out=retimeConfig(mergeAlignment(c,report()));
  assert.equal(out.lines[0].motionParams.accentAt,2.3);
  assert.equal(out.lines[0].accentSource,'alignment');
  assert.equal(out.lines[0].motionParams.closeSpread,.3);
  assert.equal(out.lines[0].words.length,3);assert.equal(c.lines[0].start,1);
});
test('unstable and repaired keyword starts remain review items without made-up accents',()=>{
  for(const alter of [r=>r.lines[0].passes[1].words[1].start+=.4,r=>r.lines[0].passes[0].words[1].repaired=true]){
    const r=report();alter(r);const out=retimeConfig(mergeAlignment(config(),r));
    assert.equal(out.lines[0].motionParams.accentAt,undefined);
    assert.equal(out.lines[0].words[1].timing.status,'review');
  }
});
test('unstable non-keyword does not disable a separately stable keyword',()=>{
  const r=report();r.lines[0].passes[1].words[0].start+=.3;
  assert.equal(retimeConfig(mergeAlignment(config(),r)).lines[0].motionParams.accentAt,2.3);
});
test('missing trailing words, duplicated ids and mismatched text fail without mutating input',()=>{
  const c=config(),before=structuredClone(c);
  for(const alter of [r=>r.lines[0].passes.forEach(p=>p.words.pop()),r=>r.lines.push(r.lines[0]),r=>r.lines[0].text='你不放',r=>r.lines[0].passes[0].words[0].start=NaN]){
    const r=report();alter(r);assert.throws(()=>mergeAlignment(c,r));assert.deepEqual(c,before);
  }
});
test('locked lines remain byte-for-byte unchanged during alignment and retiming',()=>{
  const c=config();c.lines.push({...line(),id:'b',start:6,end:10,locked:true,motionParams:{accentAt:8},sectionId:'section2',sectionType:'verse'});
  c.lines[0].sectionId='section1';c.sections=[{id:'section1',type:'verse',start:1,end:5},{id:'section2',type:'verse',start:6,end:10}];
  const out=retimeConfig(mergeAlignment(c,report()));assert.deepEqual(out.lines[1],c.lines[1]);
});
test('manual accent and manually edited display boundaries survive optimization',()=>{
  const c=config();Object.assign(c.lines[0],{accentMode:'manual',accentSource:'manual',timingSource:'manual',motionParams:{accentAt:2.7},plan:{accentAt:2.7}});
  const out=retimeConfig(mergeAlignment(c,report()));assert.equal(out.lines[0].start,1);assert.equal(out.lines[0].motionParams.accentAt,2.7);assert.equal(out.lines[0].plan.accentAt,2.7);
});
test('a word spanning the highlight start cannot supply another syllable’s time',()=>{
  const l=line();l.words=[{text:'我不',charStart:0,charEnd:2,start:1.2,end:3}];
  retimeLine(l);assert.equal(l.motionParams.accentAt,undefined);
});
test('switching back from manual timing restores the measured keyword start',()=>{
  const c=retimeConfig(mergeAlignment(config(),report()));
  const manual=editLine(c,'a',{accentMode:'manual',motionParams:{accentAt:2.8}});
  assert.equal(manual.lines[0].accentSource,'manual');
  const auto=editLine(manual,'a',{accentMode:'auto'});assert.equal(auto.lines[0].motionParams.accentAt,2.3);
  const textEdit=editLine(auto,'a',{text:'你不放'});assert.equal(textEdit.lines[0].alignment,undefined);assert.deepEqual(textEdit.lines[0].words,[]);
});
test('a changed highlight recalculates from its own character',()=>{
  const c=retimeConfig(mergeAlignment(config(),report()));
  const out=editLine(c,'a',{highlight:'放',accentMode:'auto'});assert.equal(out.lines[0].motionParams.accentAt,3.3);
});
test('staggered motion anchors the first emphasized glyph and keeps a quick entrance',()=>{
  const rise=catalog.find(m=>m.id==='rise'),clock=alignedClock(rise,6,{accentAt:18},10,10);
  assert.equal(referenceAccent(rise,6),1.97);assert.equal(clock(1.97),18);
  assert.ok(clock(1.08)<=11.08);assert.ok(Math.abs(clock(1.97)-clock(1.62)-.35)<1e-9);
  const close=catalog.find(m=>m.id==='close');assert.equal(referenceAccent(close,0,{closeSpread:.5}),1.56);
  assert.equal(alignedClock(close,0,{closeSpread:.5,accentAt:3},0,6)(1.56),3);
});
test('two-window agreement is exposed as stability, not an accuracy score',()=>{
  const units=assessLine(line(),report().lines[0]);
  assert.equal(units[1].timing.agreementMs,20);assert.equal(units[1].confidence,undefined);
});

test('reapplying the same alignment has no cumulative timing drift',()=>{
  const once=retimeConfig(mergeAlignment(config(),report()));
  const twice=retimeConfig(mergeAlignment(once,report()));assert.deepEqual(twice,once);
});

test('clipping a trailing vowel to the next display window preserves its measured onset',()=>{
  const c=config(),r=report();c.lines[0].end=3.6;
  r.lines[0].passes.forEach(p=>{p.words[2].end=3.7;});
  c.lines.push({id:'b',text:'好',start:3.65,end:5,highlight:'好',motion:'平静浮现',locked:true});
  const out=mergeAlignment(c,r);assert.equal(out.lines[0].words[2].start,3.3);
  assert.equal(out.lines[0].words[2].end,3.65);assert.equal(out.lines[0].words[2].timing.status,'stable');
});

test('an early automatic next line cannot trim a manually timed neighbour',()=>{
  const c=config();c.lines[0]={...line(),end:1.25,timingSource:'manual',motion:'平静浮现',motionParams:{}};
  c.lines.push({...line(),id:'b',start:1.25,end:5});
  const r=report();r.lines[0].passes.forEach(p=>{p.words=[{text:'我',start:1.02,end:1.07},{text:'不',start:1.07,end:1.13},{text:'放',start:1.13,end:1.19}];});
  const second=report().lines[0];second.id='b';r.lines.push(second);
  const out=mergeAlignment(c,r);assert.equal(out.lines[0].end,1.25);assert.equal(out.lines[1].start,1.25);
});
