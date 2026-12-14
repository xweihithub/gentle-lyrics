// A direct review link plays the same compiled project without the editor's single-line loop.
const reviewTime = typeof location==='undefined' ? null : new URLSearchParams(location.search).get('watch');
const watching = reviewTime !== null;
if(watching) document.body.classList.add('watching');
const $=id=>document.getElementById(id),players=[$('player-a'),$('player-b')];
let live=players[0],standby=players[1],loaded=false,swapping=false;
live.classList.add('live');
let state,selectedId,draft,upload,revision,lastJob,baseline,chipsFor,filter,lib={items:[]},libShown,peeking='',drag=null,interacted=false,epoch=0,saving=0,seq=0,chain=Promise.resolve();
const latest=new Map();
const fmt=t=>`${Math.floor(t/60).toString().padStart(2,'0')}:${Math.floor(t%60).toString().padStart(2,'0')}`;
const pad=n=>String(n).padStart(2,'0');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function request(path,data){const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-Lyrics-Request':'1'},body:JSON.stringify(data)});const v=await r.json();if(!r.ok)throw new Error(v.error||'操作失败');return v;}
function message(text,error=false){$('status').hidden=!text;$('status').textContent=text;$('status').classList.toggle('error',error);}
function note(text,error=false){$('apply-status').textContent=text;$('apply-status').classList.toggle('error',error);}
const TIER={calm:'平静',lift:'抬升',peak:'重点'},LEVELS=[['0.3','轻'],['0.6','中'],['0.9','强']],IDLE='选一项就生效，预览自动重播本句。';
const level=v=>v<.45?0:v<.75?1:2;
const lines=()=>state.config.lines,indexOf=id=>lines().findIndex(l=>l.id===id),lineOf=id=>lines().find(l=>l.id===id);
const following=()=>$('mode-follow').checked;
// Plain lines are only dyed, so the list opens on the ones that carry a motion, a word effect or a hand edit.
const featured=l=>!!(l.locked||l.effect||(l.plan?.tier&&l.plan.tier!=='calm'));
const shown=()=>filter==='all'?lines():lines().filter(featured);
const beside=step=>{const at=indexOf(selectedId),pool=shown();return step>0?pool.find(l=>indexOf(l.id)>at):pool.findLast(l=>indexOf(l.id)<at);};
// A locked line has been checked by ear, so it stops asking.
const warnings=l=>l.locked?[]:(l.review??[]).flatMap(s=>s.startsWith('重点词缺少')?[`「${l.highlight}」没对上歌声，动作先按默认节奏走`]:s.startsWith('显示时间偏短')?[`这句只显示 ${(l.end-l.start).toFixed(1)} 秒，可能来不及看`]:[]);
const press=(b,on)=>{b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));};
const triggerIn=(fx,text)=>[...fx.triggers].sort((a,b)=>b.length-a.length).find(t=>text.includes(t)&&!(fx.excludes??[]).some(x=>text.includes(x)&&x.includes(t)));
function suggestWord(name){const fx=state.effects.find(e=>e.name===name);return fx?triggerIn(fx,$('text').value)??$('highlight').value:'';}
function span(chars,word){const w=[...word];if(w.length)for(let i=0;i+w.length<=chars.length;i++)if(w.every((c,k)=>chars[i+k]===c))return [i,i+w.length];return [-1,-1];}
function subtitle(){const plan=draft?.plan;$('edit-sub').textContent=following()?'正在跟着播放，点任一选项就停在这句改':[plan?.emotion,plan?.tier&&TIER[plan.tier]+'句'].filter(Boolean).join(' · ');}
function selection(){for(const b of $('picker').querySelectorAll('.ch')){const j=Number(b.dataset.j);b.classList.toggle('sel',!!drag&&j>=Math.min(drag.a,drag.b)&&j<=Math.max(drag.a,drag.b));}}
// The whole panel is drawn from the form values, so a pending choice shows the same way as a saved one.
function phoenixVariant(effect, locked){
 return !locked && effect?.name==='火苗' && effect.text==='凤凰';
}
function controls(){
 const meta=state.catalog.find(m=>m.name===$('motion').value),fx=state.effects.find(e=>e.name===$('effect').value),text=$('text').value,chars=[...text],word=$('effect-word').value;
 $('motion-description').textContent=meta.description;
 for(const b of $('motions').querySelectorAll('button'))press(b,b.dataset.motion===meta.name);
 const variant=phoenixVariant({name:fx?.name,text:word},draft.locked);
 const rec=state.effects.filter(e=>triggerIn(e,text));
 const chipsKey=JSON.stringify([text,variant]);
 if(chipsFor!==chipsKey){chipsFor=chipsKey;$('effects').innerHTML='<button type="button" data-effect="">无</button>'+[...rec,...state.effects.filter(e=>!rec.includes(e))].map(e=>`<button type="button" data-effect="${esc(e.name)}">${variant&&e.name==='火苗'?'火苗 · 凤凰':esc(e.name)}${rec.includes(e)?'<small>贴词</small>':''}</button>`).join('');}
 for(const b of $('effects').querySelectorAll('button'))press(b,b.dataset.effect===(fx?.name??''));
 $('effect-word').disabled=!fx;
 $('effect-description').textContent=variant?'凤凰随歌声振翅，尾羽化成火星':fx?`${fx.description}　作用在「${word}」`:rec.length?`这句里有对得上的词，可以试试${rec.map(e=>e.name).join('、')}`:'不加词效，只做逐字染色与动作';
 $('pick-mode').hidden=!fx;if(!fx){$('pick-highlight').checked=true;$('pick-effect').checked=false;}
 const [hs,he]=span(chars,$('highlight').value),saved=draft.effect,[fs,fe]=!fx?[-1,-1]:saved&&saved.text===word&&draft.text===text?[saved.charStart,saved.charEnd]:span(chars,word);
 $('picker').innerHTML=chars.map((c,j)=>`<button type="button" class="ch${j>=hs&&j<he?' hl':''}${j>=fs&&j<fe?' fx':''}" data-j="${j}">${esc(c)}</button>`).join('');selection();
 $('legend-highlight').textContent=`重点词「${$('highlight').value}」`+(draft.plan?.tier==='calm'?' · 整句轻入，跟唱上色。选词或动作可加重音':'');$('legend-effect').hidden=$('legend-effect-mark').hidden=!fx;$('legend-effect').textContent=fx?`词效位置「${word}」`:'';
 const adjustable=!!meta.controls.intensity,lv=level(Number($('intensity').value));
 $('intensity-levels').querySelectorAll('button').forEach((b,k)=>{b.disabled=!adjustable;press(b,adjustable&&k===lv);});
 $('intensity-note').hidden=adjustable;$('intensity-note').textContent=adjustable?'':`「${meta.name}」的力度固定，换别的动作才能调`;
 $('intensity-label').hidden=!adjustable;$('intensity-value').textContent=Math.round(Number($('intensity').value)*100)+'%';
 $('accent-label').hidden=!meta.controls.accentAt;$('auto-accent-label').hidden=!meta.controls.accentAt;$('accent').disabled=$('auto-accent').checked;
}
function playLine(){
 if(!selectedId||!live.ready)return;
 const all=lines(),i=indexOf(selectedId),line=all[i],loop=!following();
 const from=Math.max(0,line.start-.5,all[i-1]?.end??0),to=Math.min(state.config.duration,line.end+.3,all[i+1]?.start??state.config.duration);
 live.rangeStart=loop?from:null;live.rangeEnd=loop?to:null;live.loop=loop;live.currentTime=from;
 if(interacted)Promise.resolve(live.play()).catch(()=>note('请点一下预览里的播放键，开始播放本句',true));
}
// A new revision loads behind the visible player, so an edit never blanks the preview.
function syncPlayer(){
 if(revision===state.revision)return;revision=state.revision;
 const url=state.previewURL+'&revision='+state.revision;
 if(!loaded){loaded=true;live.setAttribute('src',url);return;}
 swapping=true;$('updating').hidden=false;standby.setAttribute('src',url);
}
function swap(){
 const old=live;live=standby;standby=old;swapping=false;
 old.pause();old.stopMedia?.();old.classList.remove('live');live.classList.add('live');
 $('updating').hidden=true;playLine();
}
function previewDocument(player){
 return player.shadowRoot?.querySelector('iframe')?.contentDocument;
}
const designs={bloom:'花开',vinyl:'黑胶',strings:'弦光',alloy:'银翼',satin:'绯缎',reef:'水母',sea:'夜航',kinetic:'电光',ink:'朱印',pop:'汽水'};
const studioTools=createStudioTools();
let design,designSong;
const designKey=()=> 'gentle-design:'+state.config.audio.src;
function restoreDesign(){
 if(designSong===designKey())return;
 const changed=!!designSong;
 designSong=designKey();
 const query=new URLSearchParams(location.search);
 const link=changed?null:query.get('style');
 if(changed&&typeof history!=='undefined'){
  query.delete('style');query.delete('line');
  history.replaceState(null,'',location.pathname+'?'+query);
 }
 let saved;
 try{saved=localStorage.getItem(designSong);}catch{}
 design=[link,saved,state.config.background?.design,'sea'].find(key=>Object.hasOwn(designs,key));
 studioTools.restore(link,saved);
 $('designs').innerHTML=Object.entries(designs).map(([key,label])=>
   '<button type="button" data-design="'+key+'">'+label+'</button>').join('');
 designControls();
}
function designControls(){
 const custom=studioTools.settings.style;
 for(const button of $('designs').querySelectorAll('button'))press(button,!custom&&button.dataset.design===design);
 const key=studioTools.automatic?'auto':custom?'mine':design;
 $('watch').href='/?watch=0&style='+key;
 $('return-editor').href='/?style='+key;
 const sea=custom?custom.pattern==='sea':design==='sea';
 $('look').hidden=$('backdrop').hidden=!sea;
 $('backdrop-back').hidden=!sea||!state.backdrops;
}
function applyDesign(p){
 const layer=previewDocument(p)?.getElementById('concert');
 if(layer?.artist){
  studioTools.attach(layer,p);
 }else layer?.changeDesign?.(design,true);
}
$('save-config').onclick=async e=>{
 e.preventDefault();
 await chain;
 const config=structuredClone(state.config);
 config.background??={seed:config.song.title+'/'+config.song.artist};
 config.background.design=design;
 config.background.performance=studioTools.exportSnapshot();
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([JSON.stringify(config,null,2)+'\n'],{type:'application/json'}));
 link.download='lyrics.config.json';
 link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};
