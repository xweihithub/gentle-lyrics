export default function animate({tl,fx,parts,sing,start,out}) {
  // Notes move along the phrase, driven by the actual syllables, including pickup notes.
  fx.forEach((g,k)=>{
    const t=Math.max(start,Math.min(sing[k][0],out-.12)), d=Math.min(.34,out-t);
    tl.to(g,{y:-10,rotation:k%2?3:-3,scaleY:1.08,duration:d*.36,ease:'power2.out'},t);
    tl.to(g,{y:0,rotation:0,scaleY:1,duration:d*.64,ease:'sine.inOut'},t+d*.36);
  });
  parts.forEach((p,k)=>{
    const index=Math.round((sing.length-1)*(.2+.3*k)), side=k-1;
    const at=Math.max(start,Math.min(sing[index][0],out-.32)), d=Math.min(1.03,out-at);
    const x=sing.length>2?(index-(sing.length-1)/2)*140:side*62;
    tl.fromTo(p,{x:x-16,y:-92,scale:.55,rotation:-22,opacity:0},
      {x,y:-154,scale:1.25,rotation:8,opacity:1,duration:d*.29,ease:'back.out(1.6)'},at);
    tl.to(p,{x:x+26,y:-171,rotation:18*side,duration:d*.4,ease:'sine.inOut'},at+d*.29);
    tl.to(p,{x:x+35,y:-202,scale:.67,rotation:22,opacity:0,duration:d*.31,ease:'power2.in'},at+d*.69);
  });
}
