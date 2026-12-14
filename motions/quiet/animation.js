export default function animate({tl,glyphs,strong,slot,row,L,intensity=1,sung}) {
 const amp=n=>n*intensity,stretch=n=>1+(n-1)*intensity;
  glyphs(`#${row} .glyph`).forEach((g,k)=>{
   // In karaoke the whole line is already readable at the first syllable.
   if(sung){
    tl.fromTo(g,{y:amp(6)},{y:0,duration:L.d(.44),ease:'power2.out'},L.t(k*.018));
    return;
   }
   tl.fromTo(g,{opacity:0,y:amp(8)},{opacity:1,y:amp(0),duration:L.d(.68),ease:'sine.out'},L.t(.08+k*.018));
   tl.to(g.querySelector('.solid'),{opacity:0,y:amp(-4),duration:L.d(.35),ease:'sine.in'},L.t(4.15));
  });
}
