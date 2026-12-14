export default function animate({tl,fx,parts,word,out,negated}) {
  const at=word.start, d=Math.min(1.15,out-at);
  fx.forEach((g,k)=>{
    const sign=k%2?-1:1;
    tl.fromTo(g,{x:0,rotation:0},{x:3*sign,rotation:3*sign,duration:d*.065,ease:'sine.inOut'},at);
    tl.to(g,{x:-3*sign,rotation:-3*sign,duration:d*.095,ease:'sine.inOut',repeat:negated?2:5,yoyo:true},at+d*.065);
    tl.to(g,{x:0,rotation:0,duration:d*.2,ease:'back.out(1.7)'},at+(negated?.35:.635)*d);
  });
  parts.forEach(p=>{
    const tick=p.dataset.role==='tick';
    tl.fromTo(p,{opacity:0,x:0,y:-32,scale:.4},{opacity:1,x:tick?-24:16,y:-80,scale:1.31,duration:d*.25,ease:'back.out(2.1)'},at);
    tl.to(p,{x:tick?-30:24,rotation:tick?-6:14,y:-57,duration:d*.47,ease:'sine.inOut'},at+.25*d);
    tl.to(p,{y:-43,scale:.5,opacity:0,duration:d*.28,ease:'sine.in'},at+.72*d);
  });
}
