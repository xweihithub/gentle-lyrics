import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const WORK = join(ROOT, '.hyperframes/arrangement');
export const hash = value => createHash('sha256').update(typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value)).digest('hex');
export const readJSON = file => JSON.parse(readFileSync(file, 'utf8'));
export function writeJSON(file, value) {
  mkdirSync(dirname(file), {recursive:true});
  writeFileSync(file + '.tmp', JSON.stringify(value,null,2)+'\n');
  renameSync(file + '.tmp', file);
}
export function settings() {
  const local = join(ROOT,'arranger.settings.local.json');
  return {...readJSON(join(ROOT,'arranger.settings.json')), ...(existsSync(local)?readJSON(local):{}),
    ...(process.env.LYRICS_MODEL_URL?{baseURL:process.env.LYRICS_MODEL_URL}:{}),
    ...(process.env.LYRICS_MODEL?{model:process.env.LYRICS_MODEL}:{}),
  };
}
export function run(command,args,{onProgress,timeout=600000,...options}={}) {
  return new Promise((resolve,reject)=>{
    const child=spawn(command,args,{cwd:ROOT,...options}); let stdout='',stderr='';
    const timer=setTimeout(()=>{child.kill('SIGTERM');reject(new Error(`${command} 超时，请重试或检查本机服务`));},timeout);
    child.stdout.on('data',v=>{stdout+=v;onProgress?.(String(v));});
    child.stderr.on('data',v=>{stderr=(stderr+v).slice(-16000);});
    child.on('error',error=>{clearTimeout(timer);reject(error);});
    child.on('close',code=>{clearTimeout(timer);code===0?resolve(stdout):reject(new Error(`${command} 执行失败：${stderr.slice(-1200)}`));});
  });
}
