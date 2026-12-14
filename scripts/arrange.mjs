import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { analyzeSong } from './arrangement/pipeline.mjs';
const args=process.argv.slice(2),value=flag=>args.includes(flag)?args[args.indexOf(flag)+1]:undefined;
if(!value('--audio')){console.log('用法：npm run arrange -- --audio /绝对路径/歌曲.mp3 [--lyrics 歌词.lrc] [--title 歌名] [--artist 歌手]');process.exit(1);}
await analyzeSong({audio:resolve(value('--audio')),lyrics:value('--lyrics')?readFileSync(resolve(value('--lyrics')),'utf8'):'',title:value('--title'),artist:value('--artist'),onProgress:console.log});
console.log('编排已生成。运行 npm run arrange:dev 打开工作台。');
