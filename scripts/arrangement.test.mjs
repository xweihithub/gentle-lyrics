import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,cpSync,readFileSync,writeFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { discoverMotions,motionRoot,catalog,motionRuntime } from './motion-registry.mjs';
import { normalizeConfig } from './lyrics-config.mjs';
import { parseLRC,readWhisper,alignText,splitLongLines,lineFromUnits } from './arrangement/transcript.mjs';
import { choreograph,validateDecisions,energyAt } from './arrangement/planner.mjs';

const base=()=>({duration:20,analysis:{gentleness:.8,moods:['温柔'],summary:'test'},lines:[
  {id:'a',text:'我和我最后的倔强',start:0,end:5,highlight:'倔强',motion:'砸落',words:[{text:'倔强',charStart:6,charEnd:8,start:2,end:3}]},
  {id:'b',text:'握紧双手绝对不放',start:5,end:10,highlight:'不放',motion:'合拢'},
  {id:'c',text:'我和我最后的倔强',start:10,end:15,highlight:'倔强',motion:'砸落'},
  {id:'d',text:'下一站是不是天堂',start:15,end:20,highlight:'天堂',motion:'升起'},
]});
const decision=l=>({id:l.id,highlight:l.highlight,emotion:'坚定',candidates:['砸落','合拢'],intensity:.6,reason:'温柔而坚定'});
const map={energy_phases:[{start:0,end:10,energy:.2},{start:10,end:20,energy:.8}]};

