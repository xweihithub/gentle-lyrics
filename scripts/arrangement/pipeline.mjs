import { cpSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { ROOT,WORK,hash,run,settings,readJSON,writeJSON } from './common.mjs';
import { readWhisper } from './transcript.mjs';
import { prepareLyrics,arrange } from './planner.mjs';
import { buildProject } from './build.mjs';
import { lookupLyrics } from './lyrics-lookup.mjs';
import { retimeConfig } from './timing.mjs';
import { alignLyrics } from './alignment.mjs';
import { assignSections } from './sections.mjs';

export async function analyzeSong({audio,lyrics='',title='',artist='',lookup=true,onProgress=()=>{}}){
  if(!audio||!existsSync(audio)||!statSync(audio).isFile())throw new Error('请选择可读取的本地音频文件。');
  const settingsValue=settings(),bytes=readFileSync(audio),digest=hash(bytes);
  const dir=join(WORK,'cache',digest);mkdirSync(dir,{recursive:true});
  const ext=extname(audio).toLowerCase();
  if(!['.mp3','.wav','.m4a','.flac','.ogg','.aac','.mp4'].includes(ext))throw new Error('不支持的音频格式。');
  const asset=`assets/songs/${digest.slice(0,16)}${ext}`;mkdirSync(join(ROOT,'assets/songs'),{recursive:true});
  if(!existsSync(join(ROOT,asset)))cpSync(audio,join(ROOT,asset));
  onProgress('读取歌曲时长');
  const probe=JSON.parse(await run('ffprobe',['-v','error','-show_entries','format=duration:format_tags=title,artist:stream=codec_type','-of','json',audio]));
  const duration=Number(probe.format.duration);
  if(!Number.isFinite(duration)||duration<.4||!probe.streams.some(s=>s.codec_type==='audio'))throw new Error('输入文件没有有效音轨。');
  if(duration>1800)throw new Error('当前支持 30 分钟内的单曲，请先截取歌曲。');
  const mapPath=join(dir,'audiomap.json'),asrPath=join(dir,`whisper-${hash(settingsValue.whisperModel).slice(0,12)}.json`);
  if(!existsSync(mapPath)){
    onProgress('分析节奏、能量与停顿');
    await run(join(ROOT,'.venv/bin/python'),[join(ROOT,'scripts/arrangement/analyze-beatgrid.py'),audio,'-o',mapPath]);
  }
  if(!existsSync(asrPath)){
    if(!settingsValue.whisperModel||!existsSync(settingsValue.whisperModel))throw new Error('本地 Whisper 模型不存在，请配置 whisperModel。');
    onProgress('本地识别歌词与字词时间');const wav=join(dir,'audio.wav');
    await run('ffmpeg',['-v','error','-y','-i',audio,'-ar','16000','-ac','1',wav]);
    await run('whisper-cli',['-m',settingsValue.whisperModel,'-l',settingsValue.language??'zh','-f',wav,'-ojf','-of',asrPath.slice(0,-5),'-ml','1']);
  }
  const map=readJSON(mapPath),units=readWhisper(asrPath,duration),song={title:title||probe.format.tags?.title||basename(audio,ext),artist:artist||probe.format.tags?.artist||''};
  let lyricSource=lyrics?'用户提供歌词':'本地 Whisper 转写';
  if(!lyrics&&lookup){
    onProgress('匹配同版本逐句歌词');
    try{const match=await lookupLyrics({...song,duration,audioHash:digest});if(match){lyrics=match.text;lyricSource=match.source;}}catch(error){onProgress('公开歌词暂不可用，继续本地转写并标注待核对');}
  }
  onProgress('Qwen 理解全曲、按语义分句');
  const prepared=await prepareLyrics(units,map,song,lyrics);
  const config={schemaVersion:1,song,duration:Math.round(duration*1000)/1000,karaoke:true,audio:{src:asset,start:0,sourceStart:0,duration:Math.round(duration*1000)/1000,volume:1},
    ...prepared,sections:[],provenance:{audioHash:digest,asr:'whisper.cpp',lyricSource,model:settingsValue.model,createdAt:new Date().toISOString()}};
  assignSections(config);
  writeJSON(join(dir,'prepared.json'),config);
  const aligned=await alignLyrics(config,{onProgress});
  const arranged=await arrange(aligned,map,{onProgress});
  const result=retimeConfig(await alignLyrics(arranged,{onProgress}),{map});
  onProgress('生成字体与可播放预览');await buildProject(result,{preview:true});
  writeJSON(join(WORK,'current.json'),{config:result,map,revision:hash(result)});
  onProgress('编排完成');return result;
}
