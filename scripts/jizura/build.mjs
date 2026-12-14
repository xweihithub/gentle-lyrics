import {readFileSync,writeFileSync,mkdirSync,copyFileSync,existsSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {commit,engine} from './engine.mjs';
import {profiles,compose} from './plan.mjs';
import {installStage} from './stage.mjs';
import {songPulse} from '../stages/sound.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const input=join(root,'.hyperframes/demos/arranged-song');
const output=join(root,'.hyperframes/demos/jizura-study');
const file=p=>readFileSync(p,'utf8');
const from=p=>file(join(input,p));
const save=(path,data)=>{mkdirSync(dirname(path),{recursive:true});writeFileSync(path,data);};
const compiled=JSON.parse(from('lyrics.config.json'));
const {config,revision}=JSON.parse(file(join(root,'.hyperframes/arrangement/current.json')));
const scene=from('compositions/moonwords.html');
const json=x=>JSON.stringify(x).replaceAll('<','\\u003c');
if(JSON.stringify(config.lines)!==JSON.stringify(compiled.lines)||JSON.stringify(config.audio)!==JSON.stringify(compiled.audio)||
   config.duration!==compiled.duration)throw Error('工作台编排和整首预览不一致，请先同步整首预览。');
if(!/^assets\/songs\/[\w.-]+$/.test(config.audio.src))throw Error('验证版只读取 assets/songs/ 内的本地曲目');
const audio=readFileSync(join(input,config.audio.src));
const hash=createHash('sha256').update(audio).digest('hex');
if(hash!==config.provenance?.audioHash)throw Error('音频哈希不符，不能复用这一版节拍表。');
const grid=join(root,'.hyperframes/arrangement/cache',hash,'audiomap.json');
const beats=(existsSync(grid)?JSON.parse(file(grid)).grid.beats_sec:[])
  .map(t=>t-config.audio.sourceStart+config.audio.start).filter(t=>t>=0&&t<config.duration);
const energy=songPulse(input,config.audio).map(v=>v/100);
const lines=config.lines.map(({id,text,highlight,start,end,locked,sectionId,sectionType})=>{
  const tag=scene.split('<div id="'+id+'" class="clip stanza"')[1]?.split('>')[0];
  if(!tag)throw Error('预览中缺少歌词 '+id);
  const sing=JSON.parse(tag.match(/data-sing="([^"]+)"/)?.[1]||'[]');
  return {id,text,highlight,start,end,locked:!!locked,sectionId,sectionType,sing};
});
const {J,bundle,license,version,names}=engine(process.env.JIZURA_DIR||resolve(root,'../JIZURA'));
const score={lines,duration:config.duration,beats,energy};
const plans=profiles.map(p=>compose(J,score,p));
const stats=plans.map(p=>({...p.profile,style:p.styleKey,seed:p.seed,lines:new Set(p.cuts.map(c=>c.line)).size,
  cuts:p.cuts.length,layouts:new Set(p.cuts.map(c=>c.layout)).size,entrances:new Set(p.cuts.map(c=>c.enter)).size,
  transitions:p.cuts.filter(c=>c.trans||c.morph).length,events:p.events.length}));
const meta={version,commit,revision,beatCount:beats.length,energyFrames:energy.length,
  locks:lines.filter(l=>l.locked).map(l=>l.id),stats,modules:names};
const stage='window.mountJizura=function(tl,total){const J='+bundle+';return ('+
  installStage.toString()+')(J,'+json(plans)+','+json(lines)+',tl,total);};';
const hook='window.__timelines.moonwords=tl;';
if(!scene.includes(hook))throw Error('原时间线未注册');
const mounted=scene.replace('<!-- lyrics:end --></div></div>',()=>'<!-- lyrics:end --></div>'+
  '<canvas id="jizura-screen" width="1080" height="1920" data-layout-ignore="true" style="visibility:hidden;position:absolute;inset:0;z-index:9;width:1080px;height:1920px"></canvas></div>')
  .replace(hook,()=>hook+'\nwindow.jizuraStudy=window.mountJizura(tl,total);');
if(!mounted.includes('id="jizura-screen"'))throw Error('缺少视觉层挂载位置');
const fonts=[...new Set([...scene.matchAll(/url\(['"]?(assets\/fonts\/[a-zA-Z0-9_./-]+)['"]?\)/g)].map(m=>m[1]))];
const notices=['NotoSansSC','NotoSerifSC','Xiaolai'].map(f=>'assets/fonts/choices/'+f+'-OFL.txt');
for(const a of ['assets/vendor/gsap.min.js',config.audio.src,...fonts,...notices]){
  mkdirSync(dirname(join(output,a)),{recursive:true});copyFileSync(join(input,a),join(output,a));
}
save(join(output,'assets/vendor/JIZURA-LICENSE.txt'),license);
save(join(output,'assets/vendor/jizura.js'),stage);
save(join(output,'compositions/moonwords.html'),mounted);
save(join(output,'index.html'),from('index.html').replace('<script src="assets/vendor/jizura-type.js"></script>','')
  .replace('</head>','<script src="assets/vendor/jizura.js"></script></head>'));
save(join(output,'study.json'),JSON.stringify({meta,lines,plans},null,2));
console.log(JSON.stringify({...meta,modules:names.length},null,2));

// A local single-file player can be opened with no running server or external fonts.
const page=file(join(root,'scripts/jizura/audition.html'));
// One optional isolated reroll per line for the audition page. Geometry and
// time slots are shared between the two takes. No editor state is stored.
const rerolls=Object.fromEntries(lines.filter(l=>!l.locked).map(l=>[l.id,1]));
const alternatives=profiles.map((p,i)=>{
  const {cuts,events}=compose(J,score,p,rerolls);
  if(cuts.length!==plans[i].cuts.length||cuts.some((c,j)=>c.start!==plans[i].cuts[j].start||c.end!==plans[i].cuts[j].end)){
    throw Error('重排不能改变原镜头的时间');
  }
  return {cuts,events};
});
const data=(mime,bytes)=>'data:'+mime+';base64,'+bytes.toString('base64');
let inner=mounted.replace(/^<template>/,'').replace(/<\/template>\s*$/,'')
  .replace('id="jizura-screen" width="1080" height="1920"','id="jizura-screen" width="648" height="1152"');
for(const f of fonts)inner=inner.replaceAll(f,data('font/ttf',readFileSync(join(input,f))));
const fontLicenses=notices.map(f=>'/*! '+f+'\n'+from(f)+'\n*/\n').join('');
const parts={gsap:fontLicenses+from('assets/vendor/gsap.min.js'),engine:stage,stage:inner,alternatives:json(alternatives),
  audio:data(config.audio.src.endsWith('.mp3')?'audio/mpeg':'audio/mp4',audio),
  metadata:json({duration:config.duration,song:config.song,audio:config.audio,stats,version})};
save(join(root,'exports/jizura-study.html'),page.replace(/@@(\w+)@@/g,(_,key)=>parts[key]));

