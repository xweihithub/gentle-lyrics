import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {directionKit} from './stages/direction.mjs';
import {songProfile,createMatcher} from './stages/matching.mjs';

const kit=directionKit();
const library=JSON.parse(readFileSync(new URL('../exports/lyrics-designs.json',import.meta.url)));
const quiet={duration:10,analysis:{moods:['温柔','治愈'],gentleness:.85},lines:[{text:'深呼吸',plan:{energy:.55}}]};
const grid=(bpm,n)=>({tempo:{bpm},events:Array.from({length:n},(_,i)=>({t:i*10/n}))});
const gentle=songProfile(quiet,grid(136,26));
const energetic=songProfile({duration:10,analysis:{moods:['电子'],gentleness:.1}},grid(144,58));
const line={id:'a',text:'出发去远方',word:'出发',intent:'继续',tier:'lift',section:'verse',start:1,end:3,at:2,energy:.5};
const resolve=(profile,items,lines=[line],prefs={})=>kit.resolve(lines,prefs,createMatcher(kit,profile).pickMotion(items)).cues;
const mine={...kit.motion.ripple,name:'云朵',tags:['soft']};

test('song moods can override a misleadingly fast tempo',()=>{
  assert.equal(gentle.tag,'soft');
  assert.equal(gentle.drive,41);
  assert.equal(createMatcher(kit,gentle).recommend().id,'sea');
  assert.equal(createMatcher(kit,energetic).recommend().id,'kinetic');
  const empty=createMatcher(kit,songProfile({})).recommend(library.style);
  assert.equal(empty.id,'sea');assert.equal(empty.mine,false);
});
test('source genre, arrangement mood and imagery can each affect the choice',()=>{
  for(const [name,id] of [['治愈','sea'],['梦幻','reef'],['浪漫','satin'],['古风','ink'],['轻快','pop'],['摇滚','alloy'],['电子','kinetic']]){
    const profile=songProfile({analysis:{moods:[name]}});
    assert.equal(createMatcher(kit,profile).recommend().id,id);
  }
  assert.equal(songProfile({}, {},'Heavy Metal').tag,'rock');
  assert.equal(songProfile({analysis:{summary:'在烟雨江南寄一封信'}}).tag,'ink');
});
test('energy and strike density use the audible interval only',()=>{
  const config={audio:{sourceStart:10,duration:5}};
  const profile=songProfile(config,{events:[{t:0},{t:10},{t:14.7},{t:15}],
    energy_phases:[{start:0,end:11,energy:.3},{start:11,end:19,energy:.8}]});
  assert.equal(profile.energy,70);assert.equal(profile.attacks,.4);
  assert.ok(songProfile({duration:10},grid(138,51)).drive>songProfile({duration:10},grid(76,10)).drive);
});
test('legacy and tagged artwork participate, disabled or unreadable posters remain manual',()=>{
  const m=createMatcher(kit,gentle);
  assert.equal(m.recommend(library.style).recipe.name,'湖畔');
  const tagged={...kit.style.pop,name:'星光',tags:['soft'],drive:41};
  assert.equal(m.recommend([...library.style,tagged]).recipe.name,tagged.name);
  for(const change of [{autoUse:false},{tags:['rock']},{fg:tagged.bg}]){
    assert.equal(m.recommend([{...tagged,...change}]).mine,false);
  }
  assert.equal(createMatcher(kit,energetic).recommend(library.style).recipe.name,'蓝调唱片');
  assert.deepEqual(kit.clean('motion',{...mine,tags:['soft','soft']}),mine);
  assert.throws(()=>kit.clean('style',{...tagged,tags:['wrong']}));
  assert.throws(()=>kit.clean('motion',{...mine,autoUse:'yes'}));
});
test('the same lyric can move differently by song and chorus energy',()=>{
  const [a]=resolve(gentle,[]);
  const [b]=resolve(energetic,[]);
  assert.equal(a.choice.name,'洇墨');assert.equal(b.choice.name,'点亮');
  const [c]=resolve(energetic,[],[{...line,tier:'peak',section:'chorus',energy:.9}]);
  assert.equal(c.choice.name,'疾切');assert.ok(c.choice.drive>b.choice.drive);
});
test('a saved motion joins eligible phrases, avoids quiet and locked lines, retains exact parameters',()=>{
  const [hit]=resolve(gentle,[mine]);
  assert.equal(hit.fromLibrary,true);assert.deepEqual(hit.choice,mine);
  for(const v of [{...mine,autoUse:false},{...mine,tags:['club']},{...mine,drive:99}]){
    assert.equal(resolve(gentle,[v])[0].fromLibrary,false);
  }
  assert.equal(resolve(energetic,[mine])[0].fromLibrary,false);
  for(const change of [{locked:true},{tier:'calm'}]){
    assert.ok(!resolve(gentle,[mine],[{...line,...change}])[0].choice);
  }
  assert.equal(resolve(gentle,[mine],[{...line,locked:true}],{lines:{a:{text:line.text,motion:'auto',pinned:true}}})[0].choice,null);
  const [special]=resolve(gentle,[mine],[{...line,text:'不能绝望',word:'绝望'}]);
  assert.equal(special.title,'不能绝望');assert.equal(special.choice.name,'回弹');
});
test('manual overrides are stable and a baked result replays with no user library',()=>{
  const result=resolve(gentle,[mine]);
  const manual={lines:{a:{text:line.text,motion:kit.motion.spark,pinned:true}}};
  assert.deepEqual(resolve(gentle,[mine],[line],manual)[0].choice,kit.motion.spark);
  assert.equal(resolve(gentle,[mine],[line],{motion:'off'})[0].choice,null);
  const baked=kit.prepare({lines:{a:{text:line.text,motion:result[0].choice,pinned:false}}});
  assert.deepEqual(resolve(energetic,[],[line],baked)[0].choice,mine);
  assert.deepEqual(resolve(gentle,[mine]),result);
});

test('floral imagery and music references refine the visual without changing the lyric timing',()=>{
  for(const [config,id] of [
    [{song:{title:'花开时节'}},'bloom'],
    [{lines:[{text:'看见一片花海'}]},'bloom'],
    [{analysis:{moods:['爵士','复古']}},'vinyl'],
    [{song:{genre:'Classical Piano'},lines:[{text:'当花开'}]},'strings']
  ]){
    const profile=songProfile(config);
    assert.equal(createMatcher(kit,profile).recommend().id,id);
    const custom={...kit.classic[id],name:'自选',tags:[profile.tag]};
    assert.equal(createMatcher(kit,profile).recommend([custom]).recipe.name,'自选');
    assert.deepEqual(kit.prepare({style:custom}).style,custom);
  }
  assert.equal(createMatcher(kit,songProfile({song:{title:'花开'}})).recommend([{...kit.classic.bloom,autoUse:false}]).mine,false);
});
