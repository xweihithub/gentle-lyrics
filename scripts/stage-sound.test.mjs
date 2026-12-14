import test from 'node:test';
import assert from 'node:assert/strict';
import { dynamics, attacks, timbre } from './stages/sound.mjs';

test('music envelope follows the transient and decays without anticipating it',()=>{
  const pcm=new Int16Array(6000);
  pcm.fill(26000,2000,2200);
  const peaks=dynamics(pcm);
  assert.equal(peaks.length,30);
  assert.ok(peaks.slice(0,10).every(x=>x===0));
  assert.equal(peaks[10],100);
  assert.ok(peaks[11]>peaks[16]&&peaks[11]<100);
  assert.deepEqual(dynamics(pcm),peaks);
  assert.deepEqual(dynamics(new Int16Array(600)),[0,0,0]);
});

test('bass and bright attacks respond to different portions of the same signal',()=>{
  const pcm=Int16Array.from({length:12000},(_,i)=>Math.round(19000*Math.sin(2*Math.PI*i*(i<6000?65:2250)/6000)));
  const {bass,treble}=timbre(pcm);
  assert.equal(bass.length,60);assert.equal(treble.length,60);
  assert.ok(bass[29]>bass[59]*3);
  assert.ok(treble[59]>treble[29]*3);
  assert.deepEqual(timbre(new Int16Array(201)),{bass:[0,0],treble:[0,0]});
});
test('flowers use the stronger attack and leave time to open',()=>{
  const p=Array(270).fill(0);
  p[4]=27;p[8]=91;p[29]=88;p[109]=82;p[200]=70;
  assert.deepEqual(attacks(p),[[8,91],[109,82],[200,70]]);
  assert.deepEqual(attacks(Array(360).fill(0)),[]);
});
