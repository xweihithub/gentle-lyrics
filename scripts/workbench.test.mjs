import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { normalizeConfig } from './lyrics-config.mjs';
import { editLine, restoreLine } from './arrangement/editing.mjs';
import { publicCatalog } from './motion-registry.mjs';
import { publicEffects } from './effect-registry.mjs';
import { assignSections } from './arrangement/sections.mjs';
import { directionKit } from './stages/direction.mjs';
import { createMatcher, songProfile } from './stages/matching.mjs';

const source=readFileSync(new URL('../workbench/app.js',import.meta.url),'utf8');
class Element {
  value='';checked=false;disabled=false;hidden=false;textContent='';children=[];scrollTop=0;listeners={};attrs={};
  constructor(id){this.id=id;this.type=['locked','auto-accent'].includes(id)?'checkbox':['mode-loop','mode-follow','pick-highlight','pick-effect','filter-featured','filter-all'].includes(id)?'radio':'text';this.checked=['mode-loop','pick-highlight','auto-accent'].includes(id);const classes=new Set();this.classList={add:k=>classes.add(k),remove:k=>classes.delete(k),toggle(k,on){if(on)classes.add(k);else classes.delete(k);},contains:k=>classes.has(k)};this.style={setProperty(){}};this.dataset={};}
  set innerHTML(html){this.html=html;this.buttons=[...html.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].map(m=>{const b=new Element('button');b.type='button';b.dataset=Object.fromEntries([...m[1].matchAll(/data-([\w-]+)="([^"]*)"/g)].map(x=>[x[1],x[2]]));b.textContent=m[2].replace(/<[^>]*>/g,'');for(const k of (m[1].match(/class="([^"]*)"/)?.[1]??'').split(' ').filter(Boolean))b.classList.add(k);b.closest=()=>b;return b;});if(this.id==='lines')this.children=[...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(m=>{const row=new Element('row');row.innerHTML=m[1];return row;});else this.children=this.buttons;}
  get innerHTML(){return this.html??'';}
  querySelectorAll(){return this.buttons??[];}
  querySelector(selector){return this.buttons?.find(b=>selector.includes(b.dataset.id))??new Element('button');}
  addEventListener(name,fn,options){(this.listeners[name]??=[]).push({fn,options});}
  emit(name,event={}){for(const entry of [...(this.listeners[name]??[])]){entry.fn({target:this,...event});if(entry.options?.once)this.listeners[name].splice(this.listeners[name].indexOf(entry),1);}}
  setAttribute(name,value){this.attrs[name]=value;if(this.id.startsWith('player')&&name==='src'&&!this.holdReady)queueMicrotask(()=>{this.ready=true;this.emit('ready');this.emit('assetsready');});}
  getAttribute(name){return this.attrs[name];}
  scrollIntoView(){}play(){this.playing=true;}pause(){this.playing=false;}
  matches(selector){const m=/input((?::not\(\[type=[\w-]+\]\))*)/.exec(selector);return !!m&&!['','button'].includes(this.type)&&!m[1].includes(`[type=${this.type}]`);}
}
async function workbench(tweak,search,services={}){
  const nodes=new Map(),$=id=>{if(!nodes.has(id))nodes.set(id,new Element(id));return nodes.get(id);};
  for(const id of ['player-a','player-b']){const p=$(id);p.ready=true;p.currentTime=0;p.paused=true;p.play=()=>{p.paused=false;};p.pause=p.stopMedia=()=>{p.paused=true;};}
  for(const id of ['library','peek'])$(id).hidden=true;
  const document=new Element('document');document.type='';
  Object.assign(document,{activeElement:null,getElementById:$,querySelector:()=>new Element('aside'),querySelectorAll:()=>$('lines').buttons??[]});
  const config=normalizeConfig({duration:20,lines:[
    {id:'a',text:'我和我最后的倔强',highlight:'倔强',motion:'平静浮现',start:0,end:4.9},
    {id:'b',text:'握紧双手绝对不放',highlight:'不放',motion:'平静浮现',start:5,end:10},
    {id:'c',text:'下一站是不是天堂',highlight:'天堂',motion:'平静浮现',start:10,end:20}
  ]});tweak?.(config);config.analysis={};assignSections(config);
  let state={config:normalizeConfig(config),catalog:publicCatalog(),effects:publicEffects(),job:{status:'idle'},undo:{},revision:'r0',previewURL:'http://127.0.0.1:3031/preview?test=1'};
  const undo=new Map();let rev=0,hold;const calls=[];
  const clips=[...publicCatalog().map(m=>({kind:'motion',name:m.name,description:m.description,words:m.tags,clip:`/library/motion-${m.id}.mp4?v=1`,fresh:true})),...publicEffects().map(e=>({kind:'effect',name:e.name,description:e.description,words:e.triggers,clip:e.name==='羽毛'?null:`/library/effect-${e.id}.mp4?v=1`,fresh:e.name!=='羽毛'}))];
  const fetch=async(path,options)=>{
    if(path==='/api/library')return {ok:true,json:async()=>({items:structuredClone(clips),making:true,error:''})};
    if(options){const data=JSON.parse(options.body);calls.push({path,...data});if(hold)await hold;
      if(data.revision!==state.revision)return {ok:false,json:async()=>({error:'stale'})};
      if(path==='/api/save'){const stack=undo.get(data.id)??[];stack.push(structuredClone(state.config.lines.find(l=>l.id===data.id)));undo.set(data.id,stack);state.config=editLine(state.config,data.id,data.line);}
      else if(path==='/api/undo'){const stack=undo.get(data.id);state.config=restoreLine(state.config,data.id,stack.pop());}
      state.revision=`r${++rev}`;state.undo=Object.fromEntries([...undo].map(([id,s])=>[id,s.length]));
    }
    const copy=structuredClone(state);return {ok:true,json:async()=>copy};
  };
  document.body=new Element('body');
  const context={document,fetch,structuredClone,URLSearchParams,location:{search},queueMicrotask,customElements:{whenDefined:async()=>{}},setInterval(){},matchMedia:()=>({matches:false}),console,...services};
  await runInNewContext(`(async()=>{${source}\n})()`,context);
  const drain=async()=>{for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));};
  const change=async(id,value)=>{const el=$(id);if(el.type==='text')el.value=value;else el.checked=value;el.onchange?.({target:el});$('editor').onchange?.({target:el});await drain();};
  const click=(container,key,value)=>{const el=$(container),b=(el.buttons??[]).find(b=>b.dataset[key]===value);if(!b)throw new Error(`no ${key}=${value} in ${container}`);el.onclick?.({target:b});};
  const press=async(container,key,value)=>{click(container,key,value);await drain();};
  const pick=async(from,to=from)=>{const chars=$('picker').buttons;$('picker').onpointerdown?.({target:chars[from],pointerId:1,preventDefault(){}});if(to!==from)$('picker').onpointerover?.({target:chars[to]});document.emit('pointerup');await drain();};
  const key=async(k,mods={})=>{document.emit('keydown',{key:k,preventDefault(){},...mods});await drain();};
  const live=()=>['player-a','player-b'].map($).find(p=>p.classList.contains('live')),standby=()=>['player-a','player-b'].map($).find(p=>!p.classList.contains('live'));
  return {$,document,calls,drain,change,press,pick,key,live,standby,state:()=>state,hold:promise=>{hold=promise;},choose:id=>{$('lines').onclick?.({target:{closest:()=>({dataset:{id}})}});}};
}

