import { cpSync, mkdirSync, existsSync, mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createConnection } from 'node:net';
import { normalizeConfig, verifyAudio } from '../lyrics-config.mjs';
import { ROOT, WORK, run, writeJSON, settings } from './common.mjs';
export const PROJECT=join(ROOT,'.hyperframes/demos/arranged-song');
const SCENE='compositions/moonwords.html';
const served=async()=>{try{return (await fetch('http://127.0.0.1:3031/api/projects/arranged-song/preview',{method:'HEAD'})).headers.get('etag');}catch{return null;}};
let etag=null;
export async function buildProject(input,{preview=false}={}){
  const config=normalizeConfig(input);verifyAudio(config.audio,ROOT);
  mkdirSync(WORK,{recursive:true});const staging=mkdtempSync(join(WORK,'build-'));
  try{
  mkdirSync(join(staging,'compositions'),{recursive:true});
  for(const name of ['assets','motions','effects'])cpSync(join(ROOT,name),join(staging,name),{recursive:true});
  for(const name of ['index.html','compositions/moonwords.html','lyrics.schema.json'])cpSync(join(ROOT,name),join(staging,name));
  writeJSON(join(staging,'lyrics.config.json'),config);
  writeJSON(join(staging,'package.json'),{name:'arranged-song',private:true,type:'module'});
  const font=settings().fontSource;
  if(!font||!existsSync(font))throw new Error('请在 arranger.settings.local.json 配置完整 fontSource，以保证新歌词字形一致。');
  await run(join(ROOT,'.venv/bin/python'),[join(ROOT,'scripts/arrangement/subset-font.py'),font,join(staging,'lyrics.config.json'),join(staging,'assets/fonts/choices/ChoiceXiaolai.ttf')]);
  await run(process.execPath,[join(ROOT,'scripts/sync-lyrics.mjs'),'--project',staging]);
  // A running preview serves the copied files on a later load; relaunching it costs seconds per edit.
  const running=preview&&await previewServing();
  const stale=running&&existsSync(join(PROJECT,SCENE))&&!readFileSync(join(staging,SCENE)).equals(readFileSync(join(PROJECT,SCENE)))?etag??await served():null;
  cpSync(staging,PROJECT,{recursive:true});
  if(preview&&!running)await run('npx',['--yes','hyperframes@0.9.52','preview',PROJECT,'--background','--port','3031'],{timeout:120000});
  // It notices changed files a moment after they land, and a player loading before that would show the previous edit.
  for(let tries=0;stale&&tries<40&&(etag=await served())===stale;tries++)await new Promise(done=>setTimeout(done,40));
  return config;
  }finally{rmSync(staging,{recursive:true,force:true});}
}
export function previewServing(port=3031,timeout=1000){
  return new Promise(resolve=>{
    const socket=createConnection({host:'127.0.0.1',port}),done=alive=>{socket.destroy();resolve(alive);};
    socket.setTimeout(timeout);socket.once('connect',()=>done(true));socket.once('error',()=>done(false));socket.once('timeout',()=>done(false));
  });
}
