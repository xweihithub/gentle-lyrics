// Inlined in moonwords. Each painter is constructed on first use, with an
// independent seed. The same frame can be revisited after switching stages.
export function stagePlayer(tl,total,seeded,factories,score){
  const canvas=document.getElementById('concert');
  if(!canvas?.getContext)return;
  const c=canvas.getContext('2d',{alpha:false}), W=1080,H=1920, tau=Math.PI*2;
  const sky=document.getElementById('landscape-camera');
  const area=document.getElementById('lyric-area');
  const header=document.querySelector('.identity');
  const scene=JSON.parse(document.getElementById('night-sea').dataset.scene);
  const cache=new Map();
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>.5-.5*Math.cos(Math.PI*clamp(x));
  const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
  function grad(g,colors){
    colors.forEach((v,i)=>Array.isArray(v)?g.addColorStop(...v):g.addColorStop(i/(colors.length-1),v));
    return g;
  }
  function glow(x,y,w,h,color,a=1,rot=0) {
    c.save();c.translate(x,y);c.rotate(rot);c.scale(w,h);c.globalAlpha*=a;
    c.fillStyle=grad(c.createRadialGradient(0,0,0,0,0,1),[color+'ff',[.33,color+'70'],color+'00']);
    c.fillRect(-1,-1,2,2);c.restore();
  }
  function path(points,fill,stroke,width=1,close=true){
    c.beginPath();
    for(let i=0;i<points.length;i++)c[i?'lineTo':'moveTo'](...points[i]);
    if(close)c.closePath();
    if(fill){c.fillStyle=fill;c.fill();}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
  }
  function dot(x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
  }
  function paintKit(key){
    const rng=seeded(key+':'+scene.seed);
    const rnd=(a=0,b=1)=>a+rng()*(b-a);
    const paper=document.createElement('canvas');
    paper.width=paper.height=256;
    const p=paper.getContext('2d'),d=p.createImageData(256,256);
    for(let i=0;i<d.data.length;i+=4){
      const tone=rnd()>.5?255:0;
      d.data.set([tone,tone,tone,rnd(0,17)],i);
    }
    p.putImageData(d,0,0);
    const grain=c.createPattern(paper,'repeat');
    return {c,W,H,rnd,list,grad,glow,path,dot,grain,clamp,ease,tau,total,
      effects:lines.flatMap(([a,b],i)=>{
        const effect=lyrics[i]?.el.dataset.effect;
        return effect?[[a,b,effect]]:[];
      }),
      attacks:(score.attacks??[]).map(([i,p])=>[score.start+i/30,p/100])};
  }

  const {pulse,start,lines}=score,travel=[0];
  pulse.forEach((v,i)=>travel.push(travel[i]+v/3000));
  const lyrics=[...area.querySelectorAll('.stanza')].map(el=>({
    el,
    glyphs:[...el.querySelectorAll('.glyph')].map(g=>g.parentElement),
    times:JSON.parse(el.dataset.sing||'[]'),
    drift:!el.dataset.effect&&el.dataset.motion==='平静浮现'
  }));
  let active;
  function resetLetters(){
    for(const g of active?.glyphs||[]){
      g.style.removeProperty('translate');
      g.style.removeProperty('--gleam');
    }
    active=null;
  }
  function lettering(index,t,accent,enter){
    if(active!==lyrics[index]){resetLetters();active=lyrics[index];}
    if(!active)return;
    if(style==='alloy'){
      const p=clamp((t-accent+.15)/.68);
      const burst=Math.sin(p*Math.PI);
      active.el.style.setProperty('--trail',String(.74*burst+.23*enter));
      active.el.style.setProperty('--step',(6+ease(p)*55+enter*18)+'px');
    }else if(style==='reef'&&active.drift){
      active.glyphs.forEach((g,i)=>{
        const swell=8*Math.sin(t*2.2-i*.78)+enter*18*Math.cos(i*.8);
        g.style.translate='0 '+swell+'px';
      });
    }else if(style==='satin'){
      active.glyphs.forEach((g,i)=>{
        const cue=active.times[i]?.[0];
        const pass=cue==null?0:clamp(1-Math.abs(t-cue-.12)/.32)**2;
        g.style.setProperty('--gleam',String(pass*.95));
      });
    }
  }
  let style, last=-1, stageFrame=-1, pending, response=1, palette;
  // The runtime probes many times synchronously while mounting the full song.
  // Expensive painters share a final-frame flush, including during backward seeks.
  const coalesced=new Set(['reef','bloom','strings','vinyl']);
  function draw(t,force=false){
    if(t===last&&!force)return pending;
    last=t;
    if(style==='sea')return;
    const index=lines.findIndex(([a,b])=>t>=a&&t<b);
    const [a,b,accent,focus]=lines[index]||[0,total,-10,0];
    const q=clamp((t-a)/(b-a)), enter=index<0?0:1-ease((t-a)/Math.min(.45,(b-a)*.28));
    const hit=clamp(1-Math.abs(t-accent)/.48)**2;
    const side=index%2?-1:1;
    const leave=index<0?0:ease((t-b+.23)/.23);
    lettering(index,t,accent,enter);
    const motion={
      alloy:'translate('+side*(enter*108-leave*62)+'px,0) rotate(-4deg) skewX(-9deg) scale('+(.96+enter*.19+hit*.038)+')',
      satin:'translate('+(-34+75*enter-24*q)+'px,'+(enter*65-12*q)+'px) scale('+(1.02-.035*q)+')',
      reef:'translate(0,'+(15*Math.sin(t*1.07)+enter*44)+'px) scale('+(1-enter*.07+hit*.016)+')'
    };
    area.style.transform=motion[style]??'';
    if(style==='alloy'&&active)active.el.style.setProperty('--split',(enter*16+hit*6+2)+'px');
    if(coalesced.has(style)){
      const fps=canvas.width<W?30:60;
      const frame=Math.round(t*fps);
      if(!force&&frame===stageFrame)return pending;
      stageFrame=frame;
      if(force||canvas.width<W)return paint(frame/fps);
      if(!pending)pending=Promise.resolve().then(()=>{
        pending=undefined;
        if(coalesced.has(style)&&canvas.width===W)paint(stageFrame/fps);
      });
      return pending;
    }
    paint(t,{q,enter,leave,hit,index,focus,side});
  }
  function paint(t,state){
    const u=(t-start)*30, k=Math.floor(u), frac=u-k;
    const sample=band=>u<0||!band?0:((band[k]||0)*(1-frac)+(band[k+1]||0)*frac)/100;
    const audio=sample(pulse);
    const drive=travel[Math.max(0,Math.min(k,pulse.length))]+frac*(pulse[k]||0)/3000;
    const section=parts=>parts.reduce((v,[a,b])=>Math.max(v,ease((t-a+.65)/1.5)*ease((b-t+.65)/1.5)),0);
    const lift=section(scene.choruses),solo=section(scene.breaks);
    if(!state){
      const accent=lines.find(([a,b])=>t>=a&&t<b)?.[2]??-10;
      state={hit:clamp(1-Math.abs(t-accent)/.48)**2};
    }
    c.save();
    cache.get(style)({t,audio:audio*response,drive:drive*response,lift,solo,...state,hit:state.hit*response,
      bass:sample(score.bass)*response,treble:sample(score.treble)*response,palette,response});
    c.fillStyle=cache.get(style).grain;c.fillRect(0,0,W,H);
    c.restore();
  }
  function choose(name,preview=false,performance=score.settings,library){
    canvas.artist?.configure(performance,name,preview,library);
    const custom=performance?.style;
    const classic=custom&&Object.hasOwn(canvas.artist?.kit.classic??{},custom.pattern);
    if(classic)name=custom.pattern;
    const poster=!classic&&!!(custom||Object.hasOwn(canvas.artist?.kit.style??{},name));
    const previous=response,oldPalette=palette;
    palette=classic?custom:undefined;
    response=classic?custom.drive/100:1;
    if(preview&&canvas.width===W){
      // The workbench preview runs at phone size. Studio and exports keep native resolution.
      canvas.width=648;canvas.height=1152;
      c.scale(.6,.6);
      cache.clear();style=null;
    }
    if(!Object.hasOwn(factories,name)||poster)name='sea';
    if(name===style){
      if(previous!==response||oldPalette!==palette)draw(Math.max(0,last),true);
      if(style==='sea'){
        sky.style.visibility=poster?'hidden':'visible';
        if(!poster)sky.repaint?.(Math.max(0,last));
      }
      return;
    }
    resetLetters();
    style=name;
    if(name!=='sea'&&!cache.has(name)){
      const kit=paintKit(name),paint=factories[name](kit);
      paint.grain=kit.grain;cache.set(name,paint);
    }
    canvas.dataset.design=area.dataset.design=header.dataset.design=name;
    sky.style.visibility=name==='sea'&&!poster?'visible':'hidden';
    canvas.style.visibility=name==='sea'?'hidden':'visible';
    if(name==='sea'){
      area.style.removeProperty('transform');
      sky.repaint?.(Math.max(0,last));
    }
    draw(Math.max(0,last),true);
  }
  canvas.changeDesign=choose;
  choose(canvas.dataset.design);
  tl.fromTo({get seconds(){return 0;},set seconds(t){draw(t);}},
    {seconds:0},{seconds:total,duration:total,immediateRender:false,ease:'none'},0);
  window.addEventListener('hf-seek',e=>{
    const frame=draw(e.detail.time);
    if(frame)e.detail.waitUntil?.(frame);
  });
}
