import { createServer } from 'node:http';
import { existsSync, readFileSync, writeFileSync, mkdirSync, openSync, readdirSync, statSync, createReadStream } from 'node:fs';
import { join, extname } from 'node:path';
import { homedir } from 'node:os';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { ROOT,WORK,hash,readJSON,writeJSON,settings } from './common.mjs';
import { publicCatalog } from '../motion-registry.mjs';
import { publicEffects } from '../effect-registry.mjs';
import { backdrop } from '../background.mjs';
import { editLine, restoreLine } from './editing.mjs';
import { analyzeSong } from './pipeline.mjs';
import { arrange } from './planner.mjs';
import { buildProject } from './build.mjs';
import { alignLyrics } from './alignment.mjs';
import { retimeConfig } from './timing.mjs';
import { relayPreview } from './preview-proxy.mjs';
import { library, buildLibrary, clipFile } from './library.mjs';

const PORT=Number(process.env.LYRICS_PORT||3030),statePath=join(WORK,'current.json'),relay=relayPreview(3031);
mkdirSync(WORK,{recursive:true});
if(process.argv.includes('--background')){
  try{const response=await fetch(`http://127.0.0.1:${PORT}/api/health`);if(response.ok){console.log(`歌词编排工作台：http://localhost:${PORT}`);process.exit(0);}}catch{}
  const log=openSync(join(WORK,'server.log'),'a');
  const child=spawn(process.execPath,[new URL(import.meta.url).pathname],{cwd:ROOT,detached:true,stdio:['ignore',log,log],env:process.env});
  child.unref();writeFileSync(join(WORK,'server.pid'),String(child.pid));
  console.log(`歌词编排工作台：http://localhost:${PORT}（PID ${child.pid}）`);process.exit(0);
}
let job={status:'idle',message:''},saving=false;
// Per-line undo stacks live in memory; a whole-song rebuild makes them meaningless, so it clears them.
const history=new Map();
// Backdrop seeds this song had before each re-roll (null = the one drawn from its title), so a re-roll can be stepped back.
const backdrops=[];
// Sample clips are made in the background, apart from song jobs, so editing never waits for them.
const clips={making:false,error:''};
function makeClips(retry=false){
  if(clips.making||(clips.error&&!retry)||library().every(item=>item.fresh))return;
  clips.making=true;clips.error='';
  buildLibrary().catch(error=>{clips.error=error.message;console.error(error.message);}).finally(()=>{clips.making=false;});
}
const current=()=>existsSync(statePath)?readJSON(statePath):null;
const json=(res,code,data)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
const snapshot=()=>{const state=current();return {...state,job,look:state?.config?backdrop(state.config).name:'',backdrops:backdrops.length,undo:Object.fromEntries([...history].map(([id,stack])=>[id,stack.length])),catalog:publicCatalog(),effects:publicEffects(),model:settings().model,previewURL:'/api/projects/arranged-song/preview?__hf_shader_capture_scale=1&__hf_shader_loading=player'};};
async function body(req,max=3000000){const chunks=[];let size=0;for await(const c of req){size+=c.length;if(size>max)throw new Error('文件或请求过大');chunks.push(c);}return Buffer.concat(chunks);}
function startJob(work){
  if(job.status==='running'||saving)throw new Error('已有任务正在处理，请稍候。');
  job={status:'running',message:'准备中'};history.clear();
  Promise.resolve().then(()=>work(message=>{job.message=message;})).then(()=>{job={status:'done',message:'预览已更新'};}).catch(error=>{job={status:'error',message:error.message};console.error(error.message);});
}
// Single-line edits and backdrop re-rolls rebuild inline so the response already carries the new preview revision.
async function applyChange(input,change){
  if(job.status==='running'||saving)throw new Error('请等待当前任务完成');
  const state=current();
  if(!state||input.revision!==state.revision)throw new Error('编排已更新，请刷新后再试');
  saving=true;
  try{
    const config=change(state);
    if(hash(config)===state.revision)return null;
    await buildProject(config,{preview:true});writeJSON(statePath,{...state,config,revision:hash(config)});
    return state.config.lines.find(l=>l.id===input.id);
  }finally{saving=false;}
}
function playerFile(){
  const cache=join(homedir(),'.npm/_npx');
  for(const folder of readdirSync(cache)){
    const base=join(cache,folder,'node_modules/hyperframes');
    try{if(readJSON(join(base,'package.json')).version==='0.9.52')return join(base,'dist/hyperframes-player.global.js');}catch{}
  }
  throw new Error('请先运行 npm run check，安装固定版本的 HyperFrames。');
}
const server=createServer(async(req,res)=>{
  try{
    const host=req.headers.host??'';
    if(![`localhost:${PORT}`,`127.0.0.1:${PORT}`].includes(host))return json(res,403,{error:'只允许本机访问'});
    if(relay(req,res))return;
    const url=new URL(req.url,`http://${host}`);
    if(req.method!=='GET'&&(req.headers['x-lyrics-request']!=='1'||(req.headers.origin&&!['http://localhost:'+PORT,'http://127.0.0.1:'+PORT].includes(req.headers.origin))))return json(res,403,{error:'请求来源无效'});
    if(req.method==='GET'&&url.pathname==='/api/health')return json(res,200,{ok:true});
    if(req.method==='GET'&&url.pathname==='/api/state')return json(res,200,snapshot());
    if(req.method==='POST'&&url.pathname==='/api/upload'){
      if(job.status==='running')return json(res,409,{error:'请等待当前任务完成'});
      const filename=decodeURIComponent(req.headers['x-filename']??''),ext=extname(filename).toLowerCase();
      if(!['.mp3','.m4a','.wav','.flac','.ogg','.aac','.mp4'].includes(ext))throw new Error('请选择支持的音频文件');
      const bytes=await body(req,200*1024*1024),file=join(WORK,'uploads',hash(bytes)+ext);mkdirSync(join(WORK,'uploads'),{recursive:true});writeFileSync(file,bytes);
      return json(res,200,{audio:file,title:filename.slice(0,-ext.length)});
    }
    if(req.method==='POST'&&url.pathname==='/api/analyze'){
      const input=JSON.parse(await body(req));
      // Browser uploads are the only local paths accepted through this endpoint.
      if(typeof input.audio!=='string'||!input.audio.startsWith(join(WORK,'uploads')+'/')||input.audio.includes('..'))throw new Error('请先选择并上传本地歌曲');
      startJob(onProgress=>analyzeSong({...input,onProgress}));backdrops.length=0;return json(res,202,{ok:true});
    }
    if(req.method==='POST'&&url.pathname==='/api/rearrange'){
      const data=JSON.parse(await body(req)),state=current();
      if(!state||data.revision!==state.revision)return json(res,409,{error:'编排已更新，请刷新后再试'});
      startJob(async onProgress=>{
        const arranged=await arrange(state.config,state.map,{onProgress,fresh:true});
        const result=retimeConfig(await alignLyrics(arranged,{onProgress}),{map:state.map});onProgress('更新预览');
        await buildProject(result,{preview:true});writeJSON(statePath,{...state,config:result,revision:hash(result)});
      });return json(res,202,{ok:true});
    }
    if(req.method==='POST'&&url.pathname==='/api/realign'){
      const data=JSON.parse(await body(req)),state=current();
      if(!state||data.revision!==state.revision)return json(res,409,{error:'编排已更新，请刷新后再试'});
      startJob(async onProgress=>{
        const result=retimeConfig(await alignLyrics(state.config,{onProgress}),{map:state.map});
        if(current()?.revision!==state.revision)throw new Error('对齐期间编排已改变，请刷新后重试');
        onProgress('更新歌词与重点词卡点');
        await buildProject(result,{preview:true});writeJSON(statePath,{...state,config:result,revision:hash(result)});
      });return json(res,202,{ok:true});
    }
    if(req.method==='POST'&&url.pathname==='/api/save'){
      const input=JSON.parse(await body(req));
      const before=await applyChange(input,state=>editLine(state.config,input.id,input.line,{map:state.map}));
      if(before){const stack=history.get(input.id)??[];stack.push(before);history.set(input.id,stack.slice(-30));}
      return json(res,200,snapshot());
    }
    if(req.method==='POST'&&url.pathname==='/api/undo'){
      const input=JSON.parse(await body(req)),stack=history.get(input.id);
      if(!stack?.length)throw new Error('这句没有可以撤销的修改');
      await applyChange(input,state=>restoreLine(state.config,input.id,stack.at(-1)));
      stack.pop();if(!stack.length)history.delete(input.id);
      return json(res,200,snapshot());
    }
    if(req.method==='POST'&&url.pathname==='/api/background'){
      const input=JSON.parse(await body(req));
      if(input.back&&!backdrops.length)throw new Error('已经是最早的背景了');
      const seed=input.back?backdrops.at(-1):randomBytes(4).toString('hex');let before;
      await applyChange(input,state=>{const {background,...config}=state.config;before=background?.seed??null;return seed?{...config,background:{seed}}:config;});
      if(input.back)backdrops.pop();else backdrops.push(before);
      return json(res,200,snapshot());
    }
    if(url.pathname==='/api/library'){makeClips(req.method==='POST');return json(res,200,{items:library(),making:clips.making,error:clips.error});}
    const clip=req.method==='GET'&&/^\/library\/((?:motion|effect)-[a-z][a-z0-9_]*)\.mp4$/.exec(url.pathname);
    if(clip){
      const file=clipFile(clip[1]);if(!existsSync(file))return json(res,404,{error:'小样还没生成'});
      const size=statSync(file).size,range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range??''),from=range?Number(range[1]):0,to=range?.[2]?Math.min(Number(range[2]),size-1):size-1;
      if(from>to)return json(res,416,{error:'范围无效'});
      res.writeHead(range?206:200,{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Length':to-from+1,'Cache-Control':'max-age=31536000,immutable',...(range?{'Content-Range':`bytes ${from}-${to}/${size}`}:{})});
      return createReadStream(file,{start:from,end:to}).pipe(res);
    }
    if(req.method==='GET'&&url.pathname==='/api/export'){
      const state=current();if(!state)throw new Error('还没有编排');
      res.writeHead(200,{'Content-Type':'application/json','Content-Disposition':'attachment; filename="lyrics.config.json"'});return res.end(JSON.stringify(state.config,null,2));
    }
    const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css'};
    let file=url.pathname==='/vendor/player.js'?playerFile():files[url.pathname]?join(ROOT,'workbench',files[url.pathname]):null;
    if(!file)return json(res,404,{error:'页面不存在'});
    res.writeHead(200,{'Content-Type':file.endsWith('.css')?'text/css':file.endsWith('.js')?'text/javascript':'text/html; charset=utf-8','Cache-Control':'no-cache'});res.end(readFileSync(file));
  }catch(error){json(res,400,{error:error.message});}
});
server.listen(PORT,'127.0.0.1',()=>{console.log(`歌词编排工作台 http://localhost:${PORT}`);makeClips();});
