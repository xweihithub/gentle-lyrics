import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT,WORK,hash,readJSON,writeJSON } from './common.mjs';
const norm=s=>s.replace(/[\s（）()\-]/g,'').toLowerCase();
async function get(url){
  const response=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0','Referer':'https://y.qq.com/'},signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new Error('歌词查询暂时不可用');return response.json();
}
export async function lookupLyrics({title,artist,duration,audioHash}){
  // Reuse the verified version for this supplied recording, never by title alone.
  const known=join(ROOT,'assets/songs/juqiang-healing.mp3');
  if(existsSync(known)&&audioHash===hash(readFileSync(known)))return {text:readFileSync(join(ROOT,'assets/songs/juqiang-healing.lrc'),'utf8'),source:'QQ 音乐同版本逐句歌词',songmid:'001x1TV939ORH9'};
  if(!title||!artist)return null;
  const cache=join(WORK,'cache',`lyrics-${hash({title,artist,duration})}.json`);
  if(existsSync(cache))return readJSON(cache);
  const payload={comm:{ct:11,cv:0,uin:'0',format:'json'},req:{module:'music.search.SearchCgiService',method:'DoSearchForQQMusicMobile',param:{query:`${title} ${artist}`,search_type:0,num_per_page:10,page_num:1,searchid:'1234567890123',highlight:false,grp:true,selectors:{},vec_selectors:[]}}};
  const result=await get('https://u.y.qq.com/cgi-bin/musicu.fcg?data='+encodeURIComponent(JSON.stringify(payload)));
  const candidates=[];
  const visit=v=>{if(Array.isArray(v))v.forEach(visit);else if(v&&typeof v==='object'){
    if(v.mid&&v.singer&&Math.abs(Number(v.interval)-duration)<3 && norm(v.title??v.name??'')===norm(title) && v.singer.some(s=>norm(s.name)===norm(artist)))candidates.push(v);
    Object.values(v).forEach(visit);
  }};visit(result);
  const unique=[...new Map(candidates.map(c=>[c.mid,c])).values()];if(unique.length!==1)return null;
  const mid=unique[0].mid,response=await get('https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?'+new URLSearchParams({songmid:mid,format:'json',nobase64:'1',g_tk:'5381'}));
  if(response.code!==0||!response.lyric?.includes('[00:'))return null;
  const value={text:response.lyric,source:'QQ 音乐同名、同歌手、近似时长版本；时间待核对',songmid:mid};writeJSON(cache,value);return value;
}
