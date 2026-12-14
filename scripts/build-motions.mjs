import { readFileSync, writeFileSync } from 'node:fs';
import { catalog, publicCatalog } from './motion-registry.mjs';
import { directionKit } from './stages/direction.mjs';
import { effects, publicEffects } from './effect-registry.mjs';
const root = new URL('../', import.meta.url);
const schema = JSON.parse(readFileSync(new URL('lyrics.schema.json', root), 'utf8'));
const kit=directionKit(), designs={...kit.classic,...kit.style};
schema.properties.background.properties.design.enum=Object.keys(designs);
schema.properties.background.properties.design.description=Object.values(designs).map(v=>v.name).join('、');
schema.$defs.line.properties.motion.enum = catalog.map(m => m.name);
schema.$defs.line.properties.locked = { type: 'boolean' };
schema.$defs.line.properties.accentMode = {enum:['auto','manual']};
schema.$defs.line.properties.accentSource = {enum:['manual','template','alignment','transcript','beat']};
schema.$defs.line.properties.accentTarget = {type:'object',description:'起音或衬词节拍的卡点依据'};
schema.$defs.line.properties.timingSource = {enum:['manual']};
schema.$defs.line.properties.alignment = {type:'object', description:'逐词对齐结果与一致性检查记录'};
schema.$defs.line.properties.beatWords = {type:'array', items:{$ref:'#/$defs/word'}, description:'连续衬词按音乐节拍分配的逐字时间；存在时优先于 words 用于逐字染色'};
schema.properties.karaoke = {type:'boolean', description:'逐字染色：字先以浅色出现，按逐字演唱时间染成实色'};
schema.$defs.line.properties.effect = {type:'object', additionalProperties:false, required:['name','text','charStart','charEnd'],
  description:'词效：贴在某个词上的代码生成贴纸或字形动作，在该词被唱到时触发', properties:{
  name:{enum:effects.map(e => e.name)}, text:{type:'string'}, charStart:{type:'integer', minimum:0}, charEnd:{type:'integer', minimum:1},
  negated:{type:'boolean', description:'词前有否定（别、不、不能），采用先动后稳住的变体'},
  hits:{type:'array', maxItems:16, items:{type:'number', minimum:0}, description:'句内鼓点（时间轴秒数），供词效卡点'},
}};
schema.$defs.plan.properties.tier = {enum:['calm','lift','peak'], description:'全曲分层：calm 只逐字染色，lift 稍加动作，peak 为重点句'};
schema.$defs.line.properties.motionParams = { type: 'object', additionalProperties: false, properties: {
  intensity: {type: 'number', minimum: 0, maximum: 1}, accentAt: {type: 'number', minimum: 0},
  closeSpread: {type: 'number', minimum: 0, maximum: 1}, closeSqueeze: {type: 'number', minimum: 0, maximum: 1},
}};
writeFileSync(new URL('lyrics.schema.json', root), JSON.stringify(schema, null, 2) + '\n');
writeFileSync(new URL('motions.catalog.json', root), JSON.stringify(publicCatalog(), null, 2) + '\n');
writeFileSync(new URL('effects.catalog.json', root), JSON.stringify(publicEffects(), null, 2) + '\n');
console.log(`已从 ${catalog.length} 个独立模板、${effects.length} 个词效生成目录和配置规范。`);
