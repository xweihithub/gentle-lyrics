import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {directionKit} from './stages/direction.mjs';
import {normalizeConfig} from './lyrics-config.mjs';

const kit=directionKit();
const flame={id:'a',word:'火烧',text:'你说被火烧过',start:1,at:2,end:3,tier:'calm'};
const bird={id:'b',word:'凤凰',text:'才能出现凤凰',start:3.2,at:4.8,end:6,tier:'lift'};
const rows=[flame,bird];

test('only emphasize a lead when directed, keep the bridge across the quiet setup',()=>{
  const {cues,links}=kit.resolve(rows);
  assert.equal(cues[0].choice,undefined);
  assert.equal(cues[1].choice,kit.motion.shatter);
  assert.equal(links.length,1);
  const [bridge]=links;
  assert.equal(bridge.kind,'ember');
  assert.equal(cues[0].outgoing,cues[1].incoming);
  assert.ok(bridge.begin<flame.end&&bridge.split===bird.start&&bridge.end>bird.at);
  assert.equal(flame.outgoing,undefined);
});

test('the selected word and emotion take priority over the original entrance',()=>{
  const cue=change=>kit.resolve([{...bird,...change}]).cues[0].choice;
  assert.equal(cue({word:'绝望',text:'不能绝望',motion:'合拢'}),kit.motion.rebound);
  assert.equal(cue({word:'放弃',text:'放弃',negated:true}),kit.motion.rebound);
  assert.equal(cue({word:'啦啦',text:'啦啦啦',motion:'升起',effect:'音符'}),kit.motion.jump);
  assert.equal(cue({word:'投降',text:'只怕自己投降',motion:'心跳',intent:'决绝'}),kit.motion.rush);
  assert.equal(cue({word:'倔强',text:'倔强',motion:'升起'}),kit.motion.gather);
});

test('retain negation in titles and vary a reprise without changing a manual recipe',()=>{
  const first={...bird,text:'就算失望不能绝望',word:'绝望',energy:.72};
  const next={...first,id:'c',start:7,at:8,end:9,energy:.4};
  const {cues}=kit.resolve([first,next]);
  assert.equal(cues[0].title,'不能绝望');
  assert.equal(cues[1].prefix,'就算失望');
  assert.equal(cues[1].word,'绝望');
  assert.ok(cues[1].choice.drive<cues[0].choice.drive);
  assert.deepEqual(kit.resolve([first,next],{motion:kit.motion.rush}).cues[1].choice,kit.motion.rush);
});

test('adjacent lines can link intelligently or continuously, with silence and locks respected',()=>{
  const pair=(a,b)=>[{...flame,word:a,text:a},{...bird,word:b,text:b}];
  assert.equal(kit.resolve(pair('飞翔','自由')).links[0].kind,'wind');
  assert.equal(kit.resolve(pair('握紧','不放')).links[0].kind,'thread');
  assert.equal(kit.resolve(pair('多久','多久')).links[0].kind,'echo');
  const different=pair('山林','海洋');
  assert.equal(kit.resolve(different).links.length,0);
  assert.equal(kit.resolve(different,{link:'all'}).links.length,1);
  for(const prefs of [{link:'off'},{motion:'off'},{lines:{a:{text:flame.text,motion:'off'}}}]){
    assert.equal(kit.resolve(rows,prefs).links.length,0);
  }
  for(const change of [{start:4},{locked:true},{end:3.3}]){
    assert.equal(kit.resolve([flame,{...bird,...change}],{link:'all'}).links.length,0);
  }
});

test('bulk overrides skip locked lines and stale text never receives a pinned recipe',()=>{
  const locked={...bird,locked:true};
  const resolve=(line,extra={})=>kit.resolve([line],{motion:kit.motion.mist,...extra}).cues[0];
  assert.equal(resolve(locked).choice,null);
  const record={text:bird.text,motion:kit.motion.rush};
  assert.equal(resolve(locked,{lines:{b:record}}).choice,null);
  const pinned={lines:{b:{...record,pinned:true}}};
  assert.deepEqual(resolve(locked,pinned).choice,record.motion);
  assert.deepEqual(resolve({...bird,text:'新的凤凰'},pinned).choice,kit.motion.mist);
  assert.deepEqual(resolve(bird,{lines:{b:{...record,motion:'auto'}}}).choice,kit.motion.shatter);
});

test('exported artwork survives normalization without altering lyrics or timecodes',()=>{
  const config=JSON.parse(readFileSync(new URL('../lyrics.config.json',import.meta.url)));
  const clean=normalizeConfig(structuredClone(config));
  const [line]=clean.lines;
  const performance=kit.prepare({style:{...kit.style.ink,name:'湖畔',accent:'#34efab'},
    lines:{[line.id]:{text:line.text,pinned:true,motion:{...kit.motion.gather,name:'再起',enter:'waveIn'}}}});
  config.background={seed:'test',design:'kinetic',performance};
  const restored=normalizeConfig(JSON.parse(JSON.stringify(config)));
  assert.deepEqual(restored.background.performance,performance);
  assert.deepEqual(restored.lines,clean.lines);
  assert.deepEqual(restored.audio,clean.audio);
});

test('the editor accepts only known render parameters and strips extra fields',()=>{
  for(const motion of [{drive:120},{enter:'constructor'},{hold:'__proto__'},{name:'  '},{name:'长'.repeat(25)}]){
    assert.throws(()=>kit.prepare({motion:{...kit.motion.rise,...motion}}));
  }
  for(const style of [{pattern:'bad'},{bg:'url(x)'},{font:'external'}]){
    assert.throws(()=>kit.prepare({style:{...kit.style.ink,...style}}));
  }
  assert.throws(()=>kit.prepare({link:'random'}));
  assert.deepEqual(kit.clean('motion',{...kit.motion.rush,script:'bad'}),kit.motion.rush);
});

test('every editable phase and look is supported by the local drawing engine',()=>{
  const code=readFileSync(new URL('../assets/vendor/jizura-type.js',import.meta.url),'utf8');
  assert.match(code,/MIT License/);
  assert.doesNotMatch(code,/fetch\(|Math\.random|Date\.now|window\.J\b/);
  const env={window:{},document:{createElement:()=>({getContext:()=>({})})}};
  runInNewContext(code,env);
  const J=env.window.createGentleType();
  for(const key of ['enter','hold','exit','treat']){
    for(const id of Object.keys(kit.menus[key])){
      assert.ok(Object.hasOwn(J[key.toUpperCase()],id),key+' '+id);
    }
  }
  for(const v of Object.values(kit.motion))assert.deepEqual(kit.clean('motion',v),v);
  for(const v of Object.values({...kit.style,...kit.classic}))assert.deepEqual(kit.clean('style',v),v);
});
