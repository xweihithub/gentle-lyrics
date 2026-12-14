export default function animate({tl,glyphs,strong,slot,row,L,intensity=1}) {
 const amp=n=>n*intensity,stretch=n=>1+(n-1)*intensity;
  const line=glyphs(`#${row} .glyph`),first=line.findIndex(strong),last=line.findLastIndex(strong);
  const before=line.slice(0,first),hero=line.slice(first,last+1),after=line.slice(last+1);
  const home=k=>420+(k-(line.length-1)/2)*84;
  const S=Math.min(2.3,780/(hero.length*87.36)),heroY=-20*S-(after.length?45+28*S:0),rowY=heroY-60-52*S;
  const st=Math.min(.18,.45/(hero.length-1)),fall=j=>1.2+j*st,land=hero.length-1;
  before.forEach((g,r)=>{
   const x=slot(r,before.length,84)-home(r);
   tl.fromTo(g,{opacity:0,x,y:rowY-40,scaleX:.9,scaleY:1.16,filter:'blur(3px)'},{opacity:1,x,y:rowY,scaleX:1,scaleY:1,filter:'blur(0px)',duration:L.d(.5),ease:'power3.out'},L.t(.14+r*.06));
   tl.to(g,{y:rowY+18,scaleX:1.03,scaleY:.94,duration:L.d(.22),ease:'power2.in'},L.t(2.55));
   tl.to(g,{y:rowY-10,scaleX:.98,scaleY:1.04,duration:L.d(.2),ease:'power2.out'},L.t(2.77));
   tl.to(g,{y:rowY,scaleX:1,scaleY:1,duration:L.d(.4),ease:'sine.inOut'},L.t(2.97));
  });
  hero.forEach((g,j)=>{
   const k=first+j,x=slot(j,hero.length,87.36*S)-home(k),at=fall(j),hit=at+.3;
   tl.fromTo(g,{opacity:0},{opacity:1,duration:L.d(.08),ease:'none'},L.t(at));
   tl.fromTo(g,{x,y:heroY-380,rotation:j%2?7:-7,scaleX:.82*S,scaleY:1.28*S,filter:'blur(3px)'},{x,y:heroY-3.5*S,rotation:0,scaleX:.92*S,scaleY:1.12*S,filter:'blur(0px)',duration:L.d(.3),ease:'power3.in'},L.t(at));
   tl.to(g,{y:heroY+9.4*S,scaleX:1.26*S,scaleY:.68*S,duration:L.d(.06),ease:'power2.out'},L.t(hit));
   tl.to(g,{y:heroY-6.5*S,scaleX:.95*S,scaleY:1.05*S,duration:L.d(.18),ease:'power2.out'},L.t(hit+.06));
   tl.to(g,{y:heroY+2.94*S,scaleX:1.08*S,scaleY:.9*S,duration:L.d(.14),ease:'power2.in'},L.t(hit+.24));
   tl.to(g,{y:heroY,scaleX:S,scaleY:S,duration:L.d(.22),ease:'sine.out'},L.t(hit+.38));
   tl.to(g,{y:heroY+2.94*S,scaleX:1.05*S,scaleY:.9*S,duration:L.d(.22),ease:'power2.in'},L.t(2.55));
   tl.to(g,{y:heroY-14,scaleX:.97*S,scaleY:1.06*S,duration:L.d(.2),ease:'power2.out'},L.t(2.77));
   tl.to(g,{y:heroY,scaleX:S,scaleY:S,duration:L.d(.4),ease:'sine.inOut'},L.t(2.97));
   tl.fromTo(g.querySelector('.ghost-far'),{opacity:.4,y:-32},{opacity:0,y:0,duration:L.d(.3),ease:'power3.in'},L.t(at));
   const ring=g.querySelector('.ghost:not(.ghost-far)');
   tl.fromTo(ring,{opacity:0,scaleX:1,scaleY:1},{opacity:.6,scaleX:1.05,scaleY:1.05,duration:L.d(.03),ease:'none'},L.t(hit));
   tl.to(ring,{opacity:0,scaleX:1.5,scaleY:1.5,duration:L.d(.42),ease:'power2.out'},L.t(hit+.03));
   tl.to(g.querySelector('.solid'),{opacity:0,duration:L.d(.24),ease:'power2.in'},L.t(4.04));
  });
  after.forEach((g,r)=>{
   const x=slot(r,after.length,84)-home(last+1+r);
   tl.fromTo(g,{opacity:0,x,y:30},{opacity:1,x,y:0,duration:L.d(.4),ease:'power2.out'},L.t(fall(land)+.6+r*.05));
  });
  [...before,...after].forEach((g,r)=>tl.to(g.querySelector('.solid'),{opacity:0,y:-17,filter:'blur(2px)',duration:L.d(.3),ease:'sine.in'},L.t(3.8+r*.02)));
  [...new Set([0,land])].forEach(j=>[[7,4],[-6,-3],[3,2],[0,0]].forEach(([x,y],s)=>tl.to(`#${row}-verse`,{x,y,duration:L.d(1/30),ease:'none'},L.t(fall(j)+.3+s/30))));
  tl.fromTo(`#${row}-warp`,{attr:{scale:24}},{attr:{scale:0},duration:L.d(.9),ease:'power2.out'},L.t(.14));
  tl.to(`#${row}-warp`,{attr:{scale:16},duration:L.d(.04),ease:'power2.out'},L.t(fall(0)+.3));
  tl.to(`#${row}-warp`,{attr:{scale:0},duration:L.d(.4),ease:'power2.out'},L.t(fall(0)+.34));
  tl.fromTo(`#${row}-noise`,{attr:{baseFrequency:'.013 .019'}},{attr:{baseFrequency:'.022 .013'},duration:L.d(4.25),ease:'sine.inOut'},L.t(0));
  const flourish=+document.getElementById(`${row}-flourish`).dataset.length,fx=420-(home(first)+home(last)-4)/2,fy=heroY-19.4+29.4*S+166+14-194.5;
  tl.fromTo(`#${row}-flourish`,{x:fx,y:fy,scaleX:S,scaleY:1.5,strokeDasharray:flourish,strokeDashoffset:flourish},{x:fx,y:fy,scaleX:S,scaleY:1.5,strokeDashoffset:0,duration:L.d(.22),ease:'power3.out'},L.t(fall(land)+.3));
  tl.to(`#${row}-flourish`,{opacity:0,duration:L.d(.29),ease:'sine.in'},L.t(3.9));
}
