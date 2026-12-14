export default function animate({tl,glyphs,strong,slot,row,L,intensity=1}) {
 const amp=n=>n*intensity,stretch=n=>1+(n-1)*intensity;
  glyphs(`#${row} .glyph`).forEach((g,k)=>{
   tl.fromTo(g,{opacity:0,y:amp(5),scaleX:stretch(1),scaleY:stretch(1)},{opacity:1,y:amp(0),duration:L.d(.45),ease:'sine.out'},L.t(.06+k*.018));
   if(strong(g)){
    [1.35,2.55].forEach(at=>{
     tl.to(g,{y:amp(2),scaleX:stretch(1.02),scaleY:stretch(.93),duration:L.d(.1),ease:'power1.in'},L.t(at));
     tl.to(g,{y:amp(-13),scaleX:stretch(.97),scaleY:stretch(1.23),duration:L.d(.12),ease:'power2.out'},L.t(at+.1));
     tl.to(g,{y:amp(-2),scaleX:stretch(1),scaleY:stretch(1.02),duration:L.d(.17),ease:'sine.inOut'},L.t(at+.22));
     tl.to(g,{y:amp(-8),scaleX:stretch(.99),scaleY:stretch(1.13),duration:L.d(.11),ease:'power2.out'},L.t(at+.39));
     tl.to(g,{y:amp(0),scaleX:stretch(1),scaleY:stretch(1),duration:L.d(.3),ease:'sine.out'},L.t(at+.5));
     const echo=g.querySelector('.ghost:not(.ghost-far)');
     tl.fromTo(echo,{opacity:0,scale:stretch(1)},{opacity:.28,scale:stretch(1.04),duration:L.d(.1),ease:'none'},L.t(at+.1));
     tl.to(echo,{opacity:0,scale:stretch(1.2),duration:L.d(.4),ease:'sine.out'},L.t(at+.2));
    });
   }
   tl.to(g.querySelector('.solid'),{opacity:0,duration:L.d(.32),ease:'sine.in'},L.t(4.18));
  });
}