$('designs').onclick=e=>{
 const name=e.target.dataset?.design;
 if(!Object.hasOwn(designs,name))return;
 studioTools.pickStyle(name);
};
function showRenderedLook(){
 const scene=previewDocument(live)?.getElementById('landscape-camera');
 if(scene?.dataset.look)$('look').textContent='背景 · '+scene.dataset.look;
}
// An interrupted range request can leave the visual timeline running in silence.
// Reopen the same player once, at its current position, without rebuilding the song.
const retries=new WeakMap();
function monitorSong(player){
 const audio=previewDocument(player)?.getElementById('song');
 if(!audio)return;
 const url=player.getAttribute('src');
 const recover=()=>{
  if(player!==live||player.getAttribute('src')!==url)return;
  const at=player.currentTime, playing=!player.paused;
  player.pause();
  if(retries.get(player)?.url===url){
   message('歌曲音频加载失败，请刷新预览。',true);
   return;
  }
  const retry=url+'&audio_retry=1';
  retries.set(player,{url:retry,at,playing});
  player.setAttribute('src',retry);
 };
 if(audio.error)queueMicrotask(recover);
 else audio.addEventListener('error',recover,{once:true});
}
function scenery(){$('look').textContent=state.look?`背景 · ${state.look}`:'';designControls();}
function setMode(follow){$('mode-follow').checked=follow;$('mode-loop').checked=!follow;$('replay').textContent=follow?'停在这句':'重播本句';subtitle();}
const FIELDS=['text','start','end','highlight','motion','effect','effect-word','intensity','accent','locked','auto-accent'];
const read=()=>FIELDS.map(k=>$(k).type==='checkbox'?$(k).checked:$(k).value);
const write=v=>FIELDS.forEach((k,i)=>{if($(k).type==='checkbox')$(k).checked=v[i];else $(k).value=v[i];});
function fill(line){
 draft=structuredClone(line);const i=indexOf(line.id),n=state.undo?.[line.id]??0;
 $('edit-number').textContent=`第 ${pad(i+1)} 句`;subtitle();
 for(const key of ['text','start','end','highlight','motion'])$(key).value=line[key];
 $('locked').checked=!!line.locked;$('effect').value=line.effect?.name??'';$('effect-word').value=line.effect?.text??'';$('intensity').value=line.motionParams?.intensity??1;$('accent').value=line.motionParams?.accentAt??'';
 $('auto-accent').checked=line.accentMode!=='manual'&&line.accentSource!=='manual';
 const at=line.motionParams?.accentAt?.toFixed(3);
 $('timing-status').textContent=line.accentSource==='beat'?`连续衬词按音乐节拍卡点 · ${at} 秒（非逐字起音）`:line.accentSource==='alignment'?`已按「${line.highlight}」起音卡点 · ${at} 秒`:line.accentSource==='manual'?'使用手动卡点':line.alignment?'已完成逐字对齐；当前动效保留模板节奏':'尚未做逐字对齐';
 const warn=warnings(line);
 $('reason').textContent=(line.plan?.tier?`全曲分层：${TIER[line.plan.tier]}句 · `:'')+(line.plan?.reason??'');$('review').textContent=warn.length?`${warn.join('；')}。听着不对就点「早一点 / 晚一点」，没问题就勾「锁定本句」。`:'';
 $('step-label').textContent=`${pad(i+1)} / ${lines().length}`;
 $('prev').disabled=!beside(-1);$('next').disabled=!beside(1);
 $('undo').disabled=!n;$('undo').textContent=n?`撤销 · ${n}`:'撤销';
}
function collect(){
 const meta=state.catalog.find(m=>m.name===$('motion').value),motionParams=Object.fromEntries(Object.entries(draft.motionParams??{}).filter(([key])=>meta.controls[key]));
 delete motionParams.accentAt;
 if(meta.controls.intensity)motionParams.intensity=Number($('intensity').value);
 if(meta.controls.accentAt&&!$('auto-accent').checked&&$('accent').value!=='')motionParams.accentAt=Number($('accent').value);
 return {text:$('text').value,highlight:$('highlight').value,motion:$('motion').value,start:Number($('start').value),end:Number($('end').value),locked:$('locked').checked,accentMode:$('auto-accent').checked?'auto':'manual',motionParams,effect:$('effect').value?{name:$('effect').value,text:$('effect-word').value}:null};
}
// Keep uncommitted input when an earlier edit's response arrives while the person is still typing.
function load(line,keep){
 const old=read();fill(line);baseline=JSON.stringify(collect());if(keep)write(old);controls();
 studioTools.update();
}
function item(l,i){
 return `<button class="line-button${l.id===selectedId?' active':''}" data-id="${esc(l.id)}"><span class="number">${pad(i+1)}</span><span class="lyric">${esc(l.text)}</span><span class="line-meta"><b>${esc(l.motion)}${l.effect?` · ${esc(phoenixVariant(l.effect,l.locked)?'凤凰':l.effect.name)}「${esc(l.effect.text)}」`:''}</b>${l.locked?'<i>已锁定</i>':''}<span>${fmt(l.start)}${l.plan?.tier?' · '+TIER[l.plan.tier]:''}</span>${warnings(l).length?'<em>待确认</em>':''}</span></button>`;
}
function counts(){const all=lines(),n=all.filter(l=>warnings(l).length).length;$('count-featured').textContent=`有特效 ${all.filter(featured).length}`;$('count-all').textContent=`全部 ${all.length}`;$('review-count').textContent=n?`${n} 句待确认`:'';$('review-count').hidden=!n;}
function list(){
 $('filter-featured').checked=filter!=='all';$('filter-all').checked=filter==='all';
 const top=$('lines').scrollTop;$('lines').innerHTML=shown().map(l=>`<li>${item(l,indexOf(l.id))}</li>`).join('');$('lines').scrollTop=top;
}
function choose(id,seek=true){
 if(!lineOf(id))return;interacted=true;selectedId=id;load(lineOf(id));
 const pending=latest.get(id);if(pending){write(pending.form);controls();}
 for(const el of $('lines').querySelectorAll('.line-button')){const on=el.dataset.id===id;el.classList.toggle('active',on);if(on)el.scrollIntoView({block:'nearest'});}
 note(pending?'正在更新本句预览…':IDLE);if(seek)playLine();
}
function go(step){const l=beside(step);if(!l)return;if(following())setMode(false);choose(l.id);}
function draw(){
 const c=state.config;$('workspace').hidden=$('song-tools').hidden=!c;$('empty').hidden=!!c;if(!c)return;
 restoreDesign();
 if(watching){
  $('return-editor').hidden=false;
  document.title=c.song.title+' · '+c.song.artist;
  syncPlayer();return;
 }
 $('title').textContent=c.song.title;$('artist').textContent=c.song.artist;$('duration').textContent=fmt(c.duration);
 $('motions').innerHTML=state.catalog.map(m=>`<button type="button" data-motion="${esc(m.name)}">${esc(m.name)}</button>`).join('');
 $('intensity-levels').innerHTML=LEVELS.map(([value,name])=>`<button type="button" data-level="${value}">${name}</button>`).join('');chipsFor=undefined;
 filter??=c.lines.some(featured)?'featured':'all';
 if(!selectedId||!lineOf(selectedId)){
  const focus=new URLSearchParams(location.search).get('line');
  selectedId=(lineOf(focus)??shown()[0]??c.lines[0])?.id;
  if(!shown().some(l=>l.id===selectedId))filter='all';
 }
 list();
 $('energy').innerHTML=c.lines.map(l=>`<i style="height:${Math.round((l.plan?.energy??.3)*100)}%" title="${fmt(l.start)} 能量"></i>`).join('');
 counts();scenery();if(selectedId)load(lineOf(selectedId));syncPlayer();
}
function accept(next,id,keep){
 epoch++;state=next;
 const li=[...$('lines').children].find(li=>li.children[0]?.dataset.id===id);
 if(li)li.innerHTML=item(lineOf(id),indexOf(id));else if(shown().includes(lineOf(id)))list();
 counts();if(id===selectedId)load(lineOf(id),keep);syncPlayer();
}
function enqueue(step){saving++;chain=chain.then(step).finally(()=>{saving--;});return chain;}
function apply(){
 if(!state?.config||!selectedId)return;
 const id=selectedId,line=collect(),key=JSON.stringify(line),pending=latest.get(id);
 if(pending?.key===key||(!pending&&key===baseline))return;
 const n=++seq;latest.set(id,{n,key,form:read()});
 enqueue(async()=>{
  if(latest.get(id)?.n!==n)return;note('正在更新本句预览…');
  try{
   const next=await request('/api/save',{id,line,revision:state.revision});
   const keep=id===selectedId&&JSON.stringify(collect())!==key;
   if(latest.get(id)?.n===n)latest.delete(id);
   accept(next,id,keep);note(latest.has(id)?'正在应用下一处修改…':'已应用，正在重播本句');
  }catch(error){
   if(latest.get(id)?.n===n)latest.delete(id);
   note(error.message,true);if(id===selectedId)load(lineOf(id),true);
  }
 });
}
// One tap is a finished edit: it locks the line so a later rearrange keeps it, and stops the song on this line.
function edit(change){
 interacted=true;change();
 if(JSON.stringify(collect())===(latest.get(selectedId)?.key??baseline)){controls();return;}
 $('locked').checked=true;controls();if(following()){setMode(false);playLine();}apply();
}
function pickWord(a,b){
 const word=[...$('text').value].slice(a,b+1).join('');
 if($('pick-effect').checked&&$('effect').value){if(word!==$('effect-word').value)edit(()=>{$('effect-word').value=word;});}
 else if(word!==$('highlight').value)edit(()=>{$('highlight').value=word;$('accent').value='';});
}
function undo(){const id=selectedId;interacted=true;enqueue(async()=>{note('正在撤销…');try{const next=await request('/api/undo',{id,revision:state.revision});accept(next,id);note('已撤销上一次修改，正在重播本句');}catch(error){note(error.message,true);}});}
function reroll(back){interacted=true;enqueue(async()=>{note(back?'正在换回上一个背景…':'正在换一个背景…');try{state=await request('/api/background',{revision:state.revision,back});epoch++;scenery();syncPlayer();note(`背景换成了「${state.look}」，不喜欢可以再换`);}catch(error){note(error.message,true);}});}
// The line is locked along with the move, like any other hand edit.
function nudge(by){
 const id=selectedId,was=lineOf(id).start,way=by<0?'提前':'推后';interacted=true;if(following())setMode(false);
 enqueue(async()=>{note('正在挪动本句…');try{
  accept(await request('/api/save',{id,line:{shift:by,locked:true},revision:state.revision}),id);const moved=Math.abs(lineOf(id).start-was);
  note(moved?`整句${way}了 ${moved.toFixed(2)} 秒，正在重播本句`:`${by<0?'前':'后'}一句紧挨着，这句出现的时间没动，只把上色和重点动作${way}了一点`);
 }catch(error){note(error.message,true);}});
}
$('review-count').onclick=()=>{
 const at=indexOf(selectedId),asking=lines().filter(l=>warnings(l).length),l=asking.find(l=>indexOf(l.id)>at)??asking[0];if(!l)return;
 if(!shown().includes(l)){filter='all';list();}
 if(following())setMode(false);choose(l.id);
};
$('earlier').onclick=()=>nudge(-.1);$('later').onclick=()=>nudge(.1);
$('filter-featured').onchange=$('filter-all').onchange=()=>{filter=$('filter-all').checked?'all':'featured';list();if(selectedId)load(lineOf(selectedId),true);};
$('more').onclick=e=>{if(e.target.closest?.('button,a'))$('more').open=false;};
$('backdrop').onclick=()=>reroll(false);$('backdrop-back').onclick=()=>reroll(true);
$('lines').onclick=e=>{const b=e.target.closest('.line-button');if(!b)return;if(following())setMode(false);choose(b.dataset.id);};
$('prev').onclick=()=>go(-1);$('next').onclick=()=>go(1);
$('mode-loop').onchange=$('mode-follow').onchange=()=>{interacted=true;setMode($('mode-follow').checked);playLine();};
$('replay').onclick=()=>{interacted=true;if(following())setMode(false);playLine();};
$('undo').onclick=undo;
function use(kind,name){
 peek();
 if(kind==='motion'){if(name!==$('motion').value)edit(()=>{$('motion').value=name;$('accent').value='';});}
 else if(name!==$('effect').value)edit(()=>{$('effect').value=name;$('effect-word').value=suggestWord(name);});
}
const clipOf=(kind,name)=>lib.items.find(i=>i.kind===kind&&i.name===name)?.clip;
// Hovering an option only shows its sample over the preview; the line changes on click.
function peek(kind,name){
 const clip=name?clipOf(kind,name):null,key=clip?kind+name:'',v=$('peek-video');
 if(key===peeking)return;peeking=key;$('peek').hidden=!clip;
 if(!clip){v.pause();return;}
 $('peek-label').textContent=`「${name}」小样 · 点一下才用在这句`;v.src=clip;Promise.resolve(v.play()).catch(()=>{});
}
function cards(){
 const n=state?.config&&selectedId?indexOf(selectedId)+1:0,key=JSON.stringify([lib,n]);
 $('library-status').textContent=lib.error?`小样没生成出来：${lib.error}`:lib.making?'正在生成小样，大约半分钟，好了会自动出现':'每张卡片循环播放一个小样';$('library-retry').hidden=!lib.error;
 if(libShown===key)return;libShown=key;
 const group=(kind,title,about,lead)=>{const items=lib.items.filter(i=>i.kind===kind);return `<h3>${title} · ${items.length}<span class="muted">${about}</span></h3><div class="cards">${items.map(i=>`<article class="card"><div class="shot">${i.clip?`<video src="${esc(i.clip)}" autoplay loop muted playsinline></video>`:'<span>小样生成中…</span>'}</div><div class="card-text"><strong>${esc(i.name)}</strong><p>${esc(i.description)}</p><p class="words">${lead}${i.words.map(w=>`<span class="chip">${esc(w)}</span>`).join('')}</p>${n?`<button type="button" class="pill" data-kind="${kind}" data-name="${esc(i.name)}">用在第 ${pad(n)} 句</button>`:''}</div></article>`).join('')}</div>`;};
 $('library-body').innerHTML=group('motion','动作','整句怎么出现、重点词怎么动','适合')+group('effect','词效','只落在一个词上的小装饰','遇到这些词会推荐')+'<p class="hint">在 motions/ 或 effects/ 里新增一个文件夹，重启工作台后这里会自动多一张卡片，小样也会自动生成。</p>';
}
async function loadLibrary(retry){try{lib=retry?await request('/api/library',{}):await (await fetch('/api/library')).json();if(!$('library').hidden)cards();}catch(error){if(retry)$('library-status').textContent=error.message;}}
function showLibrary(on){$('library').hidden=!on;$('library-toggle').textContent=on?'← 返回编排':'效果库';$('library-toggle').classList.toggle('strong',on);if(on){cards();loadLibrary();}}
$('library-toggle').onclick=()=>showLibrary($('library').hidden);$('library-retry').onclick=()=>loadLibrary(true);
$('library-body').onclick=e=>{const b=e.target.closest('button');if(!b)return;showLibrary(false);use(b.dataset.kind,b.dataset.name);};
for(const kind of ['motion','effect']){
 const box=$(kind+'s');
 box.onclick=e=>{const b=e.target.closest('button');if(b)use(kind,b.dataset[kind]);};
 box.onpointerover=e=>{const b=e.target.closest('button');peek(kind,b&&!b.classList.contains('on')?b.dataset[kind]:'');};
 box.onpointerleave=()=>peek();
}
$('intensity-levels').onclick=e=>{const b=e.target.closest('button');if(b&&!b.disabled&&!b.classList.contains('on'))edit(()=>{$('intensity').value=b.dataset.level;});};
$('picker').onpointerdown=e=>{const b=e.target.closest('.ch');if(!b)return;e.preventDefault();if(b.hasPointerCapture?.(e.pointerId))b.releasePointerCapture(e.pointerId);const j=Number(b.dataset.j);drag={a:j,b:j};selection();};
$('picker').onpointerover=e=>{const b=drag&&e.target.closest('.ch');if(b){drag.b=Number(b.dataset.j);selection();}};
// Keyboard activation arrives as a click without a pointer press.
$('picker').onclick=e=>{const b=e.target.closest('.ch');if(b&&e.detail===0)pickWord(Number(b.dataset.j),Number(b.dataset.j));};
document.addEventListener('pointerup',()=>{if(!drag)return;const a=Math.min(drag.a,drag.b),b=Math.max(drag.a,drag.b);drag=null;selection();pickWord(a,b);});
document.addEventListener('keydown',e=>{
 if(watching){
  if(e.key==='Escape')$('return-editor').click();
  if(e.code==='Space'&&e.target===document.body){e.preventDefault();live.paused?live.play():live.pause();}
  return;
 }
 if(!$('library').hidden){if(e.key==='Escape')showLibrary(false);return;}
 if(!state?.config||e.altKey||e.target.matches?.('input:not([type=checkbox]):not([type=radio]),textarea,select'))return;
 if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'&&!$('art-panel').hidden&&studioTools.active()){e.preventDefault();$('art-undo').onclick();return;}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();go(e.key==='ArrowDown'?1:-1);}
 else if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'){e.preventDefault();if(!$('undo').disabled)undo();}
});
$('editor').oninput=event=>{if(['text','highlight','start','end'].includes(event.target.id))$('accent').value='';controls();};
$('editor').onchange=event=>{
 const id=event.target.id;if(!FIELDS.includes(id))return;
 if(id==='locked'){controls();interacted=true;apply();}else edit(()=>{});
};
$('editor').onkeydown=e=>{if(e.key==='Enter'&&e.target.matches('input')){e.preventDefault();edit(()=>{});}};
$('editor').onsubmit=e=>{e.preventDefault();apply();};
for(const p of players){
 p.addEventListener('ready',()=>{
  applyDesign(p);
  const retry=retries.get(p);
  if(retry&&retry.url===p.getAttribute('src')){
   p.currentTime=retry.at;
   monitorSong(p);
   if(retry.playing)Promise.resolve(p.play()).catch(()=>message('请点播放键继续。'));
   return;
  }
  retries.delete(p);
  if(watching){
   if(p===live)p.currentTime=Math.min(Math.max(0,Number(reviewTime)||0),Math.max(0,state.config.duration-.1));
   monitorSong(p);
   return;
  }
  if(p===live){
   playLine();
   if(!interacted&&studioTools.active())studioTools.showFocus();
  }else if(swapping){swap();studioTools.update();}
  showRenderedLook();
  monitorSong(p);
 });
 p.addEventListener('timeupdate',e=>{if(watching||p!==live||!following())return;const t=e.detail?.currentTime??p.currentTime,l=lines().findLast(l=>l.start-.5<=t);if(l&&l.id!==selectedId)choose(l.id,false);});
 p.addEventListener('playbackerror',()=>{if(p===live)note('请点预览里的播放键继续播放',true);});
}
async function refresh(){
 const seen=epoch;
 try{const r=await fetch('/api/state'),next=await r.json();if(seen!==epoch||saving)return;
  const busy=next.job.status==='running';
  for(const id of ['analyze','rearrange','realign','backdrop','backdrop-back'])$(id).disabled=busy;
  $('edit-fields').disabled=busy;$('undo').disabled=busy||!(next.undo?.[selectedId]);
  const jobKey=JSON.stringify(next.job);
  if(lastJob!==jobKey){
   if(next.job.status==='error')message(next.job.message,true);else if(busy)message(next.job.message+'…');else if(next.job.status==='done')message('已更新预览。点击歌词可以逐句检查。');
   lastJob=jobKey;
  }
  const changed=!state||state.revision!==next.revision;state=next;if(changed)draw();
 }catch{message('工作台连接中断，请运行 npm run arrange:dev 后刷新。',true);}
}
$('import-toggle').onclick=()=>{$('import-panel').hidden=!$('import-panel').hidden;};
$('audio-file').onchange=async()=>{
 const file=$('audio-file').files[0];if(!file)return;
 try{message('正在读取音频…');const r=await fetch('/api/upload',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Lyrics-Request':'1','X-Filename':encodeURIComponent(file.name)},body:file});const result=await r.json();if(!r.ok)throw new Error(result.error);upload=result.audio;const parts=result.title.split(/\s*-\s*/);$('song-title').value=parts.length===2?parts[1]:result.title;if(parts.length===2)$('song-artist').value=parts[0];$('filename').textContent=file.name;message('音频已就绪，可以开始编排。');}catch(e){message(e.message,true);}
};
$('analyze').onclick=async()=>{try{if(!upload)throw new Error('请先选择音频文件');await chain;await request('/api/analyze',{audio:upload,title:$('song-title').value,artist:$('song-artist').value,lyrics:$('lyrics-input').value,lookup:$('lookup').checked});selectedId=null;filter=undefined;$('import-panel').hidden=true;await refresh();}catch(e){message(e.message,true);}};
$('rearrange').onclick=async()=>{try{await chain;await request('/api/rearrange',{revision:state.revision});await refresh();}catch(e){message(e.message,true);}};
$('realign').onclick=async()=>{try{await chain;await request('/api/realign',{revision:state.revision});await refresh();}catch(e){message(e.message,true);}};
await customElements.whenDefined('hyperframes-player');await refresh();
if(!watching){
 setInterval(refresh,1800);
 loadLibrary();setInterval(()=>{if(lib.making)loadLibrary();},4000);
}

// Design edits share the current player. Scope, saved recipes and the temporary
// audition are distinct so a draft never leaks into a download or another song.
function createStudioTools(){
 const paneQuery=new URLSearchParams(location.search).get('pane');
 let pane=['style','motion'].includes(paneQuery)?paneQuery:'lyrics';
 let prefs={},scope='line',kit,creating=null,previous=[],library={motion:[],style:[]};
 let autoStyle=false,recommendation;
 const current=()=>autoStyle&&recommendation?.mine?{...prefs,style:recommendation.recipe}:prefs;
 const panel=$('art-panel'),libraryKey='gentle:presets:v1';
 const status=(s,err=false)=>{$('art-status').textContent=s;$('art-status').classList.toggle('error',err);};
 const songKey=()=>designKey()+':art';
 const readStore=(key,alt)=>{try{return JSON.parse(localStorage.getItem(key))??alt;}catch{return alt;}};
 const saveStore=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}};
 const layer=()=>previewDocument(live)?.getElementById('concert');
 const line=()=>lineOf(selectedId);
 const cue=()=>layer()?.artist?.cues[indexOf(selectedId)];
 const btn=(text,attrs,cls='pill')=>'<button type="button" class="'+cls+'" '+attrs+'>'+esc(text)+'</button>';
 const flag=on=>' aria-pressed="'+!!on+'"';
 function restore(link,saved){
  prefs=readStore(songKey(),structuredClone(state.config.background?.performance??{}));
  const explicit=Object.hasOwn(designs,link);
  autoStyle=!explicit&&link!=='mine'&&(link==='auto'||saved==='auto'||
    (!saved&&!state.config.background?.design&&!prefs.style));
  if(explicit||autoStyle)delete prefs.style;
  recommendation=undefined;
  previous=[];creating=null;kit=undefined;
 }
 // Include only recipes used here. A render on a different machine does
 // not need the author's library and cannot see their unused drafts.
 function exportSnapshot(){
  const settings=structuredClone(current());
  const artist=layer()?.artist;
  if(artist?.arrange){
   const result=artist.arrange(settings,library);
   for(const c of result.cues)if(c.automatic&&c.choice){
    settings.lines[c.id]={text:c.text,motion:structuredClone(c.choice),pinned:false};
   }
  }
  return settings;
 }
 function loadLibrary(){
  const records=readStore(libraryKey,{});
  for(const kind of ['motion','style']){
   library[kind]=[];
   for(const item of Array.isArray(records[kind])?records[kind]:[]){
    try{library[kind].push(kit.clean(kind,item));}catch{}
   }
  }
 }
 if(typeof window!=='undefined')window.addEventListener('storage',e=>{
  if(!kit||e.key!==libraryKey||creating)return;
  loadLibrary();applyDesign(live);
 });
 function attach(target,player){
  const tools=target.artist.kit;
  if(!kit){
   kit=tools;
   try{prefs=kit.prepare(prefs);}catch{prefs=kit.prepare();status('本地设计无法读取，已回到智能编排',true);}
   loadLibrary();
  }
  recommendation=target.artist.matcher?.recommend(library.style);
  if(autoStyle&&recommendation)design=recommendation.id;
  target.changeDesign(design,true,current(),library);
  designControls();
  if(player===live&&!watching)update();
 }
 function commit(next,name,info,automatic=autoStyle){
  const before={prefs:structuredClone(prefs),design,autoStyle};
  prefs=kit?kit.prepare(next):next;
  design=name;autoStyle=automatic;
  previous.push(before);previous=previous.slice(-30);
  storeDesign(info);
 }
 function storeDesign(info){
  creating=null;
  const stored=saveStore(songKey(),prefs);
  try{localStorage.setItem(designSong,autoStyle?'auto':design);}catch{}
  applyDesign(live);designControls();
  if(typeof history!=='undefined'){
   const query=new URLSearchParams(location.search);
   query.set('style',autoStyle?'auto':prefs.style?'mine':design);
   history.replaceState(null,'','?'+query);
  }
  status(stored?info:'仅本次有效，浏览器未能保存，请导出编排',!stored);
  update();
 }
 function pickStyle(id,custom){
  const next={...prefs};
  if(custom)next.style=custom;else delete next.style;
  commit(next,id,'整曲已换成「'+(custom?.name??designs[id])+'」',false);
 }
 function followSong(){
  const next={...prefs};delete next.style;
  commit(next,recommendation.id,'已按歌曲自动匹配，手动指定的动效保持不变',true);
 }
 function forSelection(value,where=scope){
  const next=structuredClone(prefs);
  const focus=line();
  if(where==='song')next.motion=value;
  for(const l of lines()){
   if(where==='line'&&l.id!==selectedId)continue;
   if(where!=='line'&&l.locked)continue;
   if(where==='part'&&(focus.sectionId?l.sectionId!==focus.sectionId:l.id!==focus.id))continue;
   if(where==='song')delete next.lines[l.id];
   else next.lines[l.id]={text:l.text,motion:value,pinned:where==='line'};
  }
  return next;
 }
 function audition(){
  interacted=true;
  if(following())setMode(false);
  playLine();
 }
 function pickMotion(value){
  if(scope!=='line'&&line().locked)status('范围应用会跳过锁定句');
  commit(forSelection(value),design,scope==='line'?'已应用到本句，原动作和词效保留':'已应用到'+(scope==='song'?'全曲':'本段')+'未锁定的歌词');
  audition();
 }
 function previewLink(){
  const edge=cue()?.outgoing??cue()?.incoming;
  if(!edge||!live.ready)return;
  interacted=true;setMode(false);
  const first=lines()[edge.from],last=lines()[edge.to];
  live.rangeStart=first.start;live.rangeEnd=last.end;live.loop=true;live.currentTime=first.start;
  Promise.resolve(live.play()).catch(()=>status('请点预览播放键',true));
  status('连播第 '+(edge.from+1)+'、'+(edge.to+1)+' 句 · 点重播本句返回');
 }
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function activeMotion(){
  const record=prefs.lines[selectedId];
  return record?.text===line().text?record.motion:prefs.motion;
 }
 function glyph(value){
  const word=[...(line()?.highlight||'歌词')].slice(0,2).join('');
  return '<b aria-hidden="true" class="specimen '+value.layout+' '+value.treat+'" data-enter="'+value.enter+'">'+esc(word)+'</b>';
 }
 function tiles(kind,items,mine=false){
  return '<div class="art-grid '+kind+'">'+Object.entries(items).map(([id,v])=>{
   const style=current().style;
   const active=kind==='style'?(mine?equal(style,v):!style&&design===id):
    activeMotion()==='auto'?(mine?cue()?.fromLibrary&&equal(cue().choice,v):!cue()?.fromLibrary&&cue()?.choice?.name===v.name):equal(activeMotion(),v);
   const sample=kind==='style'?'<b aria-hidden="true" class="swatch '+(v.pattern??id)+'"'+
    (v.bg?' style="--paper-art:'+v.bg+';--tone:'+v.fg+';--glint:'+v.accent+';font-family:'+v.font+',serif"':'')+'>'+esc([...(line()?.highlight||'歌词')].slice(0,2).join(''))+'</b>':glyph(v);
   return '<div class="art-item"><button type="button" class="art-tile" '+(mine?'data-user':'data-choice')+'="'+id+'"'+flag(active)+'>'+sample+'<span>'+esc(v.name)+'</span></button>'+
    (mine?'<button type="button" class="edit-recipe" data-edit="'+id+'" aria-label="编辑'+esc(v.name)+'">'+(v.autoUse===false?'手动 · ':'')+'编辑</button>':'')+'</div>';
  }).join('')+'</div>';
 }
 function matchSummary(motion){
  if(!recommendation)return '';
  const {description,recipe,mine}=recommendation;
  const cues=layer().artist.cues;
  const used=cues.filter(c=>c.fromLibrary);
  const next=used.find(c=>indexOf(c.id)>indexOf(selectedId))??used[0];
  const origin=mine?'我的风格':'内置风格';
  const summary=motion?(used.length?'我的动效已自动用于 '+used.length+' 句':
   library.motion.length?'本曲暂未匹配到我的动效':'重点句结合词意和节拍选动效'):
    (autoStyle?'已匹配':'推荐')+'「'+recipe.name+'」 · '+origin;
  const action=motion?(next?btn('试听匹配句','data-hear="'+esc(next.id)+'"'):''):
    (autoStyle?'<span class="auto-on">自动匹配中</span>':btn('自动匹配','data-follow-style','pill strong'));
  return '<div class="match-summary"><div><strong>'+esc(description)+'</strong><span>'+esc(summary)+'</span></div>'+action+'</div>';
 }
 function chooser(){
  const motion=pane==='motion',c=cue(),edge=c?.outgoing??c?.incoming;
  const selected=activeMotion(),mine=library[pane];
  const scopePanel='<div class="art-row"><div class="art-scope">'+[['line','本句'],['part','本段'],['song','整首']].map(([k,n])=>btn(n,'data-scope="'+k+'"'+flag(k===scope),'')).join('')+'</div>'+
   btn('＋ 新建动效','data-create','pill strong')+'</div>';
  const effect=(selected==='off'?'原编排':selected==='auto'?(c?.choice?.name||'留白'):selected?.name);
  const lead=motion?scopePanel+'<div class="art-current"><strong>'+esc(line().text)+'</strong><span>'+esc(effect)+'</span></div>'+
   '<p class="hint">'+esc(scope!=='line'?'只调整未锁定句，保留已锁定的画面':c?.reason||'保留原有词效')+'</p>'+
   '<div class="art-toggles">'+btn('智能编排','data-policy="auto"'+flag(selected==='auto'),'')+btn('仅原动作','data-policy="off"'+flag(selected==='off'),'')+'</div>':
   '<div class="art-row"><strong>整曲 · '+esc(current().style?.name||designs[design])+'</strong>'+btn('＋ 新建风格','data-create','pill strong')+'</div>';
  const base=motion?kit.motion:Object.fromEntries(Object.entries(designs).map(([k,n])=>[k,kit.style[k]??{name:n}]));
  const link=motion?'<div class="art-link"><div class="art-row"><strong>前后句联动</strong><div class="art-scope">'+[['auto','智能'],['all','连续'],['off','关闭']].map(([k,n])=>btn(n,'data-link="'+k+'"'+flag(k===prefs.link),'')).join('')+'</div></div>'+
    (edge?'<div class="art-row"><span>「'+esc(lines()[edge.from].highlight)+'」 → 「'+esc(lines()[edge.to].highlight)+'」 · '+esc(edge.label)+'</span>'+btn('连播两句','data-pair')+'</div>':
    '<p class="hint">'+(prefs.link==='off'?'保留各句独立的收尾':(layer()?.artist?.links.length??0)+' 处联动 · 避开锁定句与长间奏')+'</p>')+
    (!edge&&layer()?.artist?.links.length?'<div class="link-picks">'+layer().artist.links.slice(0,6).map(x=>btn(lines()[x.from].highlight+' → '+lines()[x.to].highlight,'data-edge="'+x.from+'"')).join('')+'</div>':'')+'</div>':'';
  return lead+matchSummary(motion)+(mine.length?'<h3>我的'+(motion?'动效':'风格')+'</h3>'+tiles(pane,mine,true):'')+
   '<h3>'+(motion?'重点词动效':'画面风格')+'</h3>'+tiles(pane,base)+link+
   '<div class="art-files">'+btn('导出我的作品','data-files="export"'+(!library.motion.length&&!library.style.length?' disabled':''))+btn('导入作品','data-files="import"')+'<input id="art-file" type="file" accept=".json,application/json" hidden></div>';
 }
 function builder(){
  const {value:v,index}=creating,isMotion=pane==='motion';
  const options=(key,label)=>'<label>'+label+'<select data-field="'+key+'">'+Object.entries(kit.menus[key]).map(([id,name])=>'<option value="'+id+'"'+(v[key]===id?' selected':'')+'>'+name+'</option>').join('')+'</select></label>';
  const color=(key,label)=>'<label>'+label+'<input type="color" data-field="'+key+'" value="'+v[key]+'"></label>';
  const label=isMotion?'动效':'风格';
  return '<div class="art-row">'+btn('‹ 返回','data-cancel')+'<strong>'+(index==null?'创建':'编辑')+label+'</strong>'+btn('重播试听','data-audition')+'</div>'+
   '<div class="art-form"><label>作品名称<input type="text" data-field="name" value="'+esc(v.name)+'" maxlength="24" autocomplete="off"></label>'+
   (isMotion?'<div class="art-fields">'+options('layout','排字')+options('treat','字形')+options('enter','入场')+options('hold','停留')+options('exit','退场')+'</div>':
   '<div class="art-fields">'+options('pattern','动态背景')+options('font','字体')+'</div><div class="art-colors">'+color('bg','背景色调')+color('fg','文字')+color('accent','点缀')+'</div>')+
   '<label>随音乐律动 <output id="drive-output">'+v.drive+'%</output><input type="range" data-field="drive" min="0" max="100" value="'+v.drive+'"></label>'+
   '<div class="match-options"><label><input type="checkbox" data-field="autoUse" '+(v.autoUse===false?'':'checked')+'> 参与智能编排</label>'+
   '<div id="match-tags" '+(v.autoUse===false?'hidden':'')+'><p class="hint">适合哪些曲风？可多选，留空时按作品参数判断。</p>'+
   '<div class="art-toggles">'+Object.entries(kit.tags??{}).map(([key,text])=>btn(text,'data-tag="'+key+'"'+flag(v.tags?.includes(key)),'')).join('')+'</div></div></div></div>'+
   '<div class="art-row art-actions">'+btn('保存并应用'+(isMotion?'到'+({line:'本句',part:'本段',song:'整首'}[scope]):'到整首'),'data-store','pill strong')+
   btn('仅存入作品库','data-library-only')+
   (index!=null?btn('存为副本','data-copy')+btn('删除','data-remove'):'')+'</div>'+
   '<p class="hint">调整时直接试听，返回会放弃草稿。保存后可在其他歌曲中使用。</p>';
 }
 function update(){
  if(watching)return;
  for(const b of $('panel-tabs').querySelectorAll('button'))press(b,b.dataset.pane===pane);
  const active=pane!=='lyrics';
  panel.hidden=$('art-bottom').hidden=!active;
  $('lyric-panel').hidden=active;
  $('editor').querySelector('.apply-row').hidden=active;
  $('art-undo').disabled=!previous.length||!!creating;
  if(!active)return;
  if(!kit||!line()){panel.textContent='正在准备试听…';return;}
  if(creating&&creating.line!==selectedId){creating=null;layer()?.changeDesign(design,true,current(),library);}
  panel.innerHTML=creating?builder():chooser();
 }
 function previewValue(){
  const value={...creating.value,name:creating.value.name.trim()||'试听'};
  layer()?.changeDesign(design,true,pane==='motion'?{...current(),...forSelection(value,'line')}:{...prefs,style:value},library);
 }
 function create(index){
  const source=index!=null?library[pane][index]:pane==='motion'?cue()?.choice??kit.motion.gather:current().style??kit.style[design]??kit.classic[design];
  const value=structuredClone(source);
  if(index==null)value.name='我的'+(pane==='motion'?'动效':'风格')+' '+(library[pane].length+1);
  creating={value,index,original:index==null?null:source,line:selectedId};
  if(following())setMode(false);
  update();panel.scrollTop=0;previewValue();audition();status('正在试听 · 尚未保存');
 }
 function cancel(){
  if(!creating)return;
  creating=null;loadLibrary();applyDesign(live);status('已返回当前编排');
 }
 // An edit may stay open while another tab adds, replaces or removes a design.
 function currentIndex(){
  loadLibrary();
  if(!creating.original)return null;
  const index=library[pane].findIndex(item=>equal(item,creating.original));
  if(index<0)throw Error('另一页修改了这件作品，可以存为副本或返回查看');
  return index;
 }
 function save(copy,libraryOnly=false){
  const rec=kit.clean(pane,creating.value);
  if(copy)loadLibrary();
  const index=copy?null:currentIndex(),items=library[pane];
  if(copy&&items.some(v=>v.name===rec.name))rec.name=[...rec.name].slice(0,18).join('')+' 副本';
  if(items.some((v,i)=>i!==index&&v.name===rec.name))throw Error('已有同名作品，请换个名称');
  const next=structuredClone(library);
  next[pane][index??items.length]=rec;
  if(!saveStore(libraryKey,next))throw Error('保存失败，请检查浏览器本地存储');
  library=next;
  if(libraryOnly){
   creating=null;applyDesign(live);panel.scrollTop=0;
   status('已保存「'+rec.name+'」'+(rec.autoUse===false?'，仅手动使用':'，自动匹配时可选用'));
   return;
  }
  if(pane==='motion')pickMotion(rec);else pickStyle(design,rec);
  status('已保存「'+rec.name+'」，换歌也能用');
 }
 function files(mode){
  if(mode==='import')return $('art-file').click();
  const a=document.createElement('a');
  a.download='我的歌词动效与风格.json';
  a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,...library},null,2)],{type:'application/json'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }
 panel.onchange=async e=>{
  if(e.target.id!=='art-file')return;
  const file=e.target.files?.[0];if(!file)return;
  try{
   if(file.size>1024*1024)throw Error('作品文件太大');
   const data=JSON.parse(await file.text());
   loadLibrary();
   const next=structuredClone(library);
   if(data.version!==1||!Array.isArray(data.motion)||!Array.isArray(data.style))throw Error('请选择导出的作品文件');
   let n=0;
   for(const k of ['motion','style'])for(const item of data[k]){
    const value=kit.clean(k,item);
    if(!next[k].some(v=>v.name===value.name)){next[k].push(value);n++;}
   }
   if(!saveStore(libraryKey,next))throw Error('本地存储空间不足');
   library=next;applyDesign(live);status('已导入 '+n+' 个作品，同名作品保留本机版本');
  }catch(err){status(err.message,true);}
 };
 panel.onkeydown=e=>{
  if(e.key==='Enter'&&e.target.dataset.field==='name'){
   e.preventDefault();e.stopPropagation();
   try{save(false);}catch(err){status(err.message,true);}
  }
 };
 panel.oninput=e=>{
  const key=e.target.dataset.field;
  if(!creating||!key)return;
  e.stopPropagation();
  if(key==='autoUse'){
   creating.value.autoUse=e.target.checked;
   $('match-tags').hidden=!e.target.checked;return;
  }
  creating.value[key]=key==='drive'?Number(e.target.value):e.target.value;
  if(key==='name')return;
  $('drive-output').textContent=creating.value.drive+'%';previewValue();
  if(key!=='drive'&&e.target.type!=='color')audition();
 };
 panel.onclick=e=>{
  const b=e.target.closest('button');if(!b||!kit)return;
  const d=b.dataset;
  try{
   if(d.followStyle!=null)followSong();
   if(d.hear){
    if(!shown().includes(lineOf(d.hear))){filter='all';list();}
    if(following())setMode(false);
    choose(d.hear);panel.scrollTop=0;
   }
   if(d.tag&&creating){
    const selected=new Set(creating.value.tags??[]);
    if(selected.has(d.tag))selected.delete(d.tag);else selected.add(d.tag);
    creating.value.tags=[...selected];press(b,selected.has(d.tag));
   }
   if(d.libraryOnly!=null)save(false,true);
   if(d.scope){scope=d.scope;update();}
   if(d.choice)pane==='style'?pickStyle(d.choice):pickMotion(kit.motion[d.choice]);
   if(d.user!=null)pane==='style'?pickStyle(design,library.style[d.user]):pickMotion(library.motion[d.user]);
   if(d.policy)pickMotion(d.policy);
   if(d.link)commit({...prefs,link:d.link},design,'联动设置已更新');
   if(d.pair!=null)previewLink();
   if(d.edge!=null){
    const target=lines()[Number(d.edge)];
    if(!shown().includes(target)){filter='all';list();}
    choose(target.id,false);previewLink();
   }
   if(d.create!=null||d.edit!=null)create(d.edit==null?null:Number(d.edit));
   if(d.audition!=null)audition();
   if(d.cancel!=null)cancel();
   if(d.store!=null||d.copy!=null)save(d.copy!=null);
   if(d.remove!=null){
    if(!confirm('从作品库中删除？手动指定的画面会保留，智能匹配会重新选择。'))return;
    const index=currentIndex(),next=structuredClone(library);next[pane].splice(index,1);
    if(!saveStore(libraryKey,next))throw Error('删除失败');
    library=next;cancel();status('已从作品库中删除，智能匹配已更新');
   }
   if(d.files)files(d.files);
  }catch(err){status(err.message,true);}
 };
 $('panel-tabs').onclick=e=>{
  const key=e.target.dataset.pane;if(!key||key===pane)return;
  cancel();pane=key;update();panel.scrollTop=0;
 };
 $('art-undo').onclick=()=>{
  if(!previous.length||creating)return;
  ({prefs,design,autoStyle}=previous.pop());storeDesign('已撤销上一次设计');
 };
 function showFocus(){
  const current=cue();
  if(!current)return;
  live.currentTime=current.choice?current.at+Math.min(.62,(current.end-current.at)*.52):(current.start+current.end)/2;
  $('lines').querySelector('.line-button.active')?.scrollIntoView({block:'nearest'});
 }
 return {get settings(){return current();},get automatic(){return autoStyle&&!!recommendation;},exportSnapshot,
  active:()=>pane!=='lyrics',attach,restore,update,pickStyle,showFocus};
}
