export default function animate({tl,fx,parts,body,word,out}) {
  const at=word.start,u=Math.min(1,(out-at)/1.3);
  tl.fromTo(body,{y:-42,rotation:-26,scale:.4},{y:-91,rotation:7,scale:1.23,duration:u*.29,ease:'back.out(2)'},at);
  tl.to(body,{y:-85,rotation:-5,scale:1.08,duration:u*.32,ease:'sine.inOut'},at+u*.29);
  tl.to(body,{y:-105,rotation:12,scale:.6,duration:u*.31,ease:'power2.in'},out-u*.31);
  for(const p of parts){
    const role=p.dataset.role, start=at+(role==='spark'?.2:0)*u;
    tl.fromTo(p,{opacity:0},{opacity:1,duration:.13*u},start);
    if(role==='spark')tl.fromTo(p,{scale:0,rotation:-40},{scale:1.6,rotation:40,duration:.31*u,repeat:2,yoyo:true,ease:'sine.inOut'},start);
    if(role==='face')tl.to(p,{scaleY:.1,duration:.085*u,repeat:1,yoyo:true},at+.54*u);
    tl.to(p,{opacity:0,duration:.19*u,ease:'sine.in'},out-.19*u);
  }
  fx.forEach(g=>{
    tl.to(g,{y:-6,scale:1.06,duration:.22*u,ease:'power2.out'},at);
    tl.to(g,{y:0,scale:1,duration:.34*u,ease:'sine.inOut'},at+.22*u);
  });
}
