import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { stagePlayer } from './stages/player.mjs';

// Exercise the same inlined clock setter and hf-seek listener as the export.
function player(){
  const paints=[];
  const ctx={save(){},restore(){},fillRect(){},scale(){},createPattern(){},
    createImageData(){return {data:new Uint8ClampedArray(0)};},putImageData(){}};
  const element=()=>({style:{},dataset:{},querySelectorAll:()=>[],getContext:()=>ctx});
  const canvas={...element(),width:1080,dataset:{design:'reef'}};
  const scene={dataset:{scene:JSON.stringify({choruses:[],breaks:[],seed:4})}};
  const area=element();
  const document={
    createElement:element,querySelector:element,
    getElementById:id=>({concert:canvas,'night-sea':scene,'lyric-area':area})[id]||element()
  };
  let seek,clock;
  const window={addEventListener(type,fn){if(type==='hf-seek')seek=fn;}};
  const play=runInNewContext('('+stagePlayer.toString()+')',{window,document});
  const painter=name=>()=>({t})=>paints.push([name,t]);
  play({fromTo(target){clock=target;}},100,()=>()=>.5,
    Object.fromEntries(['reef','satin','bloom','vinyl','strings'].map(id=>[id,painter(id)])),{pulse:[],start:0,lines:[]});
  return {canvas,area,paints,clock,seek};
}

test('a burst of full-size seeks paints the final tank frame and waits for it',async()=>{
  const {clock,seek,paints,canvas}=player();
  clock.seconds=41.1;
  clock.seconds=43.9;
  const jobs=[];
  seek({detail:{time:43.9,waitUntil:p=>jobs.push(p)}});
  assert.equal(jobs.length,1);
  await Promise.all(jobs);
  assert.deepEqual(paints,[['reef',0],['reef',43.9]]);
  clock.seconds=47;
  canvas.changeDesign('satin');
  await Promise.resolve();
  assert.deepEqual(paints.slice(2),[['satin',47]]);
});

test('preview reuses tank frames while lettering keeps moving on its own clock',()=>{
  const {canvas,area,paints,clock}=player();
  canvas.changeDesign('reef',true);
  clock.seconds=42;
  const start=area.style.transform;
  clock.seconds=42.01;
  assert.notEqual(area.style.transform,start);
  clock.seconds=42+1/30;
  clock.seconds=42;
  assert.deepEqual(paints.slice(2),[['reef',42],['reef',42+1/30],['reef',42]]);
});

test('full-song stage initialization defers redundant paints and seeks backwards exactly',async()=>{
  const {clock,canvas,paints,seek}=player();
  for(const id of ['bloom','strings','vinyl']){
    canvas.changeDesign(id);
    const from=paints.length;
    for(let i=0;i<100;i++)clock.seconds=i/10;
    const pending=[];
    seek({detail:{time:3.3,waitUntil:p=>pending.push(p)}});
    await Promise.all(pending);
    assert.deepEqual(paints.slice(from),[[id,3.3]]);
  }
});
