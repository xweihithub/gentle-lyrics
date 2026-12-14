// Optional research build. Only read the reviewed revision, never execute the editor,
// build scripts or a moving branch. The generated files carry the upstream license.
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {runInNewContext} from 'node:vm';

export const commit='46a33b7efda08eab72c14e458394f6350959a798';
export function engine(dir=process.env.JIZURA_DIR || '../JIZURA',{drawingOnly=false}={}){
  const git=(...args)=>execFileSync('git',['-C',resolve(dir),...args],{encoding:'utf8',maxBuffer:8*1024*1024});
  const read=file=>git('show',commit+':'+file);
  const version=read('VERSION').trim(), license=read('LICENSE');
  const names=git('ls-tree','-r','--name-only',commit,'src').trim().split('\n')
    .filter(n=>/^src\/(?:0[1-9]\w*|11p_(?:typo[123]|kinetic[123]|layouts[AB]|bgcamB|looks|enter|exit|treattrans|decor|styles)|11q_sets)\.js$/.test(n))
    .filter(n=>!drawingOnly||/^src\/(?:0[1-69]\w*|11p_(?:enter|exit|looks|treattrans))\.js$/.test(n));
  const parts=names.map(file=>{
    let code=read(file);
    if(file.endsWith('01_util.js'))code=code.replace('const J = (window.J = window.J || {});','const J = {};');
    if(file.endsWith('02_fonts.js')){
      // Keep the catalogue, metrics and glyph decomposition. No IndexedDB or network font loading.
      code=code.slice(0,code.indexOf('J.GOOGLE_FONTS_URL'))+
        code.slice(code.indexOf('J.fontCSS ='),code.indexOf('/* Google Fonts stylesheets'))+
        code.slice(code.indexOf('const _mc ='));
    }
    if(file.endsWith('08_planner.js')){
      // Preserve the length of a held vocal even on a line with very few characters.
      code=code.replace('const visEnd = Math.min(e, s + Math.max(3.6, n * 0.5 + 1.2));','const visEnd = e;');
    }
    return code.replaceAll('@VERSION@',version).replaceAll('Math.random','textureRandom');
  });
  const bundle='/*! JIZURA '+version+' '+commit+'\n'+license+'*/\n'+
    '(function(){\n'+parts[0]+'\nconst textureRandom=J.rng(91238);\n'+parts.slice(1).join('\n')+'\nreturn J;\n})()';
  if(/\b(?:fetch\(|setTimeout\(|Math\.random|Date\.now|window\.J\b|<\/script)/i.test(bundle))throw Error('JIZURA isolation check failed');
  // No pixels are rasterized in Node. Only the browser measures and paints type.
  const document={createElement:()=>({getContext:()=>({})})};
  const J=runInNewContext(bundle,{document},{timeout:5000,contextCodeGeneration:{strings:false,wasm:false}});
  return {J,bundle,version,license,names};
}
