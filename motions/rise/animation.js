export default function animate({tl,glyphs,strong,slot,row,L,intensity=1}) {
 const amp=n=>n*intensity,stretch=n=>1+(n-1)*intensity;
  glyphs(`#${row} .glyph`).forEach((g,k)=>{
   const entry=k*.065;
   tl.fromTo(g,{opacity:0,x:amp(-18),y:amp(43),rotation:amp(-9),scale:stretch(.85)},{opacity:1,x:amp(0),y:amp(0),rotation:amp(0),scale:stretch(1),duration:L.d(.62),ease:'sine.out'},L.t(entry));
   const near=g.querySelector('.ghost:not(.ghost-far)'),far=g.querySelector('.ghost-far');
   tl.fromTo(near,{opacity:0,x:amp(-12),y:amp(29)},{opacity:.58,x:amp(-6),y:amp(14),duration:L.d(.25),ease:'sine.out'},L.t(entry+.11));
   tl.to(near,{opacity:0,x:amp(0),y:amp(0),duration:L.d(.45),ease:'sine.in'},L.t(entry+.36));
   tl.fromTo(far,{opacity:0,x:amp(-22),y:amp(46)},{opacity:.34,x:amp(-15),y:amp(30),duration:L.d(.25),ease:'sine.out'},L.t(entry+.17));
   tl.to(far,{opacity:0,x:amp(-4),y:amp(8),duration:L.d(.49),ease:'sine.in'},L.t(entry+.42));
   const lift=1.17+k*.075;
   tl.to(g,{y:amp(strong(g)?-38:-27),rotation:amp(3),scaleY:stretch(1.12),scaleX:stretch(.96),duration:L.d(.35),ease:'sine.inOut'},L.t(lift));
   tl.to(g,{y:amp(strong(g)?-9:0),rotation:amp(0),scaleY:stretch(1),scaleX:stretch(1),duration:L.d(.47),ease:'sine.inOut'},L.t(lift+.35));
   tl.to(g.querySelector('.solid'),{opacity:0,y:amp(-22),scaleY:stretch(1.16),filter:'blur(2px)',duration:L.d(.35),ease:'sine.in'},L.t(2.94));
  });
}
