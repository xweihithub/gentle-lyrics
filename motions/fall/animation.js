export default function animate({tl,glyphs,strong,slot,row,L,intensity=1}) {
 const amp=n=>n*intensity,stretch=n=>1+(n-1)*intensity;
  glyphs(`#${row} .glyph`).forEach((g,k)=>{
   const at=2.65+k*.055;
   tl.fromTo(g,{opacity:0,y:amp(-14),scaleX:stretch(1),scaleY:stretch(.96)},{opacity:1,y:amp(0),scaleX:stretch(1),scaleY:stretch(1),duration:L.d(.65),ease:'sine.out'},L.t(.06+k*.025));
   tl.to(g,{y:amp(6),scaleY:stretch(1.06),duration:L.d(.2),ease:'sine.inOut'},L.t(at));
   tl.to(g,{y:amp(112),scaleX:stretch(.92),scaleY:stretch(1.3),rotation:amp(k%2?-2:2),duration:L.d(.95),ease:'power2.in'},L.t(at+.2));
   tl.to(g.querySelector('.solid'),{opacity:0,duration:L.d(.34),ease:'sine.in'},L.t(at+.81));
   const echo=g.querySelector('.ghost:not(.ghost-far)');
   tl.fromTo(echo,{opacity:0,y:amp(-18)},{opacity:.24,y:amp(-30),duration:L.d(.16),ease:'none'},L.t(at+.35));
   tl.to(echo,{opacity:0,y:amp(-44),duration:L.d(.45),ease:'sine.in'},L.t(at+.51));
  });
}
