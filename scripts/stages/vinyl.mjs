// A 33 1/3 rpm disc under a stationary lamp. The stylus is the intersection
// of two circles (fixed pivot distance, shrinking groove radius).
export function vinyl({c,W,H,tau,rnd,list,grad,glow,dot,total}){
  const {sin,cos,PI,atan2,hypot,acos}=Math;
  const grooves=list(169,i=>[228+i*2.18,rnd(.045,.26),rnd(.6,1.56)]);
  const flecks=list(185,i=>[rnd(0,tau),rnd(246,592),rnd(.45,1.6)]);
  const silver=['#504539','#f0b980','#ffefd9','#85664a','#322b29','#967b68','#ffdbb9','#6b5948'];
  function ring(x,y,r,col,w=1,a=0,b=tau){
    c.beginPath();c.arc(x,y,r,a,b);c.lineWidth=w;c.strokeStyle=col;c.stroke();
  }
  function cone(offset,stops){
    const g=c.createConicGradient(offset,0,0);
    return grad(g,stops);
  }
  function metal(x,y,r){
    c.save();c.translate(x,y);
    dot(0,0,r+2,'#1d1818');dot(0,0,r,cone(.2,silver.concat(silver[0])));
    ring(0,0,r*.79,'#3d251abb',1.6);ring(0,0,r*.9,'#ffecd652',1.4);
    c.restore();
  }
  function arm(px,py,tx,ty,shadow){
    const a=atan2(ty-py,tx-px);
    c.save();c.translate(px,py);c.rotate(a);
    const bar=(x,y,w,h,col,r=2)=>{
      c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill();
    };
    bar(-178,-12,748,24,shadow?'#100b08':grad(c.createLinearGradient(0,-12,0,12),silver));
    bar(-135,-37,90,74,shadow?'#100b08':grad(c.createLinearGradient(0,-37,0,37),['#150d0b','#71635a','#2d2b2b','#0a0808']));
    for(let k=0;k<14;k++)bar(-119+k*4,-36,1,72,shadow?'#100b08':'#dccaba66');
    if(shadow)dot(0,0,68,'#100b08');
    else{
      metal(0,0,68);dot(0,0,51,'#17171a');metal(0,0,41);metal(0,0,12);
      bar(77,-18,44,36,grad(c.createLinearGradient(0,-18,0,18),silver));
      bar(134,-13,4,26,'#a76932');
    }
    c.translate(640,0);c.rotate(.26);
    bar(-111,-16,63,32,shadow?'#100b08':grad(c.createLinearGradient(0,-16,0,16),silver));
    bar(-74,-28,91,56,shadow?'#100b08':'#ab3d15',6);
    bar(-82,-22,94,44,shadow?'#100b08':'#221b1a',5);
    if(!shadow){
      bar(-81,-21,91,3,'#a58868');
      for(let i=0;i<4;i++)bar(-40+i*11,-13,5,26,'#0c090a');
      metal(-61,-10,6);metal(-61,10,6);
      bar(-66,18,10,86,grad(c.createLinearGradient(-66,0,-56,0),silver));
      bar(-75,91,28,17,'#151110',4);
      dot(-15,0,4,'#ffb674');
    }
    c.restore();
  }
  return ({t,audio,treble,bass,lift,solo,palette})=>{
    const time=t*tau/1.8;
    c.fillStyle=palette?.bg??'#261817';c.fillRect(0,0,W,H);
    glow(1039,1012,1174,981,'#c45321',.75+.16*bass);
    glow(30,1137,772,960,'#ff9641',.55);
    glow(947,-60,640,553,'#b45122',.75);
    // Raking light across the console and the stepped trim of the deck.
    c.save();c.transform(1,-.22,.22,1,483,0);
    for(let i=0;i<6;i++){
      const top=-124-i*112+36*sin(t*.36);
      c.fillStyle=grad(c.createLinearGradient(0,top,0,top+86),['#ffbf6100','#ffb24c3c','#ffeabc12','#ffe8c400']);
      c.fillRect(0,top,950,86);
    }
    c.restore();
    c.save();c.translate(337,1636-139*solo);c.rotate(-.095+.027*sin(t*.23));
    const plate=grad(c.createLinearGradient(-100,-730,430,327),['#ffb069','#ad461d','#ca6e39','#773117','#361d19']);
    c.fillStyle=plate;c.fillRect(-640,-677,1600,1470);
    c.fillStyle='#ffd795';c.fillRect(-640,-677,1600,3);
    for(let i=0;i<88;i++){
      c.fillStyle=i%3?'#5c1c1113':'#ffb98628';
      c.fillRect(-600,-668+i*12.7,1400,2+sin(i)*1.8);
    }
    dot(7,20,647,'#301511c2');dot(0,0,642,'#151215');ring(0,0,637,'#d7b596',4);
    ring(0,0,628,cone(-.23,silver.concat(silver[0])),10);
    ring(0,0,614,'#191919',12);
    c.save();c.rotate(time);
    for(let i=0;i<188;i++){
      c.rotate(tau/188);c.fillStyle='#d8c0a2';c.fillRect(610,0,7,8);
    }
    c.restore();
    const shine=angle=>cone(angle,[
      [0,'#121318'],[.047,'#181919'],[.115,'#504a44'],[.14,'#9c8973'],[.154,'#6f6661'],[.175,'#383637'],
      [.23,'#181819'],[.35,'#0c0b0f'],[.426,'#292327'],[.5,'#121318'],
      [.556,'#1c1d23'],[.61,'#614534'],[.631,'#af8461'],[.64,'#f3d0a2'],[.666,'#624f40'],
      [.707,'#242225'],[.79,'#0c0b0d'],[.85,'#212128'],[.912,'#121116'],[1,'#121318']]);
    dot(0,0,605,shine(-.26+.047*sin(time)+.045*treble));
    for(const [r,alpha,w] of grooves)ring(0,0,r,'rgba(4,4,9,'+alpha+')',w);
    for(const r of [228,278,335,387,450,511,560,597]){
      ring(0,0,r,'#0308108f',5);ring(0,0,r+.7,'#fbe6c558',1.7);
    }
    c.save();c.rotate(time);
    for(const [a,r,w] of flecks)dot(cos(a)*r,sin(a)*r,w,'#ffedd64d');
    // Two-colour printed label, eclipsed sun and concentric arches.
    dot(0,0,209,'#e5592c');ring(0,0,206,'#f48743',4);
    c.beginPath();c.arc(0,0,205,0,tau);c.clip();
    dot(28,-112,117,'#ffc562');dot(72,-118,95,'#b83522');
    c.fillStyle='#381c23';c.fillRect(-216,9,432,212);
    for(let i=0;i<16;i++)ring(-96,142,29+i*10.8,i%3===1?'#f58241':'#ffd98c',4,PI,2*PI);
    for(let i=0;i<9;i++)ring(131,12,24+i*11,'#ec6232',6,0,PI);
    ring(0,0,182,'#fbd578b5',1.8);
    dot(0,0,47,'#f4cb91');dot(0,0,23,'#311b1a');
    c.restore();metal(0,0,16);
    // The cantilever stays planted while the label revolves under it.
    const px=668,py=-461,d=hypot(px,py),r=574-342*t/total;
    const theta=atan2(py,px)+acos((d*d+r*r-640*640)/(2*d*r));
    const x=cos(theta)*r,y=sin(theta)*r;
    glow(x,y,114,114,'#ffaa54',audio*.39);
    c.save();c.globalAlpha=.52;c.translate(14,21);arm(px,py,x,y,true);c.restore();
    arm(px,py,x,y,false);
    glow(x+1,y-11,31,26,'#ff6a2a',.42+treble*.55);
    c.restore();
    glow(1070,1124,416,639,'#ffb268',.12+.13*lift+.08*treble);
  };
}
