import { join } from 'node:path';
import { WORK, readJSON, writeJSON, hash } from './arrangement/common.mjs';
import { alignLyrics } from './arrangement/alignment.mjs';
import { retimeConfig } from './arrangement/timing.mjs';
import { buildProject } from './arrangement/build.mjs';

const file=join(WORK,'current.json'),state=readJSON(file);
const config=retimeConfig(await alignLyrics(state.config,{onProgress:console.log}),{map:state.map});
if(readJSON(file).revision!==state.revision)throw new Error('处理期间编排已改变，请重新运行');
await buildProject(config,{preview:true});
writeJSON(file,{...state,config,revision:hash(config)});
console.log(`已更新 ${config.lines.filter(l=>l.accentSource==='alignment').length} 句自动卡点：http://localhost:3030`);
