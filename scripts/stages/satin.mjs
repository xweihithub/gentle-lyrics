// Draped surfaces. The longitudinal threads follow the same parametric
// surface as the specular bands, including the folds that turn underneath.
export function satin({c,W,H,tau,rnd,grad,glow,list,path,dot,grain,clamp,ease}){
  const {cos,sin,PI,pow}=Math;
  const dust=list(115,()=>[rnd(),rnd(),rnd(0,6),rnd(.6,2.9)]);
  const colors=[
    [0,'#330016'],[.09,'#ac0924'],[.18,'#ff553c'],[.23,'#ffbb94'],[.265,'#fff1d9'],
    [.31,'#fa9877'],[.4,'#d72e2c'],[.57,'#730319'],[.63,'#36021c'],[.72,'#180214'],
    [.86,'#72011a'],[.956,'#e62c32'],[.992,'#ffc0a3'],[1,'#ffebe0']
  ];
  const cool=[[0,'#f36c53'],[.06,'#9b0b21'],[.23,'#5e0012'],[.38,'#170313'],[.6,'#390215'],[.76,'#9c122e'],[.94,'#f36149'],[1,'#ffead0']];
  function fabric(y,depth,angle,phase,t,lean,under){
    c.save();c.translate(540,y);c.rotate(angle);
    const point=(x,v)=>{
      const u=x/940, twist=u*2.65+phase+t*.42;
      const wave=sin(u*2.48+phase+t*.75);
      const billow=sin(u*3.31+phase-t*.35);
      const w=depth*(.8+.41*cos(twist))*(v-.5);
      return [x+160*(v-.5)*cos(twist)+55*sin(v*PI)*wave,
        176*wave+88*billow+lean*u*u+ w*(.92+.27*sin(twist-.6))+63*sin(v*PI*1.6)*billow];
    };
    // Sections overlap by one pixel so no dark seams are introduced by AA.
    const palette=under?cool:colors;
    const step=c.canvas.width<W?18:8;
    for(let x=-1080;x<1080;x+=step){
      const a=point(x,0),b=point(x,1);
      const bias=.205*sin(x*.004+t*.68+phase)+.12*sin(x*.007-t*.4);
      const g=c.createLinearGradient(...a,...b);
      for(const [v,col] of palette)g.addColorStop(clamp(v+sin(PI*v)*bias),col);
      // Use the local tangent of the fabric to follow the woven highlights.
      c.save();c.beginPath();
      for(const v of [0,.25,.5,.75,1])c.lineTo(...point(x,v));
      for(const v of [1,.75,.5,.25,0]){
        const [px,py]=point(x+step,v); c.lineTo(px+1.25,py);
      }
      c.closePath();c.fillStyle=g;c.fill();c.restore();
    }
    for(let j=0;j<=90;j+=c.canvas.width<W?5:2){
      const v=j/90;
      const pts=list(95,i=>point(i*22-1034,v));
      path(pts,null,j===90?'#fff3dacc':j%4===0?'#ffdeba25':'#40021929',j===90?1.9:.92,false);
    }
    for(let i=0;i<3;i++){
      const pts=list(95,j=>point(j*22-1034,1.03+i*.026));
      path(pts,null,i===0?'#ffceb5ab':'#ffc59e51',i===0?1.6:.86,false);
    }
    c.restore();
  }
  return ({t,drive,audio,lift,solo,enter,hit,q,index})=>{
    const u=t*.53+drive*.59,wave=sin(u*.71);
    c.fillStyle=grad(c.createLinearGradient(80,0,920,H),['#980927','#420418','#18030f','#41011a','#a10324']);
    c.fillRect(0,0,W,H);
    glow(1160,745+wave*278,959,790,'#e42529',.64);
    glow(35,1395-127*wave,720,803,'#ff2804',.48);
    const h=110*wave+95*lift-178*solo;
    fabric(148-h*.4,619,.46+.17*sin(.28*u),2.7,u,-60,true);
    fabric(-75-h*.42,548,.52+.24*sin(.42*u),2.9,u,85,false);
    fabric(1405-h,585,-.56-.26*cos(.53*u),0,u,5,true);
    fabric(1660-h,709,-.68+.23*cos(.35*u),1.12,u,60,false);
    fabric(2024-h,771,.41+.18*sin(.39*u),3.48,u*.9,-180,false);
    c.fillStyle=grad(c.createLinearGradient(0,0,0,H),['#32001000',[.29,'#250513b8'],[.43,'#210311ef'],[.52,'#380316bd'],[.75,'#55011a00'],'#00000000']);
    c.fillRect(0,0,W,H);
    for(const [x,y,p,r] of dust){
      const px=W*((x+t*.013)%1),py=H*((y+10-t*.009)%1)+33*sin(u+p);
      c.globalAlpha=(.36+.35*sin(p+u*2))*(.33+audio*.6);
      dot(px,py,r,'#ffe2a8');
    }
    c.globalAlpha=1;
    // Glints travel the length of a fine gold orbit.
    const x=778+sin(u*.91)*68,y=1320-h*.49+128*cos(u*.67);
    c.save();c.translate(x,y);c.rotate(-.73+.21*sin(u*.48));
    c.strokeStyle='#ffdbac94';c.lineWidth=1.5;
    c.beginPath();c.ellipse(0,0,743,169,0,0,tau);c.stroke();
    const a=u*.9;
    const px=cos(a)*743,py=sin(a)*169;
    glow(px,py,175+hit*115,65,'#ff923d',.94);
    glow(px,py,11,116,'#fffbc9',1);
    glow(px,py,140,9,'#fffbc9',1);
    dot(px,py,5,'#ffffff');c.restore();
    if(index>=0){
      const progress=ease(q*1.65);
      c.strokeStyle='#f8b78a';c.lineWidth=1.8;c.beginPath();c.moveTo(130,1055);c.lineTo(130+306*progress,1055);c.stroke();
      glow(130+306*progress,1055,50+hit*72,7,'#fff8dc',1);
      for(let i=0;i<4;i++){
        const xx=130+306*progress+48*i;
        dot(xx,1055,i?.96:3.8,'#ffe5be');
      }
    }
  };
}