test('selecting a line confines playback to its neighbours without navigating away',async()=>{
  const w=await workbench();w.choose('b');const p=w.live();
  assert.equal(p.rangeStart,4.9);assert.equal(p.rangeEnd,10);assert.equal(p.loop,true);
  assert.equal(w.$('step-label').textContent,'02 / 3');assert.equal(p.currentTime,4.9);
});
test('picking a motion applies only that line, locks it and keeps the other list rows',async()=>{
  const w=await workbench();w.choose('b');const before=structuredClone(w.state().config.lines),row=w.$('lines').children[0];w.$('lines').scrollTop=145;
  await w.press('motions','motion','升起');
  const line=w.state().config.lines[1];assert.equal(line.motion,'升起');assert.equal(line.locked,true);assert.equal(w.$('locked').checked,true);
  assert.deepEqual(w.state().config.lines[0],before[0]);assert.deepEqual(w.state().config.lines[2],before[2]);
  assert.equal(w.$('lines').children[0],row);assert.equal(w.$('lines').scrollTop,145);assert.equal(w.live().currentTime,4.9);
  assert.equal(w.$('motions').buttons.find(b=>b.dataset.motion==='升起').classList.contains('on'),true);
});
test('tapping a character makes it the highlight; dragging across characters picks a word',async()=>{
  const w=await workbench();w.choose('b');
  await w.pick(7);assert.equal(w.state().config.lines[1].highlight,'放');
  await w.pick(2,3);assert.equal(w.state().config.lines[1].highlight,'双手');
  assert.equal(w.$('legend-highlight').textContent,'重点词「双手」');
  assert.deepEqual(w.$('picker').buttons.map(b=>b.classList.contains('hl')),[false,false,true,true,false,false,false,false]);
});
test('a quiet line describes its shared entrance and singing without implying a word accent',async()=>{
  const w=await workbench();w.state().config.lines[1].plan={tier:'calm'};
  await w.press('motions','motion','升起');w.choose('b');
  assert.equal(w.$('legend-highlight').textContent,'重点词「不放」 · 整句轻入，跟唱上色。选词或动作可加重音');
  await w.press('motions','motion','升起');
  assert.equal(w.state().config.lines[1].plan.tier,'lift');
  assert.equal(w.$('legend-highlight').textContent,'重点词「不放」');
});
test('effects that match the lyric come first and land on their trigger word',async()=>{
  const w=await workbench();w.choose('c');
  assert.deepEqual(w.$('effects').buttons.slice(0,2).map(b=>b.dataset.effect),['','天光']);
  assert.equal(w.$('effects').buttons[1].textContent.includes('贴词'),true);assert.equal(w.$('effects').buttons[2].textContent.includes('贴词'),false);
  await w.press('effects','effect','天光');
  assert.deepEqual(w.state().config.lines[2].effect,{...w.state().config.lines[2].effect,name:'天光',text:'天堂'});
  assert.equal(w.$('legend-effect').textContent,'词效位置「天堂」');
  await w.change('pick-effect',true);await w.pick(0,1);
  assert.equal(w.state().config.lines[2].effect.text,'下一');assert.equal(w.state().config.lines[2].highlight,'天堂');
  await w.press('effects','effect','');assert.equal(w.state().config.lines[2].effect,undefined);assert.equal(w.$('pick-mode').hidden,true);
});
test('intensity levels map to fixed values and disable for motions without intensity',async()=>{
  const w=await workbench();w.choose('b');
  await w.press('intensity-levels','level','0.3');assert.equal(w.state().config.lines[1].motionParams.intensity,0.3);
  await w.press('intensity-levels','level','0.6');assert.equal(w.state().config.lines[1].motionParams.intensity,0.6);
  assert.deepEqual(w.$('intensity-levels').buttons.map(b=>b.classList.contains('on')),[false,true,false]);
  await w.press('motions','motion','砸落');assert.equal(w.$('intensity-levels').buttons.every(b=>b.disabled),true);
});
test('arrow keys change the line and command-z undoes it',async()=>{
  const w=await workbench();await w.key('ArrowDown');assert.equal(w.$('step-label').textContent,'02 / 3');
  await w.press('motions','motion','升起');assert.equal(w.state().config.lines[1].motion,'升起');
  await w.key('z',{metaKey:true});assert.equal(w.state().config.lines[1].motion,'平静浮现');assert.equal(w.$('step-label').textContent,'02 / 3');
});
test('arrow keys still change the line after the play mode control takes focus',async()=>{
  const w=await workbench();await w.key('ArrowDown',{target:w.$('mode-loop')});
  assert.equal(w.$('step-label').textContent,'02 / 3');assert.equal(w.$('mode-loop').checked,true);
});
test('switching to follow mode stays on the selected line during its lead-in',async()=>{
  const w=await workbench();w.choose('b');await w.change('mode-follow',true);
  w.live().emit('timeupdate',{detail:{currentTime:w.live().currentTime}});await w.drain();
  assert.equal(w.live().currentTime,4.9);assert.equal(w.$('step-label').textContent,'02 / 3');
});
test('follow mode plays the whole song, tracks the sung line and returns to looping on an edit',async()=>{
  const w=await workbench();w.choose('b');await w.change('mode-follow',true);
  assert.equal(w.live().loop,false);assert.equal(w.live().rangeStart,null);
  w.live().emit('timeupdate',{detail:{currentTime:12}});await w.drain();
  assert.equal(w.$('step-label').textContent,'03 / 3');assert.equal(w.live().currentTime,4.9);
  await w.press('motions','motion','升起');
  assert.equal(w.$('mode-loop').checked,true);assert.equal(w.$('mode-follow').checked,false);assert.equal(w.live().rangeStart,10);assert.equal(w.live().loop,true);
});
test('a saved edit keeps the old frame until the new revision is ready, then swaps and replays',async()=>{
  const w=await workbench();w.choose('b');const old=w.live(),next=w.standby();next.holdReady=true;
  await w.press('motions','motion','升起');
  assert.equal(w.live(),old);assert.equal(old.attrs.src.endsWith('revision=r0'),true);assert.equal(next.attrs.src.endsWith('revision=r1'),true);assert.equal(w.$('updating').hidden,false);
  next.emit('ready');await w.drain();
  assert.equal(w.live(),next);assert.equal(old.paused,true);assert.equal(next.currentTime,4.9);assert.equal(next.paused,false);assert.equal(w.$('updating').hidden,true);
});
test('reselecting a line during a save preserves the pending choices',async t=>{
  for(const revisit of [false,true])await t.test(revisit?'next then previous':'click the active lyric',async()=>{
    const w=await workbench();w.choose('b');let release;w.hold(new Promise(resolve=>{release=resolve;}));
    await w.press('motions','motion','升起');
    if(revisit){w.$('next').onclick();w.$('prev').onclick();}else w.choose('b');
    assert.equal(w.$('motion').value,'升起');
    release();await w.drain();assert.equal(w.$('motion').value,'升起');assert.equal(w.state().config.lines[1].motion,'升起');
  });
});
test('undo restores the selected line and the preview without switching selection',async()=>{
  const w=await workbench();w.choose('b');const before=structuredClone(w.state().config.lines[1]);await w.press('motions','motion','升起');
  assert.equal(w.$('undo').disabled,false);await w.$('undo').onclick?.();await w.drain();
  assert.deepEqual(w.state().config.lines[1],before);assert.equal(w.$('step-label').textContent,'02 / 3');assert.equal(w.$('undo').disabled,true);
});
test('previous and next stop at the first and last lyric',async()=>{
  const w=await workbench();assert.equal(w.$('prev').disabled,true);w.$('next').onclick?.();
  assert.equal(w.$('step-label').textContent,'02 / 3');w.$('next').onclick?.();assert.equal(w.$('next').disabled,true);
  w.$('prev').onclick?.();assert.equal(w.$('step-label').textContent,'02 / 3');
});
test('the list opens on the lines that carry a motion, effect or hand edit; arrows step among them and the toggle shows every line',async()=>{
  const w=await workbench(c=>{c.lines[0].plan={tier:'calm'};c.lines[0].locked=true;c.lines[1].plan={tier:'calm'};c.lines[2].plan={tier:'peak'};});
  const ids=()=>w.$('lines').children.map(li=>li.children[0].dataset.id);
  assert.deepEqual(ids(),['a','c']);assert.equal(w.$('count-featured').textContent,'有特效 2');assert.equal(w.$('count-all').textContent,'全部 3');
  await w.key('ArrowDown');assert.equal(w.$('step-label').textContent,'03 / 3');assert.equal(w.$('next').disabled,true);
  await w.change('filter-all',true);assert.deepEqual(ids(),['a','b','c']);
  await w.key('ArrowUp');assert.equal(w.$('step-label').textContent,'02 / 3');
});
test('only real warnings ask for a look; early and late nudge the whole line and lock it, and locking answers a warning',async()=>{
  const w=await workbench(c=>{c.lines[1].review=['3 个字词的时间需核对，可靠重点词仍可自动卡点'];c.lines[2].review=['显示时间偏短，请核对阅读速度'];});
  const asking=()=>w.$('lines').children.map(li=>li.html.includes('待确认'));
  assert.equal(w.$('review-count').textContent,'1 句待确认');assert.deepEqual(asking(),[false,false,true]);
  w.choose('b');assert.equal(w.$('review').textContent,'');
  w.$('review-count').onclick();assert.equal(w.$('step-label').textContent,'03 / 3');
  w.choose('a');w.$('later').onclick();await w.drain();
  const a=w.state().config.lines[0];assert.deepEqual([a.start,a.end,a.locked],[.1,5,true]);
  assert.deepEqual(w.calls.at(-1).line,{shift:.1,locked:true});assert.equal(w.$('apply-status').textContent,'整句推后了 0.10 秒，正在重播本句');assert.equal(w.$('start').value,.1);
  w.$('later').onclick();await w.drain();assert.equal(w.$('apply-status').textContent,'后一句紧挨着，这句不能再晚了');
  w.choose('c');assert.equal(w.$('review').textContent.startsWith('这句只显示 10.0 秒，可能来不及看'),true);
  await w.change('locked',true);assert.equal(w.$('review').textContent,'');assert.equal(w.$('review-count').textContent,'');assert.deepEqual(asking(),[false,false,false]);
});
test('the preview is relayed through the workbench origin so HyperFrames does not sandbox it',async t=>{
  const { createServer, get }=await import('node:http');const { relayPreview }=await import('./arrangement/preview-proxy.mjs');
  const seen=[];
  const upstream=createServer((req,res)=>{seen.push({url:req.url,headers:req.headers});
    const headers=['cross-site','same-site'].includes(req.headers['sec-fetch-site'])?{'content-security-policy':'sandbox allow-scripts'}:{};
    if(req.headers.range){res.writeHead(206,{...headers,'content-range':'bytes 1-2/3'});res.end('bc');}else{res.writeHead(200,headers);res.end('abc');}});
  const listen=server=>new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve(server.address().port)));
  const relay=relayPreview(await listen(upstream));
  const front=createServer((req,res)=>{if(!relay(req,res)){res.writeHead(404);res.end('workbench');}});const port=await listen(front);
  t.after(()=>{upstream.close();front.close();});
  const ask=(path,headers={})=>new Promise((resolve,reject)=>get({host:'127.0.0.1',port,path,headers},res=>{let body='';res.on('data',c=>body+=c);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body}));}).on('error',reject));
  for(const site of ['same-site','cross-site'])assert.equal((await ask('/api/projects/arranged-song/preview',{'sec-fetch-site':site})).status,403);
  const font=await ask('/api/projects/arranged-song/preview/assets/a.ttf?x=1',{'sec-fetch-site':'same-origin',range:'bytes=1-'});
  assert.equal(font.status,206);assert.equal(font.body,'bc');assert.equal(font.headers['content-security-policy'],undefined);
  assert.equal(seen[0].url,'/api/projects/arranged-song/preview/assets/a.ttf?x=1');assert.equal(seen[0].headers.range,'bytes=1-');
  assert.equal((await ask('/api/runtime.js')).body,'abc');
  assert.equal((await ask('/api/state')).body,'workbench');assert.equal((await ask('/api/projects/arranged-song')).body,'workbench');assert.equal(seen.length,2);
});
test('an aborted preview request releases its upstream stream',async t=>{
  const { createServer, get }=await import('node:http');const { relayPreview }=await import('./arrangement/preview-proxy.mjs');
  let closed;const released=new Promise(resolve=>{closed=resolve;});
  const upstream=createServer((req,res)=>{res.writeHead(200);res.write('first chunk');res.on('close',closed);});
  const listen=server=>new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve(server.address().port)));
  const relay=relayPreview(await listen(upstream)),front=createServer((req,res)=>relay(req,res));const port=await listen(front);
  t.after(()=>{upstream.closeAllConnections();upstream.close();front.closeAllConnections();front.close();});
  await new Promise(resolve=>{const req=get({host:'127.0.0.1',port,path:'/api/projects/arranged-song/preview/assets/song.mp3'},res=>res.once('data',()=>{req.destroy();resolve();}));});
  assert.equal(await Promise.race([released.then(()=>'released'),new Promise(resolve=>setTimeout(resolve,1000,'leaked'))]),'released');
});
test('rapid edits serialize revisions and keep the latest choice',async()=>{
  const w=await workbench();w.choose('b');let release;w.hold(new Promise(resolve=>{release=resolve;}));
  await w.press('motions','motion','升起');await w.press('motions','motion','心跳');await w.press('motions','motion','平静浮现');
  release();await w.drain();
  assert.equal(w.state().config.lines[1].motion,'平静浮现');assert.deepEqual(w.calls.map(c=>c.revision),['r0','r1']);assert.equal(w.$('motion').value,'平静浮现');
});
test('hovering an option shows its sample without changing the line; the library has a card per motion and effect and can apply one',async()=>{
  const w=await workbench();await w.drain();w.choose('b');const before=w.calls.length,option=(box,key,name)=>w.$(box).buttons.find(b=>b.dataset[key]===name);
  w.$('motions').onpointerover({target:option('motions','motion','砸落')});
  assert.equal(w.$('peek').hidden,false);assert.equal(w.$('peek-video').src,'/library/motion-slam.mp4?v=1');assert.equal(w.$('peek-video').playing,true);
  assert.match(w.$('peek-label').textContent,/砸落/);assert.equal(w.calls.length,before);assert.equal(w.state().config.lines[1].motion,'平静浮现');
  w.$('motions').onpointerleave();assert.equal(w.$('peek').hidden,true);assert.equal(w.$('peek-video').playing,false);
  // The option already in use is what the preview shows, and a clip still being made has nothing to play.
  w.$('motions').onpointerover({target:option('motions','motion','平静浮现')});assert.equal(w.$('peek').hidden,true);
  w.$('effects').onpointerover({target:option('effects','effect','羽毛')});assert.equal(w.$('peek').hidden,true);
  w.$('effects').onpointerover({target:option('effects','effect','神光')});assert.equal(w.$('peek').hidden,false);
  await w.press('effects','effect','神光');assert.equal(w.$('peek').hidden,true);assert.equal(w.state().config.lines[1].effect.name,'神光');

  w.$('library-toggle').onclick();await w.drain();const body=w.$('library-body');
  assert.equal(w.$('library').hidden,false);assert.equal(body.buttons.length,publicCatalog().length+publicEffects().length);
  assert.ok(body.innerHTML.includes(`动作 · ${publicCatalog().length}`));assert.ok(body.innerHTML.includes(`词效 · ${publicEffects().length}`));
  assert.equal(body.innerHTML.match(/<video /g).length,body.buttons.length-1);assert.equal(body.innerHTML.match(/小样生成中/g).length,1);
  assert.equal(body.buttons[0].textContent,'用在第 02 句');assert.match(w.$('library-status').textContent,/正在生成小样/);
  await w.key('ArrowDown');assert.equal(w.$('step-label').textContent,'02 / 3');
  await w.press('library-body','name','升起');
  assert.equal(w.$('library').hidden,true);assert.equal(w.state().config.lines[1].motion,'升起');assert.equal(w.state().config.lines[1].locked,true);
  w.$('library-toggle').onclick();await w.key('Escape');assert.equal(w.$('library').hidden,true);
});

