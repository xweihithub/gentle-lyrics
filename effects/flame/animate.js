export default function animate({tl,fx,body,parts,word,out}) {
  const at=word.start,d=Math.min(1.46,out-at);
  tl.fromTo(body,{y:-25,scale:.34},{y:-65,scale:1.14,duration:d*.22,ease:'back.out(2)'},at);
  tl.to(body,{scaleY:1.3,scaleX:.97,y:-80,duration:d*.15,repeat:3,yoyo:true,ease:'sine.inOut'},at+d*.22);
  tl.to(body,{y:-91,scale:.51,duration:d*.18,ease:'sine.in'},at+d*.82);
  for(const p of parts) {
    tl.fromTo(p,{opacity:0},{opacity:1,duration:d*.11},at);
    if(p.dataset.role==='spark')tl.to(p,{y:-18,duration:d*.29,yoyo:true,repeat:1},at+d*.12);
    tl.to(p,{opacity:0,duration:d*.15},at+d*.85);
  }
  for(const g of fx){
    tl.to(g,{scaleY:1.08,y:-5,duration:d*.2},at);
    tl.to(g,{scaleY:1,y:0,duration:d*.38,ease:'sine.inOut'},at+d*.2);
  }
}
