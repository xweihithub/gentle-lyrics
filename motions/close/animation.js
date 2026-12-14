export default function animate({tl,glyphs,strong,slot,row,L,intensity=1,params={}}) {
 const amp=n=>n*intensity,stretch=n=>1+(n-1)*intensity;
  const line=glyphs(`#${row} .glyph`);
  // Explicit controls focus the movement on the selected phrase. Old configurations
  // retain their original choreography below, including all original timings.
  if (params.closeSpread !== undefined || params.closeSqueeze !== undefined) {
    const spread = params.closeSpread ?? 0;
    const squeeze = params.closeSqueeze ?? 0;
    const focus = line.map((g, i) => strong(g) ? i : -1).filter(i => i >= 0);
    const center = focus.reduce((sum, i) => sum + i, 0) / Math.max(1, focus.length);
    const travel = 80 * intensity + 100 * spread;
    const compression = .22 * squeeze;
    line.forEach((g, k) => {
      const emphasized = strong(g);
      const direction = k < center ? -1 : k > center ? 1 : 0;
      const entry = emphasized ? .06 : .78;
      tl.fromTo(g, {
        opacity: 0, x: emphasized ? direction * travel : 0, y: 0,
        rotation: 0, scaleX: 1, scaleY: 1,
      }, {
        opacity: 1, x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1,
        duration: L.d(emphasized ? .86 : .42), ease: 'power2.out',
      }, L.t(entry));
      if (emphasized) {
        const inward = (center - k) * 84 * compression;
        tl.to(g, {
          x: inward, scaleX: 1 - (.14 * intensity + .12 * squeeze),
          scaleY: 1 + .15 * intensity + .10 * squeeze,
          y: -5 * intensity, duration: L.d(.32), ease: 'power2.inOut',
        }, L.t(1.24));
        // Hold the grasp for half a second, then release only part of the compression.
        tl.to(g, {
          x: inward * .45, scaleX: 1 - .11 * squeeze, scaleY: 1,
          y: 0, duration: L.d(.40), ease: 'sine.inOut',
        }, L.t(2.08));
      }
      tl.to(g.querySelector('.solid'), {
        opacity: 0, y: 12, duration: L.d(.25), ease: 'sine.in',
      }, L.t(3.03));
    });
    return;
  }
  line.forEach((g,k)=>{
   const left=k<line.length/2,entry=left?0:.08;
   tl.fromTo(g,{opacity:0,x:amp(left?-80:80),y:amp(16),rotation:amp(left?-6:6),scaleX:stretch(1.12),scaleY:stretch(.9)},{opacity:1,x:amp(left?7:-7),y:amp(0),rotation:amp(0),scaleX:stretch(.90),scaleY:stretch(1.08),duration:L.d(.65),ease:'power2.out'},L.t(entry));
   tl.to(g,{x:amp(0),scaleX:stretch(1),scaleY:stretch(1),duration:L.d(.40),ease:'sine.inOut'},L.t(entry+.65));
   if(strong(g)){
    tl.to(g,{y:amp(-15),scaleY:stretch(1.24),scaleX:stretch(.86),duration:L.d(.36),ease:'sine.inOut'},L.t(1.33));
    tl.to(g,{y:amp(0),scaleY:stretch(1),scaleX:stretch(1),duration:L.d(.44),ease:'sine.inOut'},L.t(1.69));
   }
   tl.to(g.querySelector('.solid'),{opacity:0,y:amp(20),scaleY:stretch(.80),filter:'blur(2px)',duration:L.d(.25),ease:'sine.in'},L.t(3.03));
  });
}