test('a watch link opens the whole song at a supplied time and does not loop a selected lyric',async()=>{
  const w=await workbench(undefined,'?watch=6.5');await w.drain();
  const p=w.live();
  assert.ok(w.document.body.classList.contains('watching'));
  assert.equal(p.currentTime,6.5);
  assert.ok(!p.loop && !p.rangeEnd);
  assert.equal(w.calls.length,0);
  const invalid=await workbench(undefined,'?watch=invalid');await invalid.drain();
  assert.equal(invalid.live().currentTime,0);
});

test('a failed media load retries once at the current time, then exposes a persistent error',async()=>{
  const w=await workbench(undefined,'?watch=13');await w.drain();
  const p=w.live(),audio=new Element('song');
  p.shadowRoot={querySelector:()=>({contentDocument:{getElementById:()=>audio}})};
  p.emit('ready');p.play();p.currentTime=14.2;
  audio.emit('error');await w.drain();
  assert.ok(p.getAttribute('src').endsWith('&audio_retry=1'));
  assert.equal(p.currentTime,14.2);
  assert.equal(p.paused,false);
  audio.emit('error');await w.drain();
  assert.equal(p.paused,true);
  assert.equal(w.$('status').hidden,false);
  assert.equal(w.calls.length,0);
});

test('switching performance changes the current frame in place and survives media recovery',async()=>{
  const w=await workbench(undefined,'?watch=6.5&style=alloy');
  await w.drain();
  const p=w.live(), audio=new Element('song'),changes=[];
  const canvas={changeDesign:(key,preview)=>changes.push([key,preview])};
  p.shadowRoot={querySelector:()=>({contentDocument:{getElementById:id=>id==='concert'?canvas:audio}})};
  p.emit('ready');
  assert.deepEqual(changes.at(-1),['alloy',true]);
  p.play();p.currentTime=8.65;
  const src=p.getAttribute('src');
  await w.press('designs','design','reef');
  assert.equal(p.currentTime,8.65);
  assert.equal(p.paused,false);
  assert.equal(p.getAttribute('src'),src);
  assert.deepEqual(changes.at(-1),['reef',true]);
  assert.equal(w.$('return-editor').href,'/?style=reef');
  audio.emit('error');await w.drain();
  assert.equal(p.currentTime,8.65);
  assert.deepEqual(changes.at(-1),['reef',true]);
  assert.equal(w.calls.length,0);
});

