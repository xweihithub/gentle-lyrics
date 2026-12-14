import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {grouped,compose,profiles} from './jizura/plan.mjs';
import {engine} from './jizura/engine.mjs';

const input={text:'飞过千山万水',highlight:'千山',start:1,end:4,sectionType:'chorus',
  sing:[[1,1.4],[1.4,1.9],[2,2.1],[2.5,2.8],[3.13,3.55],[3.55,3.94]]};
const words=['飞过千','山万水'].map(text=>({text}));
test('JIZURA splits at singing onsets and keeps emphasized words intact',()=>{
  assert.deepEqual(grouped(input,words),[
    {text:'飞过',start:1},{text:'千山',start:2},{text:'万水',start:3.13}
  ]);
  const verse=grouped({...input,sectionType:'verse'},words);
  assert.equal(verse.length,2);
  assert.equal(verse.map(x=>x.text).join(''),input.text);
});
test('JIZURA falls back on locked, fast, unaligned or unmatched lyrics',()=>{
  for(const row of [{locked:true},{end:1.6},{sing:[]},{text:'飞过千山'}]){
    const l={...input,...row};
    assert.deepEqual(grouped(l,words),[{text:l.text,start:l.start}]);
  }
  const row={...input,text:'我在风中大声的唱',highlight:'大声',end:5,
    sing:[...input.sing,[4,4.4],[4.4,5]]};
  assert.deepEqual(grouped(row,[{text:row.text}]).map(x=>x.text),['我在风中','大声的唱']);
});

const dir=process.env.JIZURA_DIR||'../JIZURA';
const study='.hyperframes/demos/jizura-study/study.json';
test('JIZURA reproduces the whole study with exact vocal timing and isolated rerolls',
  {skip:!existsSync(join(dir,'.git'))||!existsSync(study)},()=>{
  const {lines,plans}=JSON.parse(readFileSync(study,'utf8'));
  const {duration,beats,energy}=plans[0];
  const score={lines,duration,beats,energy};
  const {J}=engine(dir);
  const focus=lines.findIndex(l=>l.id==='line39'&&!l.locked);
  const selected=focus>=0?focus:lines.findIndex(l=>!l.locked);
  const all=Object.fromEntries(lines.map(l=>[l.id,1]));
  for(const [p,profile] of profiles.entries()){
    const baseline=compose(J,score,profile);
    assert.ok(JSON.stringify(baseline)===JSON.stringify(plans[p]),'plan must match its saved preview');
    const alternate=compose(J,score,profile,all);
    const single=compose(J,score,profile,{[lines[selected].id]:1});
    for(const [i,row] of lines.entries()){
      const cuts=plan=>plan.cuts.filter(c=>c.line===i);
      const current=cuts(baseline), changed=cuts(alternate);
      assert.ok(JSON.stringify(cuts(single))===JSON.stringify(i===selected?changed:current),'isolated reroll '+row.id);
      if(row.locked){assert.equal(current.length+changed.length,0);continue;}
      assert.ok(JSON.stringify(current)!==JSON.stringify(changed),'alternate take '+row.id);
      assert.equal(current.map(c=>c.text).join(''),row.text);
      assert.equal(current[0].start,row.start);
      assert.equal(current.at(-1).end,row.end);
      let index=0;
      for(const [k,c] of current.entries()){
        assert.ok(c.dur>0);
        assert.ok(Math.abs(c.start-(k===0?row.start:row.sing[index][0]))<.001);
        if(k>0)assert.equal(current[k-1].end,c.start);
        assert.equal(changed[k].start,c.start);
        assert.equal(changed[k].end,c.end);
        index+=[...c.text].length;
      }
    }
  }
});
