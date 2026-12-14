export default function animate({tl,glyphs,strong,slot,row,L,intensity=1}) {
 const amp=n=>n*intensity,stretch=n=>1+(n-1)*intensity;
  glyphs(`#${row} .glyph`).forEach((g,k)=>{
   const at=2.9+k*.035;
   tl.fromTo(g,{opacity:0,y:amp(10)},{opacity:1,y:amp(0),duration:L.d(.5),ease:'power2.out'},L.t(.06+k*.025));
   tl.to(g.querySelector('.solid'),{opacity:0,duration:L.d(.12),ease:'none'},L.t(at));
   for(let j=0;j<35;j++){
    const part=`#${row}-fragment-${k}-${j}`,seed=(k*41+j*17)%97,delay=(j%5)*.018;
    tl.fromTo(part,{opacity:0,x:amp(0),y:amp(0),rotation:amp(0),scale:stretch(1)},{opacity:1,duration:L.d(.07),ease:'none'},L.t(at+delay));
    tl.fromTo(part,{x:amp(0),y:amp(0),rotation:amp(0),scale:stretch(1)},{x:amp(42+seed*.83),y:amp(-24-(seed%53)*1.6),rotation:amp(-14+(seed%29)),scale:stretch(.24),duration:L.d(1.05),ease:'power1.inOut'},L.t(at+delay));
    tl.to(part,{opacity:0,duration:L.d(.52),ease:'sine.in'},L.t(at+delay+.53));
   }
  });
}
