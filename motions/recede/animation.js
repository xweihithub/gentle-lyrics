export default function animate({tl,glyphs,strong,slot,row,L,intensity=1}) {
 const amp=n=>n*intensity,stretch=n=>1+(n-1)*intensity;
  glyphs(`#${row} .glyph`).forEach((g,k)=>{
   tl.fromTo(g,{opacity:0,y:amp(6)},{opacity:1,y:amp(0),duration:L.d(.55),ease:'sine.out'},L.t(.06+k*.018));
  });
  tl.fromTo(`#${row}-verse`,{scale:stretch(1),y:amp(0),opacity:1},{scale:stretch(.28),y:amp(-142),opacity:0,duration:L.d(1.65),ease:'power2.in'},L.t(2.85));
}
