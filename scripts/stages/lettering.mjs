// The player's clock drives both the original sung SVG and this transparent layer.
// No accumulated simulation state: a seek into a bridge starts at the correct pose.
export function letteringStage(tl,total,kit,score,createMatcher){
  const canvas=document.getElementById('lyric-art'),stage=document.getElementById('concert');
  if(!canvas?.getContext||!window.createGentleType)return;
  const c=canvas.getContext('2d'),area=document.getElementById('lyric-area'),header=document.querySelector('.identity');
  const J=window.createGentleType(),renderer=new J.Renderer();
  J.setLang('zh-Hans');J.setTypeset(false);
  J.faceOf=font=>({family:font,weight:400,fb:'Xiaolai,sans-serif'});
  const W=1080,H=1920,TAU=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>.5-.5*Math.cos(clamp(x)*Math.PI);
  const {rows,beats,pulse,start}=score;
  const trail=[0];
  pulse.forEach((v,i)=>trail.push(trail[i]+v/3000));
  const points=Array.from({length:160},(_,i)=>[J.r(i,12,1),J.r(i,2,3),J.r(i,16,4),J.r(i,91,7)]);
  function fill(color,a=1){c.fillStyle=color;c.globalAlpha=a;}
  function stroke(color,lw,a=1){c.strokeStyle=color;c.lineWidth=lw;c.globalAlpha=a;}
  function circle(x,y,r,solid=true){c.beginPath();c.arc(x,y,r,0,TAU);solid?c.fill():c.stroke();}
  function star(x,y,r,stretch){
    c.beginPath();c.moveTo(x,y-r*stretch);
    for(const [dx,dy] of [[r,0],[0,r*stretch],[-r,0],[0,-r*stretch]])c.quadraticCurveTo(x,y,x+dx,y+dy);
    c.fill();
  }
  function field(s,t,energy,hit,drive){
    const {bg,fg,accent,pattern}=s,level=s.drive/100;
    const u=t*.21+drive*level*.65,beat=(energy*.42+hit*.58)*level;
    fill(bg);c.fillRect(0,0,W,H);
    c.save();
    if(pattern==='rays'){
      c.translate(540,790);c.rotate(-.19+.035*Math.sin(u));
      const r=240+beat*138;
      for(let i=0;i<92;i++){
        c.rotate(TAU/92);
        const gap=r+points[i][1]*355+40*Math.sin(2*u+i);
        fill(i%5===0?accent:fg,.07+points[i][2]*.12);
        c.beginPath();c.moveTo(gap,0);c.lineTo(1600,2);c.lineTo(1600,2+points[i][3]*22);c.fill();
      }
      for(let i=0;i<4;i++){
        const p=(u*.36+i/4)%1;stroke(fg,2+beat*3,(1-p)*.32);circle(0,0,150+p*880,false);
      }
      for(let i=-5;i<=5;i++)for(let j=0;j<6;j++){
        fill(fg,.23);circle(i*42, -564+j*29,6-j*.92);
      }
      for(let i=0;i<2;i++){
        c.rotate(Math.PI);fill(i?fg:accent,.88);c.fillRect(-800,756,1080+beat*110,18);
        for(let k=0;k<7;k++)c.fillRect(315+k*26,747,10,36);
      }
    }else if(pattern==='moon'){
      const y=775+20*Math.sin(u),r=298+beat*38;
      const sun=c.createLinearGradient(0,y-r,0,y+r);sun.addColorStop(0,accent);sun.addColorStop(1,bg);
      fill(sun,.86);circle(540,y,r);
      stroke(fg,1.6,.45);circle(540,y,r+29,false);
      for(let k=0;k<6;k++){
        const shift=u*(.22+k*.07);
        const top=930+76*k;
        c.beginPath();c.moveTo(-20,H);
        for(let x=-20;x<=1100;x+=6){
          const y=top+Math.sin(x*.005+shift+2*k)*85+Math.sin(x*.012-shift)*27+Math.cos(.045*x+k)*6+J.rs(x,9,k)*6;
          c.lineTo(x,y);
        }
        c.lineTo(1100,H);c.closePath();fill(bg,.78);c.fill();stroke(accent,2,.5-k*.055);c.stroke();
      }
      for(const [x,y,z,k] of points){
        const py=(y*H+u*(42+z*65))%H;
        c.save();c.translate(x*W+32*Math.sin(u+y*16),py);c.rotate(k*8+u*.6);
        fill(z>.55?accent:fg,.27+z*.35);
        c.beginPath();c.ellipse(0,0,2+z*7,1+z*2,0,0,TAU);c.fill();c.restore();
      }
    }else{
      c.translate(540,760);c.rotate(.1*Math.sin(u));
      for(let i=-12;i<=12;i++)for(let k=-18;k<=18;k++){
        fill(fg,.105);circle(i*58+((k&1)*29),k*66,4+3*Math.sin(i*.28+k*.25+u)+beat*3);
      }
      for(let k=0;k<48;k++){
        const [v,w,j,h]=points[k],a=v*TAU+u*.17,r=265+w*580+beat*60;
        const x=Math.cos(a)*r,y=Math.sin(a)*r*1.23;
        if(k%3===1){stroke(accent,3,.56);circle(x,y,8+15*j,false);}
        else{fill(k%4?accent:fg,.3+h*.64);star(x,y,(8+j*23)*(1+beat*.37),1.34);}
      }
      stroke(accent,12,.28);c.beginPath();c.ellipse(0,0,594,276,-.45,u,u+5.6);c.stroke();
    }
    c.restore();c.globalAlpha=1;
  }
  // Shapes stay continuous across the lyric boundary. They form a wing,
  // a gust, a tightening thread or a returning wave on the second accent.
  function connect(link,t,y,accent,fg,hit,fineLines){
    const {kind,begin,end,split}=link;
    const u=(t-begin)/(end-begin),a=ease((t-begin)/.36)*(1-ease((t-end+.49)/.49));
    const q=ease((t-split+.15)/(end-split+.13));
    c.save();c.translate(540,y);
    if(kind==='wind'){
      for(let i=0;i<76;i++){
        const [x,w,z,r]=points[i],p=(u*.95+x)%1;
        const px=1420*p-710,py=(w-.5)*370+140*Math.sin(p*4+z)-190*q;
        stroke(i%4?fg:accent,1+3*r,a*(.28+.5*z));
        c.beginPath();c.moveTo(px,py);
        c.quadraticCurveTo(px+75,py-30,px+130+96*r,py-80-96*q);c.stroke();
      }
    }else if(kind==='ember'){
      for(let i=0;i<154;i++){
        const [x,w,z,r]=points[i],sign=i%2?1:-1,v=Math.pow(x,.62);
        const px=sign*(v*(155+315*q)+31*Math.sin(7*u+6*z)*(1-q));
        const py=(1-q)*(380-610*u-w*255+74*Math.cos(8*x+u*6))+
          q*(95-346*v*v+w*172*v+Math.sin(x*5+u)*44);
        c.save();c.translate(px,py);c.rotate(sign*(1.15-v*2.23+u*.12));
        fill(i%5?'#ff954a':'#fff2ac',a*(.45+r*.55));
        c.beginPath();c.ellipse(0,0,1+z*5,3+v*22*q+r*4+hit*4,0,0,TAU);c.fill();c.restore();
      }
    }else{
      for(let j=0;j<(fineLines?5:8);j++){
        stroke(j%2?accent:fg,1.5+hit*2,a*(fineLines?.37-j*.04:.86-j*.09));c.beginPath();
        for(let x=-540;x<=540;x+=8){
          const distance=Math.exp(-Math.pow((x+510-1020*u)/340,2));
          const wave=kind==='thread'?Math.sin(x*.007+u*7+j*.27)*Math.cos(j*Math.PI):Math.sin(x*.012-10*u-j*.22);
          c.lineTo(x,176+wave*(fineLines?21+distance*55:38+distance*174)*(1-.81*q)+j*5);
        }
        c.stroke();
      }
    }
    c.restore();
  }
  const stacked=new Set([...document.querySelectorAll('.stanza[data-entrance="refrain"]')].map(el=>el.id));
  // A refrain already has an oversized second row. When a poster takes its
  // place, keep one unduplicated, time-aligned reading line.
  function readAlong(row,t,fg,font,y){
    const glyphs=[...row.text],size=Math.min(63,780/glyphs.length),step=size*1.12;
    c.save();c.textAlign='center';c.textBaseline='middle';
    c.font='400 '+size+'px '+font+',Xiaolai,sans-serif';
    const opacity=ease((t-row.start)/.22)*ease((row.end-t)/.18);
    for(const [i,ch] of glyphs.entries()){
      const x=540+(i-(glyphs.length-1)/2)*step,range=row.sing[i];
      const amount=range?clamp((t-range[0])/Math.max(.001,range[1]-range[0])):1;
      fill(fg,opacity*(amount===1?1:.53));c.fillText(ch,x,y);
      if(amount>0&&amount<1){
        c.save();c.beginPath();c.rect(x-step/2,y-size,step*amount,size*2);c.clip();fill(fg,opacity);c.fillText(ch,x,y);c.restore();
      }
    }
    c.restore();
  }
  let prefs,cues,links,style,base,poster,last=-1,frame=-1,ready=false;
  function paint(t,force=false){
    last=t;
    if(!ready)return;
    const f=Math.floor(t*30+.00001);
    if(!force&&frame===f)return;
    frame=f;t=f/30;
    const row=cues.find(r=>t>=r.start&&t<r.end);
    const idx=Math.max(0,Math.floor((t-start)*30)),energy=(pulse[idx]||0)/100;
    const previous=beats.findLastIndex(x=>x<=t);
    const beat=previous<0?null:{since:t-beats[previous],len:(beats[previous+1]??(beats[previous]+.5))-beats[previous],index:previous};
    const hit=beat?Math.exp(-beat.since*8):energy;
    const {fg,accent,font,bg}=style??kit.classic[base]??kit.classic.sea;
    const stageY={bloom:855,vinyl:783,strings:875};
    const y=poster?750:stageY[base]??(base==='alloy'?1380:1250);
    const scale=canvas.width/W;
    c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,W,H);
    const visible=!!style||!!row?.choice||links.some(l=>t>=l.begin&&t<l.end);
    canvas.style.visibility=visible?'visible':'hidden';
    area.dataset.title=row?.choice?'yes':'';
    area.dataset.poster=poster?(row?.choice?'duet':'solo'):'';
    canvas.dataset.cue=row?.choice?.name||'';
    canvas.dataset.bridge='';
    if(!visible)return;
    if(poster)field(style,t,energy,hit,trail[Math.min(idx,pulse.length)]);
    else if(style&&!stageY[base]){
      fill(bg,.16+style.drive*.0016*(energy*.6+hit*.4));c.fillRect(0,0,W,H);
      c.globalAlpha=1;
    }
    for(const edge of links)if(t>=edge.begin&&t<edge.end){
      const fineLines=stageY[base]&&['thread','echo'].includes(edge.kind);
      connect(edge,t,y,accent,fg,hit,fineLines);canvas.dataset.bridge=edge.kind;
    }
    if(!row?.choice)return;
    if(stacked.has(row.id))readAlong(row,t,fg,font,poster?1330:stageY[base]?534:base==='alloy'?837:689);
    // Resolve the entrance *on* the accent, with a short lead-in. The main
    // reading line keeps its independent phoneme timing throughout.
    const choice=row.choice;
    const attack=Math.min(.34,(row.at-row.start)*.34,(row.end-row.start)*.18);
    const entrance=row.at-attack,lead=t<entrance;
    if(lead&&(!poster||entrance-row.start<.72||!row.prefix))return;
    const word=lead?row.prefix:row.title;
    const startAt=lead?row.start:entrance;
    const span=(lead?entrance:row.end)-startAt;
    const age=t-startAt;
    if(span<=0||age<0)return;
    const intro=style?.pattern==='moon'?kit.motion.mist:style?.pattern==='stars'?kit.motion.ripple:kit.motion.rush;
    const d=lead?{...intro,drive:Math.min(35,choice.drive),layout:'row',treat:'none'}:choice,weight=d.drive/100;
    const cut={...d,text:word,lineText:row.text,seed:J.sid(row.id+word),dur:span,
      inDur:lead?Math.min(.42,span*.31):Math.min(attack||.2,span*.55),outDur:Math.min(.33,span*.22)};
    const vertical=d.layout==='column'&&[...word].length<=5;
    const size=Math.min(lead?132:poster?305:stageY[base]?175:211,(vertical?(stageY[base]?374:624):767)/[...word].length);
    const sc={bg,fg,accent,accent2:fg,ink:bg,sub:accent,ghostA:accent,ghostB:fg};
    const plan={W,H,fx:{motion:.3+.68*weight,glitch:0},style:{...J.STYLES.noir,schemes:[sc]},fps:30};
    const env=renderer.makeEnv(c,plan,cut,sc,{pass:'main',t,lt:age,ltb:age,scale,allowFilter:true,step:f,energy,beat});
    cut.treatP=J.TREAT[d.treat]?.plan?.(J.rng(cut.seed),cut,plan.style)||{};
    if(stageY[base]&&d.treat==='hardShadow')cut.treatP.d*=base==='vinyl'?.57:.28;
    const s=1+weight*(.058*hit+.039*energy);
    c.save();
    c.translate(540,y);c.scale(s,s);if(d.layout==='tilt')c.rotate(-.15+.03*Math.sin(age*4));c.translate(-540,-y);
    if(d.layout==='stack'){
      c.save();c.strokeStyle=accent;c.lineWidth=2;c.font='400 '+size+'px '+font+',Xiaolai,sans-serif';
      c.textAlign='center';c.textBaseline='middle';
      for(let i=1;i<=4;i++){
        c.globalAlpha=.46*(1-i/5)*ease(age/cut.inDur)*ease((span-age)/cut.outDur);
        c.strokeText(word,540+i*4,y-i*(24+hit*12));
      }
      c.restore();
    }
    J.mainDraw(env,{text:word,font,size,x:540,y,vertical,track:.025,lead:1,color:fg});
    c.restore();
  }
  const matcher=createMatcher(kit,score.profile);
  const arrange=(raw,library)=>kit.resolve(rows,raw,matcher.pickMotion(library?.motion));
  function configure(raw,design,preview,library){
    ({prefs,cues,links}=arrange(raw,library));
    style=prefs.style??kit.style[design];
    poster=!!style&&!Object.hasOwn(kit.classic,style.pattern);
    base=style&&!poster?style.pattern:design;
    if(preview&&canvas.width===W){canvas.width=648;canvas.height=1152;}
    for(const el of [area,header]){
      if(style){
        el.style.fontFamily=style.font+',Xiaolai,sans-serif';
        el.style.setProperty('--ink',style.fg);el.style.setProperty('--accent',style.accent);
        el.style.setProperty('--poster-fg',style.fg);
      }else for(const key of ['font-family','--ink','--accent','--poster-fg'])el.style.removeProperty(key);
    }
    header.dataset.poster=poster?'yes':'';
    header.style.color=style?.fg??'';
    canvas.dataset.style=style?.name||design;
    paint(Math.max(last,0),true);
    return cues;
  }
  stage.artist={kit,matcher,arrange,configure,get cues(){return cues;},get links(){return links;}};
  configure(score.settings,score.design,false);
  const loaded=Promise.all(['StageBlack','StageSong','Xiaolai'].map(name=>document.fonts.load('48px '+name))).then(()=>{
    J.metrics.clear();J.glyphs.clear();ready=true;paint(Math.max(0,last),true);
  });
  tl.fromTo({get seconds(){return 0;},set seconds(t){paint(t);}},
    {seconds:0},{seconds:total,duration:total,immediateRender:false,ease:'none'},0);
  window.addEventListener('hf-seek',e=>{
    last=e.detail.time;
    e.detail.waitUntil?.(loaded.then(()=>paint(last)));
  });
}