test('unknown performance names fall back to sea and watch inherits the chosen layout',async()=>{
  const w=await workbench(undefined,'?style=constructor');await w.drain();
  assert.equal(w.$('watch').href,'/?watch=0&style=sea');
  await w.press('designs','design','satin');
  assert.equal(w.$('watch').href,'/?watch=0&style=satin');
  assert.equal(w.$('backdrop').hidden,true);
  await w.press('designs','design','sea');
  assert.equal(w.$('backdrop').hidden,false);
  assert.equal(w.calls.length,0);
});

test('changing songs shares the recipe library but not a link override or pinned line',async()=>{
  const kit=directionKit();
  const library={style:[{...kit.style.kinetic,name:'跳动',tags:['club']}],
    motion:[{...kit.motion.gather,name:'脉冲',tags:['club']}]};
  const store=new Map([['gentle:presets:v1',JSON.stringify(library)]]);
  let refresh;
  const w=await workbench(undefined,'?pane=style&style=reef',{
    setInterval(fn,delay){if(delay===1800)refresh=fn;},
    localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}
  });
  const artistFor=(player,tag)=>{
    const profile=songProfile({analysis:{moods:[tag]}},{tempo:{bpm:142}});
    const artist={kit,matcher:createMatcher(kit,profile),cues:[],links:[]};
    const canvas={artist,changeDesign(key,preview,prefs,recipes){
      artist.design=prefs.style?.name??key;
      const rows=w.state().config.lines.map(l=>({...l,word:l.highlight,tier:'peak',energy:.73,at:l.start+1}));
      artist.cues=kit.resolve(rows,prefs,artist.matcher.pickMotion(recipes.motion)).cues;
    }};
    player.shadowRoot={querySelector:()=>({contentDocument:{getElementById:id=>id==='concert'?canvas:null}})};
    return artist;
  };
  await w.drain();
  const first=artistFor(w.live(),'治愈');
  w.live().emit('ready');
  assert.equal(first.design,'reef');
  await w.press('designs','design','satin');
  w.$('panel-tabs').onclick({target:{dataset:{pane:'motion'}}});
  await w.press('art-panel','choice','seal');
  assert.equal(first.cues[0].choice.name,'落印');
  const switchTo=async(src,revision,tag)=>{
    const artist=artistFor(w.standby(),tag);
    w.state().config.audio.src=src;w.state().revision=revision;
    await refresh();await w.drain();return artist;
  };
  const original=w.state().config.audio.src;
  const second=await switchTo('assets/second.mp3','new','电子');
  assert.equal(second.design,'跳动');
  assert.equal(second.cues[0].choice.name,'脉冲');
  assert.equal(second.cues[0].fromLibrary,true);
  assert.equal(w.$('watch').href,'/?watch=0&style=auto');
  const restored=await switchTo(original,'return','治愈');
  assert.equal(restored.design,'satin');
  assert.equal(restored.cues[0].choice.name,'落印');
  assert.equal(w.calls.length,0);
});

test('new song styles load directly and switching them keeps the current player and clock',async()=>{
  const kit=directionKit();
  const w=await workbench(undefined,'?watch=7&style=bloom');
  await w.drain();
  const p=w.live(),audio=new Element('song'),changes=[];
  const canvas={changeDesign:name=>changes.push(name)};
  p.shadowRoot={querySelector:()=>({contentDocument:{getElementById:id=>id==='concert'?canvas:audio}})};
  p.emit('ready');p.play();p.currentTime=7.75;
  assert.equal(changes.at(-1),'bloom');
  assert.deepEqual(new Set(w.$('designs').buttons.map(b=>b.dataset.design)),new Set(Object.keys({...kit.classic,...kit.style})));
  for(const key of ['vinyl','strings','bloom']){
    await w.press('designs','design',key);
    assert.equal(changes.at(-1),key);
    assert.equal(w.$('return-editor').href,'/?style='+key);
    assert.equal(p.currentTime,7.75);
    assert.equal(w.live(),p);assert.equal(p.paused,false);
  }
  assert.equal(w.calls.length,0);
});
