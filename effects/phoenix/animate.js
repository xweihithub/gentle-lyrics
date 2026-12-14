export default function animate({tl,fx,parts,body,word,out}) {
  const at=word.start, u=(out-at)/1.34, t=x=>at+x*u;
  tl.fromTo(body,{opacity:0,y:-120,scale:.38},{opacity:1,y:-159,scale:1.03,duration:u*.26,ease:'back.out(1.8)'},at);
  tl.to(body,{y:-185,duration:.7*u,ease:'sine.inOut'},t(.26));
  tl.to(body,{y:-220,scale:.66,opacity:0,duration:u*.38,ease:'power2.in'},t(.96));
  for(const g of fx) {
    tl.to(g,{y:5,scaleY:.95,duration:u*.12},at);
    tl.to(g,{y:-7,scaleY:1.07,duration:u*.19,ease:'power2.out'},t(.12));
    tl.to(g,{y:0,scaleY:1,duration:u*.4,ease:'sine.inOut'},t(.31));
  }
  for(const p of parts){
    const side=+p.dataset.side, role=p.dataset.role;
    if(role==='spark'){
      const when=t(.24+.12*(+p.dataset.i));
      tl.fromTo(p,{opacity:0,scale:.25,x:-18*side,y:12},{opacity:1,x:0,y:0,scale:1,duration:.2*u},when);
      tl.to(p,{opacity:0,x:side*17,y:35,rotation:72,duration:.48*u},when+.2*u);
    }else{
      tl.fromTo(p,{opacity:0},{opacity:1,duration:u*.07},at);
      if(role==='wing'){
        tl.fromTo(p,{scaleX:side*.7,rotation:side*55},{scaleX:side,rotation:-15*side,duration:u*.22,ease:'sine.inOut',yoyo:true,repeat:4},at);
      }
      if(role==='tail')tl.fromTo(p,{rotation:-18},{rotation:16,duration:u*.34,repeat:2,yoyo:true,ease:'sine.inOut'},at);
      tl.to(p,{opacity:0,duration:u*.17},t(1.17));
    }
  }
}
