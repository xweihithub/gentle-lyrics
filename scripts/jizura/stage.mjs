// Embedded unchanged in the isolated HyperFrames composition and the local audition page.
export function installStage(J,plans,rows,tl,total){
  const canvas=document.getElementById('jizura-screen');
  const ctx=canvas.getContext('2d',{alpha:false});
  const s=canvas.width/1080;
  const renderer=new J.Renderer();
  const originals=[document.getElementById('lyric-area'),document.querySelector('.identity')];
  // Apply the same recorded envelope during playback, seeks and offline rendering.
  // The background breathes on the beat without moving the reading line.
  for(const bg of Object.values(J.BG)){
    const draw=bg.draw;
    bg.draw=function(env,params){
      const {ctx,energy,beat,W,H,plan}=env;
      const attack=beat?Math.exp(-beat.since*8):0;
      const strength=plan.profile.id==='ink'?.022:.046;
      const zoom=1+strength*((energy||0)*.62+attack*.38);
      ctx.save();
      ctx.translate(W/2,H/2);ctx.scale(zoom,zoom);ctx.translate(-W/2,-H/2);
      try{return draw.call(this,env,params);}finally{ctx.restore();}
    };
  }
  // Give vertical typesetting room above the reading line. The art behind
  // the layout (paper, geometry, particles) still covers the whole screen.
  for(const layout of Object.values(J.LAYOUTS)){
    const render=layout.render;
    layout.render=function(env){
      const {ctx,cut}=env;
      const k=cut.layout==='huge' ? .95 : (/^ty|^kn/.test(cut.layout) ? .78 : .84);
      ctx.save();
      ctx.translate(540,895);ctx.scale(k,k);ctx.translate(-540,-960);
      try{return render.call(this,env);}finally{ctx.restore();}
    };
  }
  // The upstream giant-type preset intentionally crops characters. Chinese lyric
  // phrases must remain legible, so fit the main run within the portrait frame.
  const main=J.mainDraw;
  J.mainDraw=(env,item)=>{
    if(env.cut.layout==='huge'){
      const cols=Math.max(...item.text.split('\n').map(x=>[...x].length));
      item={...item,size:Math.min(item.size,830/cols),x:540+(item.x-540)*.39};
    }
    return main(env,item);
  };
  const face=J.faceOf;
  J.faceOf=k=>{
    const f=face(k),serif=['mincho','hand','brush'].includes(f.kind);
    return {...f,weight:400,family:serif?'StageSong':'StageBlack',fb:serif?'serif':'sans-serif'};
  };
  let active=0,last=-1,lastTime=0,ready=false;
  // Main type is animated by JIZURA. A steady second reading line follows the
  // project's existing per-glyph singing times, including any real rests.
  function follow(row,t,sc){
    const glyphs=[...row.text],size=Math.min(48,795/Math.max(1,glyphs.length)),step=size*1.16;
    const start=540-step*(glyphs.length-1)/2,y=1612;
    ctx.save();
    ctx.setTransform(s,0,0,s,0,0);
    const dark=J.lum(sc.bg)<.36;
    const ink=dark?'#fffefe':'#15141c';
    const paper=dark?'#101015':'#fffcf5';
    ctx.font='400 '+size+'px StageBlack';
    ctx.textAlign='center';ctx.textBaseline='middle';
    const w=step*glyphs.length;
    ctx.fillStyle=paper;
    ctx.globalAlpha=.95;
    ctx.beginPath();ctx.roundRect(540-w/2-35,y-44,w+70,88,6);ctx.fill();
    ctx.fillStyle=ink;
    for(let i=0;i<glyphs.length;i++){
      const x=start+step*i,range=row.sing[i];
      const amount=range?J.clamp((t-range[0])/Math.max(.001,range[1]-range[0])):1;
      ctx.globalAlpha=amount>=1?1:.61;
      ctx.fillText(glyphs[i],x,y);
      if(amount>0&&amount<1){
        ctx.save();ctx.beginPath();ctx.rect(x-step/2,y-size,amount*step,size*2);ctx.clip();
        ctx.globalAlpha=1;ctx.fillText(glyphs[i],x,y);ctx.restore();
      }
    }
    ctx.restore();
  }
  function paint(t,force=false){
    lastTime=t;
    if(!ready)return;
    const f=Math.floor(t*30+1e-5);
    if(!force&&last===f)return;
    last=f;
    const plan=plans[active],time=f/30;
    const line=rows.findIndex(l=>time>=l.start&&time<l.end);
    const row=rows[line];
    // Never cover a locked scene. Preserve the original interludes; short
    // breathing gaps keep the last colour without a flash of the old scene.
    const gap=rows.findLastIndex(l=>l.end<=time);
    const hold=!row&&gap>=0&&!rows[gap].locked&&rows[gap+1]&&rows[gap+1].start-rows[gap].end<1.1;
    const show=!!plan&&((row&&!row.locked)||hold);
    for(const el of originals)el.style.display=show?'none':'';
    canvas.style.visibility=show?'visible':'hidden';
    canvas.dataset.line=row?.id||'';
    canvas.dataset.source=show?plan.profile.id:'original';
    if(!show)return;
    if(hold){
      const prev=plan.cuts.findLast(c=>c.line===gap);
      ctx.fillStyle=plan.style.schemes[prev?.scheme||0].bg;ctx.fillRect(0,0,canvas.width,canvas.height);
      return;
    }
    const cut=J.cutAt(plan,time);
    renderer.frame(ctx,plan,time,{scale:s});
    if(cut)follow(row,time,plan.style.schemes[cut.scheme]);
  }
  const loaded=Promise.all(['StageBlack','StageSong'].map(f=>document.fonts.load('48px '+f))).then(()=>{
    J.metrics.clear();J.glyphs.clear();ready=true;paint(lastTime,true);
  });
  let pending;
  const schedule=t=>{
    lastTime=t;
    if(!pending)pending=loaded.then(()=>{pending=undefined;paint(lastTime);});
    return pending;
  };
  tl.fromTo({get seconds(){return 0;},set seconds(t){schedule(t);}},
    {seconds:0},{seconds:total,duration:total,immediateRender:false,ease:'none'},0);
  window.addEventListener('hf-seek',e=>{
    const job=schedule(e.detail.time);
    e.detail.waitUntil?.(job);
  });
  return {plans,rows,loaded,select(i){active=i;paint(lastTime,true);},paint};
}
