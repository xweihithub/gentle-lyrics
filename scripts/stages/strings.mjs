// Two banks of tensioned strings sweep through a common bridge. Attacks
// travel down the curved strings, exciting a decaying transverse mode.
export function strings({c,W,H,rnd,list,grad,glow,dot,path,tau,attacks}){
  const {sin,cos,PI,exp}=Math;
  const mobile=c.canvas.width<W;
  const stars=list(275,()=>[rnd(0,W),rnd(0,H),rnd(.42,2.2),rnd(0,tau)]);
  const beads=list(115,()=>[rnd(),rnd(),rnd(.65,3.8),rnd(0,tau)]);
  const voices=[
    ['#774391','#354fea','#39d7ef','#faffea','#7bbfee','#393ecd'],
    ['#c6615a','#ff9846','#fffae4','#ffcf7a','#fd6651','#bf4474']
  ];
  function glint(x,y,size,col){
    glow(x,y,8*size,8*size,col,.62);
    dot(x,y,size*.68,'#fff8d7');
    for(const [w,h] of [[.22,4.8],[3.2,.19]]){
      path([[x-w*size,y],[x,y-h*size],[x+w*size,y],[x,y+h*size]],'#fff9dc');
    }
  }
  function stringsAt(u,v,bank,time,bass,air,lift,solo,plucks){
    const a=u*tau,spread=v-.5;
    // Each end of a fan has a different twist. A narrow crossing in the
    // middle becomes a wide fan as the orchestra fills in.
    const twist=time*.59+bank*2.46;
    const width=(.55+lift*.16+solo*.33+.14*bass);
    const z=cos(1.4*a+twist)*spread;
    const x=-260+u*1600+sin(1.32*a+twist)*spread*180+z*74;
    const swing=sin(a-.9+time*.51+bank*2.15);
    const arch=cos(a*.59+time*.31+bank*2.3);
    const span=cos(a*1.27+twist+spread*.83);
    const main=1425-294*solo-240*(u-.5)+width*(306*swing+227*arch+103*sin(a*1.68-time*.46));
    const mode=sin(PI*u)*(24*bass*sin(2*a-time*2+v*2)+14*air*sin(4*a+time*3+v*4));
    let y=main+spread*(634*span+135*cos(a+bank+time))*width+mode+z*98;
    for(const [at,power] of plucks){
      const d=(u-at)*8;
      y+=sin(d+v*4)*exp(-d*d*.37)*69*power;
    }
    return [x,y];
  }
  return ({t,drive,treble,bass,lift,solo,palette,response})=>{
    const time=.66*t+.5*drive;
    const plucks=attacks.filter(([a])=>t>=a&&t<a+2.4).map(([a,p])=>[(t-a)/2.4,p*response]);
    const at=(u,v,bank)=>stringsAt(u,v,bank,time,bass,treble,lift,solo,plucks);
    c.fillStyle=palette?.bg??'#080e26';c.fillRect(0,0,W,H);
    c.globalCompositeOperation='lighter';
    glow(112,1286,958,1030,'#152774',.78);
    glow(853,1601,724,1200,'#3f1246',.69+.12*bass);
    glow(809,-88,805,514,'#253687',.59);
    for(const [x,y,r,a] of stars){
      c.globalAlpha=(.42+.32*sin(time*1.65+a))*(y<901?.63:1);
      dot(x+6*sin(a+time*.51),y+14*cos(time*.51+a),r,'#b9d8f8');
    }
    c.globalAlpha=1;
    // The far end of the same instrument catches a sliver of light overhead.
    for(let j=0;j<34;j++){
      const v=j/33;
      c.beginPath();c.moveTo(302,-115);
      c.bezierCurveTo(752,39+262*v+60*sin(time),868,312-321*v,1185,220+144*v);
      c.lineWidth=1.3;c.strokeStyle=j%4?'#d39d7442':'#ffdd9c96';c.stroke();
    }
    for(const bank of [0,1]){
      const tint=bank?'#ff9c41':'#4976ff';
      const threads=bank?52:77;
      const colors=grad(c.createLinearGradient(-71,0,1160,0),voices[bank]);
      for(let j=0;j<10;j++){
        const u=.08+j*.09;
        const [x,y]=at(u,.5,bank);
        glow(x,y,307,246,tint,.085+.041*bass);
      }
      for(let j=0;j<=threads;j++){
        const v=j/threads,n=mobile?91:160;
        c.beginPath();
        for(let i=0;i<=n;i++)c.lineTo(...at(i/n,v,bank));
        const hot=!(j%13),shimmer=.5+.5*cos(v*12+time*1.84+bank);
        c.lineWidth=hot?2.3:1.12;
        c.globalAlpha=(hot?.8:.18+.29*shimmer)+.12*treble;
        c.strokeStyle=colors;c.stroke();
        if(hot){
          c.globalAlpha=.065;c.lineWidth=12;c.stroke();
        }
      }
      for(const [s,v,r,p] of beads){
        const u=(s+.038*time+.012*bank)%1;
        const [x,y]=at(u,v,bank);
        c.globalAlpha=.42+.36*cos(p+time*2+bank);
        dot(x,y,r*(1+treble*.37),bank?'#ffc96f':'#70caff');
      }
      c.globalAlpha=1;
      for(const [u,p] of plucks){
        if(!p)continue;
        for(let j=0;j<4;j++){
          const [x,y]=at(u-.024*j,.19+.21*j,bank);
          glint(x,y,(j?3.8:7.2)*(p+.28),tint);
        }
      }
      for(let k=0;k<3;k++){
        const u=(.16+.36*k+time*.077+bank*.18)%1;
        const [x,y]=at(u,.25+k*.22,bank);
        glint(x,y,3.8+2.5*treble,tint);
      }
    }
    c.globalCompositeOperation='source-over';
    c.fillStyle=grad(c.createLinearGradient(0,435,0,1160),['#090c2200','#090c224a','#090c2236','#090c2200']);
    c.fillRect(0,435,W,725);
  };
}