test('new template folders are discovered without changing a central enum',t=>{
 const dir=mkdtempSync(join(tmpdir(),'motion-discovery-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));cpSync(motionRoot,dir,{recursive:true});
 cpSync(join(dir,'quiet'),join(dir,'new_motion'),{recursive:true});const file=join(dir,'new_motion/manifest.json'),m=JSON.parse(readFileSync(file));m.id='new_motion';m.name='新模板';writeFileSync(file,JSON.stringify(m));
 assert.equal(discoverMotions(dir).length,catalog.length+1);assert.ok(discoverMotions(dir).find(m=>m.name==='新模板'));
 m.name='平静浮现';writeFileSync(file,JSON.stringify(m));assert.throws(()=>discoverMotions(dir),/重复/);
});
test('all registered templates compile into the offline render runtime',async()=>{const runtime=await motionRuntime();for(const m of catalog)assert.ok(runtime.includes(JSON.stringify(m.name)));assert.ok(!runtime.includes('fetch('));});
test('LRC supports offsets, repeated timestamps and explicit blank interludes',()=>{
 const cues=parseLRC('[offset:100]\n[00:01.20][00:08.30]我不放\n[00:04.00]\n[00:10.00]作词：某人',20);
 assert.equal(cues.length,2);assert.equal(cues[0].start,1.3);assert.equal(cues[0].end,4.1);assert.equal(cues[1].start,8.4);
});
test('Whisper byte fragments combine before UTF-8 decoding, retaining observed time',t=>{
 const dir=mkdtempSync(join(tmpdir(),'whisper-bytes-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const bytes=Buffer.from('强');const data={transcription:[{text:bytes.subarray(0,2).toString('latin1'),offsets:{from:10,to:100},tokens:[{p:.8}]},{text:bytes.subarray(2).toString('latin1'),offsets:{from:100,to:300},tokens:[{p:.8}]}]};
 const file=join(dir,'asr.json');writeFileSync(file,Buffer.from(JSON.stringify(data),'latin1'));
 assert.deepEqual(readWhisper(file,1),[{text:'强',start:.01,end:.3,confidence:.8}]);
});
test('text alignment uses recorded times and reports unmatched lyrics',()=>{
 const units=[...`我不放`].map((text,i)=>({text,start:2+i,end:2.5+i,confidence:.9}));
 const [line]=alignText([{text:'我不放'}],units,10);assert.equal(line.start,2);assert.equal(line.words[1].start,3);
 assert.throws(()=>alignText([{text:'云海'}],units,10),/未能对齐/);
});
test('LRC matching is local in time, so a repeated chorus does not steal other timestamps',()=>{
 const units=[0,10].flatMap(offset=>[...`我不放`].map((text,i)=>({text,start:offset+i,end:offset+i+.5,confidence:.9})));
 const lines=alignText([{text:'我不放',start:0,end:4},{text:'我不放',start:10,end:14}],units,20);
 assert.equal(lines[1].words[0].start,10);assert.equal(lines[0].words[2].start,2);
});
test('long lines split only on observed word boundaries; missing timing fails',()=>{
 const text='一二三四五六七八九十十一';
 const line={id:'long',text,start:0,end:15,words:[...text].map((text,i)=>({text,charStart:i,charEnd:i+1,start:i,end:i+.8}))};
 const pieces=splitLongLines([line]);assert.equal(pieces.map(l=>l.text).join(''),text);assert.ok(pieces.every(l=>[...l.text].length<=10));assert.equal(pieces[1].start,10);
 assert.throws(()=>splitLongLines([{...line,words:[]}]),/缺少拆句/);
});
test('a late ASR match cannot extend an LRC lyric through an instrumental gap',()=>{
 const [line]=alignText([{text:'我不放',start:10,end:32}],
  [{text:'我',start:10,end:11},{text:'不放',start:29,end:30}],40);
 assert.equal(line.end,18.5);assert.equal(line.source.cueEnd,32);
 assert.ok(line.words.every(w=>w.end<=line.end));assert.ok(line.source.confidence<.8);
 assert.ok(line.review.some(s=>s.includes('间奏')));
});
test('model replies must contain each requested id, valid templates and real highlights',()=>{
 const c=base(),d=c.lines.map(decision);assert.equal(validateDecisions({lines:d},c.lines).length,4);
 for(const mutate of [a=>a.pop(),a=>a[1].id='a',a=>a[0].candidates=['未知'],a=>a[0].highlight='不存在',a=>a[0].intensity=2]){
  const copy=structuredClone(d);mutate(copy);assert.throws(()=>validateDecisions({lines:copy},c.lines));
 }
});
test('locked lines survive automatic arrangement byte for byte',()=>{
 const c=base();c.lines[0].locked=true;c.lines[0].motionParams={accentAt:2.1};
 const result=choreograph(c,c.lines.slice(1).map(decision),map);assert.deepEqual(result.lines[0],c.lines[0]);
});
test('gentle songs and consecutive emphatic phrases avoid repeated high impact',()=>{
 const c=base(),result=choreograph(c,c.lines.map(decision),map);
 assert.ok(result.lines.filter(l=>l.motion==='砸落').length<=1);assert.equal(result.lines[0].motion,result.lines[2].motion);
});
test('short phrases fall back to a readable simple template and receive a review flag',()=>{
 const c=base();c.lines=[{...c.lines[0],end:1,words:[]}];const r=choreograph(c,c.lines.map(decision),map);
 assert.equal(r.lines[0].motion,'平静浮现');assert.ok(r.lines[0].review.some(s=>s.includes('偏短')));
});
test('keyword timing comes from the actual aligned word and missing times stay absent',()=>{
 const c=base(),result=choreograph(c,c.lines.map(decision),map);
 assert.equal(result.lines[0].motionParams.accentAt,2);assert.equal(result.lines[1].motionParams.accentAt,undefined);
});
test('audio energy is integrated over the displayed interval',()=>{assert.equal(energyAt(map,5,15),.5);});
test('unsupported parameters and out of bounds accents are rejected',()=>{
 const c=base();c.lines[0].motionParams={intensity:.5};assert.throws(()=>normalizeConfig(c),/不支持/);
 c.lines[0].motionParams={accentAt:0};assert.throws(()=>normalizeConfig(c),/过于接近/);
});

test('repeated passages form chorus sections and musical gaps remain instrumental',async()=>{
  const {assignSections}=await import('./arrangement/sections.mjs');
  const config={analysis:{},lines:[...Array(6)].map((_,i)=>({id:`l${i}`,text:['甲','乙','丙'][i%3],start:i*3+(i>=3?10:0),end:i*3+2+(i>=3?10:0)}))};
  assignSections(config);assert.deepEqual(config.sections.map(s=>s.type),['chorus','instrumental','chorus']);assert.equal(config.sections[1].start,8);assert.equal(config.sections[1].end,19);
});

test('uncertain alignment does not silently drive a keyword accent',()=>{
  const c=base();c.lines[0].source={confidence:.4};const result=choreograph(c,c.lines.map(decision),map);
  assert.equal(result.lines[0].motionParams.accentAt,undefined);assert.ok(result.lines[0].review.some(s=>s.includes('缺少可靠')));
});

test('editing a song with an interlude preserves finite sections and locking preserves the reason',async()=>{
  const {editLine}=await import('./arrangement/editing.mjs');
  const c=base();c.duration=30;c.lines=c.lines.slice(0,2);c.lines[1].start=20;c.lines[1].end=25;
  c.lines[0].plan={reason:'原始自动选择理由'};
  const locked=editLine(c,'a',{locked:true});
  assert.equal(locked.lines[0].plan.reason,'原始自动选择理由');
  assert.deepEqual(locked.sections.find(s=>s.type==='instrumental'),{id:'section2',type:'instrumental',start:5,end:20});
  const edited=editLine(locked,'a',{end:6});
  assert.equal(edited.sections[1].start,6);assert.deepEqual(edited.lines[0].words,[]);
  assert.throws(()=>editLine(locked,'a',{end:24}),/重叠/);assert.equal(locked.lines[0].end,5);
});
test('nudging a line moves its sung timing and keeps the word timing; the window follows only where neighbours leave room',async()=>{
  const {editLine}=await import('./arrangement/editing.mjs');
  const c=base();c.lines[1].start=5.5;c.lines[0].motionParams={accentAt:2};
  const early=editLine(c,'a',{shift:-.1});
  assert.deepEqual([early.lines[0].start,early.lines[0].end],[0,5]);
  assert.deepEqual(early.lines[0].words.map(w=>[w.start,w.end]),[[1.9,2.9]]);
  assert.equal(early.lines[0].motionParams.accentAt,1.9);assert.equal(early.lines[0].plan.accentAt,1.9);assert.equal(early.lines[0].review,undefined);
  const late=editLine(c,'a',{shift:.1});
  assert.deepEqual([late.lines[0].start,late.lines[0].end],[.1,5.1]);assert.deepEqual(late.lines[0].words.map(w=>[w.start,w.end]),[[2.1,3.1]]);
  assert.equal(late.lines[0].timingSource,'manual');assert.deepEqual(late.lines[1],early.lines[1]);
  assert.throws(()=>editLine(c,'c',{shift:.1}),/不能再晚/);assert.throws(()=>editLine(c,'c',{shift:-.1}),/不能再早/);
});
test('undo restores a line exactly, word timing included, and only that line',async()=>{
  const {editLine,restoreLine}=await import('./arrangement/editing.mjs');
  const c=base();c.duration=30;c.lines=c.lines.slice(0,2);c.lines[1].start=20;c.lines[1].end=25;
  const original=editLine(c,'a',{locked:false}),before=structuredClone(original.lines[0]);
  assert.equal(before.words.length,1);
  const edited=editLine(original,'a',{text:'改过的倔强',end:6});
  assert.deepEqual(edited.lines[0].words,[]);
  const undone=restoreLine(edited,'a',before);
  assert.deepEqual(undone.lines[0],before);assert.deepEqual(undone.lines[1],original.lines[1]);
  assert.equal(undone.sections.find(s=>s.type==='instrumental').start,5);
  assert.throws(()=>restoreLine(edited,'a',{...before,id:'b'}),/不是这句/);
  assert.throws(()=>restoreLine(edited,'zz',before),/未找到/);
});
test('refrain syllables light on the coarsest beat subdivision that fits the line',async()=>{
 const {refrainBeatWords,retimeConfig}=await import('./arrangement/timing.mjs');
 const beats={grid:{beats_sec:Array.from({length:40},(_,i)=>i*.5)},events:[]};
 const line=(start,end)=>({id:'r',text:'啦啦啦啦啦啦啦啦',start,end,highlight:'啦',motion:'平静浮现'});
 assert.deepEqual(refrainBeatWords(line(0,8.5),beats).map(w=>[w.start,w.end]),[0,1,2,3,4,5,6,7].map(t=>[t,t+.5]));
 assert.deepEqual(refrainBeatWords(line(0,2.5),beats).map(w=>w.start),[0,.25,.5,.75,1,1.25,1.5,1.75]);
 assert.equal(refrainBeatWords(line(0,1),beats),undefined,'eight syllables cannot fit two beats');
 assert.equal(refrainBeatWords({...line(0,8.5),text:'我和我最后的倔强',highlight:'倔强'},beats),undefined);
 const config={duration:9,lines:[line(0,8.5)]},out=retimeConfig(config,{map:beats});
 assert.equal(out.lines[0].beatWords.length,8);assert.equal(out.lines[0].words,undefined,'beat times never pose as aligned words');
 assert.throws(()=>normalizeConfig({...out,karaoke:'yes'}),/karaoke/);
 const broken=structuredClone(out);broken.lines[0].beatWords[1].start=.2;
 assert.throws(()=>normalizeConfig(broken),/节拍字时间或字符重叠/);
});
test('a preview that is busy re-reading copied files still counts as running; a closed port does not',async t=>{
 const { createServer }=await import('node:net');const { previewServing }=await import('./arrangement/build.mjs');
 const sockets=[],busy=createServer(socket=>sockets.push(socket));await new Promise(resolve=>busy.listen(0,'127.0.0.1',resolve));
 t.after(()=>{sockets.forEach(s=>s.destroy());busy.close();});
 assert.equal(await previewServing(busy.address().port,200),true);
 const closed=createServer();await new Promise(resolve=>closed.listen(0,'127.0.0.1',resolve));const port=closed.address().port;await new Promise(resolve=>closed.close(resolve));
 assert.equal(await previewServing(port,200),false);
});
test('every motion and effect folder gets a library card with a sample line; an effect without its own sample shows its longest trigger',async()=>{
  const { libraryItems }=await import('./arrangement/library.mjs'),{ readdirSync }=await import('node:fs'),items=libraryItems();
  const folders=kind=>readdirSync(new URL(`../${kind}s/`,import.meta.url),{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>`${kind}-${e.name}`).sort();
  assert.deepEqual(items.map(i=>i.key).sort(),[...folders('effect'),...folders('motion')].sort());
  for(const item of items){
    assert.ok(item.name&&item.description&&item.words.length&&/^[0-9a-f]{12}$/.test(item.version),item.key);
    assert.ok(item.sample.text.includes(item.sample.word),item.key);
  }
  assert.deepEqual(items.find(i=>i.name==='神光').sample,{text:'我就是我自己的神',word:'神',motion:'升起',effect:'神光'});
});
