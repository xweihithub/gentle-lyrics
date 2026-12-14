export default function animate({tl,glyphs,strong,row,intensity=1}) {
 // R mirrors manifest.referenceDuration; the runtime maps template time linearly onto the line.
 const R=4.6,el=document.getElementById(row),at=+el.dataset.start,len=+el.dataset.duration,k=R/len;
 const verse=document.getElementById(`${row}-verse`);
 const sing=JSON.parse(verse.dataset.sing||'[]'),beat=verse.dataset.singBeat==='true';
 const fade=at+len-.42,p=T=>(Math.min(fade,Math.max(at,T))-at)*k,d=s=>s*k,amp=n=>n*intensity;
 const list=glyphs(`#${row} .glyph`),lead=list.find(strong),leadAt=lead&&sing[+lead.dataset.i]?.[0];
 list.forEach((g,i)=>{
  const solid=g.querySelector('.solid'),sung=g.querySelector('.sung'),sweep=document.getElementById(`${row}-sweep-${i}`);
  const layers=[solid,sung],[s,e]=sing[i]??[at+.12+i*.03,at+.4+i*.03];
  tl.fromTo(g,{opacity:0,y:amp(8)},{opacity:1,y:0,duration:d(.6),ease:'sine.out'},p(at+.02+i*.02));
  tl.fromTo(solid,{opacity:.4},{opacity:.4,duration:d(.6)},0);
  const sweepFor=Math.min(.9,Math.max(beat?.24:.14,e-s),fade-s);
  tl.fromTo(sweep,{attr:{width:0}},{attr:{width:+sung.dataset.width},duration:d(Math.max(.05,sweepFor)),ease:beat?'power2.out':'sine.inOut'},p(s));
  if(beat) tl.fromTo(g,{scale:1+amp(.12)},{scale:1,duration:d(.42),ease:'sine.out',immediateRender:false},p(s));
  if(strong(g)){
   const ring=g.querySelector('.ghost-far');
   tl.fromTo(ring,{opacity:0,scale:1},{opacity:.3*intensity,scale:1.05,duration:d(.14),ease:'sine.out'},p(s));
   tl.to(ring,{opacity:0,scale:1.18,duration:d(.6),ease:'sine.out'},p(s+.14));
   if(Number.isFinite(leadAt)) tl.fromTo(layers,{y:0},{y:amp(-5),duration:d(.5),ease:'sine.out',immediateRender:false},p(leadAt));
  }
  tl.to(layers,{opacity:0,duration:d(.35),ease:'sine.in'},p(fade));
 });
}
