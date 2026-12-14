// A dark exhibition tank. Each jelly is projected in its own tilted coordinate
// system. Accumulate translucent tissue first, then light it from either side.
export function reef({c,W,H,tau,rnd,list,grad,glow,dot,ease,clamp}){
  const {sin,cos,PI,abs,floor}=Math;
  const mobile=c.canvas.width<W;
  const motes=list(355,()=>[rnd(-45,W+45),rnd(0,H+120),rnd(5,25),rnd(0,tau),rnd(.6,2.7)]);
  const dust=list(43,()=>[rnd(0,W),rnd(0,H+150),rnd(6,29),rnd(0,tau),rnd(7,36)]);
  const lights=[
    [42,228,255, 67,66,255],
    [110,67,255, 241,65,171],
    [255,66,94, 248,157,55],
    [172,61,255, 32,239,218],
    [18,255,186, 39,127,255],
    [34,76,255, 182,39,255],
    [118,84,255, 48,162,255]
  ];
  function light(x){
    const i=floor(x),j=(i%lights.length+lights.length)%lights.length;
    const a=lights[j],b=lights[(j+1)%lights.length],v=ease(x-i);
    return a.map((val,k)=>Math.round(val+(b[k]-val)*v));
  }
  const hex=(l,i=0)=>'#'+l.slice(i,i+3).map(v=>v.toString(16).padStart(2,'0')).join('');
  function layer(w,h){
    const el=document.createElement('canvas');
    el.width=w;el.height=h;
    return el.getContext('2d',{alpha:false});
  }
  // Use identical anatomy in the phone preview and in the HD render. Only
  // the sampling density of the skin and folds depends on the raster size.
  const threads=list(40,i=>[tau*(i+rnd(-.4,.4))/40,rnd(535,1440),rnd(0,tau),rnd(.25,1.36)]);
  const stars=list(1134,()=>[rnd(0,tau),rnd(.35,1.31),rnd(.45,2.4),rnd(.2,.95)]);
  const tone=new Uint8Array(4096);
  for(let i=0;i<tone.length;i++)tone[i]=Math.round(255*(1-Math.exp(-i/370)));

  // One pair of optical densities for the cold and warm lamps. Bilinear
  // deposition keeps fine folds continuous when the camera or bell moves.
  function projector(scale){
    const w=Math.ceil(800*scale),h=Math.ceil(1470*scale);
    const ctx=layer(w,h),image=ctx.createImageData(w,h),rgba=image.data;
    const a=new Float32Array(w*h),b=new Float32Array(w*h);
    const diffuse=new Float32Array(w*h);
    const size=scale*scale;
    function expose(x,y,power,mix){
      x=(x+400)*scale;y=(y+390)*scale;
      if(x<0||x>=w-1||y<0||y>=h-1)return;
      const i=x|0,j=y|0,k=j*w+i,u=x-i,v=y-j;
      const hi=power*mix,lo=power-hi;
      const tl=(1-u)*(1-v),tr=u*(1-v),bl=(1-u)*v,br=u*v;
      a[k]+=tl*lo;a[k+1]+=tr*lo;a[k+w]+=bl*lo;a[k+w+1]+=br*lo;
      b[k]+=tl*hi;b[k+1]+=tr*hi;b[k+w]+=bl*hi;b[k+w+1]+=br*hi;
    }
    // Cross-sections of the mesoglea. A second, thinner skin just inside
    // the outer one gives the bell a clear, luminous rolled edge.
    const ringCount=Math.ceil(340*scale),steps=Math.ceil(1290*scale);
    const rings=list(ringCount,i=>{
      const f=(i+1)/ringCount,v=f*1.77,skirt=f**4,edge=skirt*skirt;
      return [f*f,sin(v),cos(v),skirt,edge,1.25*edge**12];
    });
    const skin=new Float32Array(ringCount*steps);
    for(let i=0;i<skin.length;i++)skin[i]=rnd(.5,1.5);
    const bands=list(steps,k=>{
      const v=tau*k/steps;
      return [cos(v),sin(v),sin(95*v),cos(16*v),sin(32*v),sin(7*v),cos(7*v),sin(3*v),cos(3*v)];
    });
    const n=Math.ceil(1310*scale),m=Math.ceil(57*scale);
    const ruffles=list(m,k=>{
      const v=k/(m-1);
      return [v,v*v,sin(v*4.2),cos(v*4.2),sin(v*8.6),cos(v*8.6)];
    });
    // Soften very fine, high-contrast folds before mapping the exposure to RGB.
    // Keeping this in linear light prevents flickering as a fold turns edge-on.
    function scatter(field){
      for(let i=w;i<field.length-w;i++)diffuse[i]=field[i-1]+2*field[i]+field[i+1];
      for(let i=w;i<field.length-w;i++)field[i]=(diffuse[i-w]+2*diffuse[i]+diffuse[i+w])*.0625;
    }
    function develop(colors,gain){
      scatter(a);scatter(b);
      const [r,g,blue,p,q,s]=colors.map(v=>gain*(.054+v*v/65025)*370);
      for(let i=0,k=0;i<a.length;i++,k+=4){
        const left=a[i],right=b[i];
        rgba[k]=tone[Math.min(4095,r*left+p*right)|0];
        rgba[k+1]=tone[Math.min(4095,g*left+q*right)|0];
        rgba[k+2]=tone[Math.min(4095,blue*left+s*right)|0];
        rgba[k+3]=255;
      }
      ctx.putImageData(image,0,0);
    }
    return (time,phase,tilt,colors,gain)=>{
      a.fill(0);b.fill(0);
      const ct=cos(tilt),st=sin(tilt),turn=time*.165+.34*sin(time*.45);
      const rx=cos(turn),rz=sin(turn);
      const pulse=cos(phase)-.22*sin(2*phase);
      const width=282+29*pulse,height=225-29*pulse;
      const flare=sin(phase+.4),wave=time*1.27;
      const s1=sin(wave),c1=cos(wave),s2=sin(time*.93),c2=cos(time*.93);
      const sxLamp=sin(time*.76),szLamp=cos(time*.76);
      for(let j=0;j<steps;j++){
        const band=bands[j],dx=band[0]*rx-band[1]*rz,dz=band[1]*rx+band[0]*rz;
        const scallop=band[3],ruffle=band[4],stripe=(1+scallop)*.5;
        const sway=band[5]*c1+band[6]*s1,roll=band[7]*c2-band[8]*s2;
        const warp=16*roll+10*sway+4*ruffle+7*scallop;
        const lightSide=clamp(.5+dx*.56+dz*.17+.13*s1);
        const ribs=stripe**6*1.5+stripe**2*.36;
        const lamp=.62+.38*(dx*sxLamp+dz*szLamp),beam=lamp**4;
        const fringe=sin(j*tau*64/steps+.8*roll+3*sway)*2.2+2.1*band[2];
        const front=.62+.32*dz+.33*lamp,exposure=front*size*605000/(steps*ringCount);
        for(let i=0;i<ringCount;i++){
          const ring=rings[i],u=ring[1],top=ring[2],skirt=ring[3],edge=ring[4];
          const radius=width*u+u*u*(5.5*roll+2*sway)+skirt*(7*sway+5*scallop+3*ruffle+9*flare)-15*edge*edge;
          const y=-height*top+skirt*warp+fringe*edge*edge+u*u*roll*6;
          const normal=abs(top*st+u*dz*ct);
          const facing=1-normal,highlight=facing*facing*facing*facing;
          const density=u*(.064+.097*ribs*u*u+.23*highlight+.045*edge+
            .68*edge*edge*(.36+.64*stripe)+ring[5]+
            beam*(.28*top*top+.24*highlight));
          const power=density*skin[j*ringCount+i]*exposure;
          const px=dx*radius,py=y*ct-dz*radius*st;
          expose(px,py,power,lightSide);
          if(i%2===0){
            const r2=radius*(.82+.15*skirt+.034*roll);
            expose(dx*r2,(y+(36+14*roll)*(1-ring[0]))*ct-dz*r2*st,
              power*(.36+.64*skirt),clamp(lightSide+.24));
          }
        }
      }
      for(const [u,v,r,intensity] of stars){
        const x=cos(u+turn),z=sin(u+turn),d=sin(v)*width;
        expose(x*d,-cos(v)*height*ct-z*d*st,r*r*intensity*size/.84,clamp(.38+x*.55));
      }
      // Folded oral arms carry progressively shorter ripples towards their
      // free edges, lagging behind the swimming stroke.
      for(let k=0;k<5;k++){
        const turnArm=turn+k*tau/5,ax=cos(turnArm),az=sin(turnArm);
        const length=620+146*cos(3.8*k)+43*sin(1.2*k);
        for(let i=0;i<n;i++){
          const f=i/(n-1),lag=phase-4.5*f,rise=sin(PI*f);
          const r=53+43*rise+18*sin(lag)+17*sin(14*f-time+k);
          const x=ax*r+f*(89*sin(6*f-time*.68)+48*cos(12*f-time*.85+k))+
            18*sin(11*f+k+time*.45);
          const y=(-55+f*length+sin(lag)*18*f)*ct-st*(az*r+f*62*sin(9*f+time+k));
          const a=turnArm+9*f+1.6*sin(6*f+time*.68+k)+.37*sin(46*f-wave);
          const width=(61+11*sin(lag+k)+14*sin(24*f-time+k))*(.85+.29*rise-f*f*.78);
          const twist=cos(a),slant=sin(a)*st;
          const slow=f*25+.72*sin(11*f+k)-time*.78+k*3.17;
          const mid=slow*2.7+1.17*sin(slow*.72)+.32*time;
          const high=mid*2.8+1.36*cos(78*f)+.46*time;
          const sx=sin(slow),cx=cos(slow),sy=sin(mid),cy=cos(mid);
          const sh=sin(high),ch=cos(high);
          const lightSide=clamp(.54+.36*ax+.09*sin(slow)+.14*twist);
          const power=(.263+.085*az)*size*80000/(n*m)*(1-f*f)*(.44+.56*rise);
          for(let j=0;j<m;j++){
            const row=ruffles[j],v=row[0],v2=row[1];
            const fold=sx*row[3]+cx*row[2],curl=sy*row[3]-cy*row[2];
            const tiny=sh*row[5]+ch*row[4];
            const px=x+width*(twist*(v*2-1)+v*(.46*fold+.28*curl)+v2*.14*tiny);
            const py=y+width*(slant*(v*2-1)+v*(.36*curl+.39*fold)+v2*(.115*tiny+.08*ch));
            expose(px,py,power*(.62+v2*1.86),lightSide);
          }
        }
      }
      for(const [a,len,p,wisp] of threads){
        const dx=cos(a+turn),dz=sin(a+turn),r=width*.97;
        const y=32*ct-dz*r*st;
        const side=clamp(.55+.52*dx+.22*sin(p));
        const steps=Math.ceil(len*scale*1.48);
        for(let j=0;j<steps;j++){
          const f=j/steps,d=f*len,v=d*.0063-time*.68;
          const x=dx*r*(1-.67*f)+f*(115*sin(v)+59*sin(2*v+p)+28*cos(5*v+.45*p))+
            (1-cos(d*.014))*13*sin(time*.66+p)+sin(phase-3*f)*f*28;
          const py=y+d*ct+f*18*sin(3*v+p);
          expose(x,py,wisp*.57*scale*(1-f*f)*clamp((1070-py)/100),side);
        }
      }
      develop(colors,gain);
      return ctx.canvas;
    };
  }
  const hero=projector(mobile ? .46 : .84),guest=projector(mobile ? .14 : .23),far=projector(.081);
  const bloom=layer(120,214),mist=layer(36,64);
  return ({t,drive,audio,solo,lift,hit})=>{
    // Cue the first chorus on the cyan pool. Offset the lamps across
    // the depth of the tank so the animals do not change colour in unison.
    const time=t*.84+drive*.24,show=(t-41.1)/2.65;
    const lightNow=light(show-.14);
    c.fillStyle=grad(c.createLinearGradient(0,0,0,H),['#030826','#010416','#020621','#01030e']);
    c.fillRect(0,0,W,H);
    c.globalCompositeOperation='lighter';
    glow(147+200*cos(time*.42),-35,920,883,hex(lightNow),.22);
    glow(W,298,646,873,hex(lightNow,3),.19);
    glow(275,1476,827,872,hex(lightNow),.14);
    glow(W,1512,829,1046,hex(lightNow,3),.19);
    function swim(draw,x,y,zoom,rotation,phase,tilt,delay,strength){
      const lightHere=light(show+delay+.12*sin(time*.64+phase*.25));
      const beat=phase*.5+.25*delay;
      const body=draw(time+delay*5,phase,tilt,lightHere,.89+.11*audio+.08*hit);
      c.save();
      c.translate(x,y+zoom*(22*sin(phase-.48)+35*cos(beat)));
      c.rotate(rotation);
      c.scale(zoom,zoom);
      glow(-112,-44,460,400,hex(lightHere),.17*strength);
      glow(103,59,395,486,hex(lightHere,3),.21*strength);
      c.globalAlpha=strength;
      c.drawImage(body,-400,-390,800,1470);
      c.restore();
    }
    const u=time;
    swim(far,90+71*sin(u*.43),1300+240*cos(u*.23),.38,.59,u*2.36,.42,.73,.31);
    swim(far,845+130*sin(u*.29),100+150*cos(u*.22),.24,-.47,u*2.49,.29,.54,.39);
    swim(far,222+78*sin(u*.33),331+100*cos(u*.23),.19,.61,u*2.76,-.23,1.14,.29);
    swim(guest,47+106*sin(u*.28),240+171*sin(u*.36),.47,-.53+.35*cos(u*.46),2.2*u,.39,-.47,.67);
    swim(guest,968+44*cos(u*.55),343+112*sin(u*.31),.37,.58+.18*sin(u*.33),2.14*u-1,-.13,.43,.73);
    swim(guest,1024+71*sin(u*.29),1514+184*sin(u*.23),.44,.41+.32*sin(u*.43),1.98*u,.58,.65,.65);
    const x=473+126*sin(.31*u),y=1301+65*cos(.48*u)-218*solo;
    swim(hero,x,y,1+.12*lift+.21*solo,-.19+.33*sin(u*.36),u*1.91,.29+.28*cos(u*.39),0,1);
    // Two reduced copies of this frame scatter light into the water.
    // They are both overwritten on every seek, including a backward seek.
    bloom.drawImage(c.canvas,0,0,120,214);
    mist.drawImage(bloom.canvas,0,0,36,64);
    c.globalAlpha=.19;c.drawImage(bloom.canvas,0,0,W,H);
    c.globalAlpha=.22;c.drawImage(mist.canvas,0,0,W,H);
    c.globalAlpha=1;
    for(const [x,y,s,p,r] of dust){
      const yy=(y+2070*100-time*s)%2070-65;
      glow(x+sin(p+time*.5)*46,yy,r,r,hex(lightNow,p<3?3:0),(.08+.05*cos(p+time))*clamp(abs(yy-710)/470));
    }
    for(const [x,y,s,p,r] of motes){
      const yy=(y+2040*100-time*s)%2040-60;
      c.globalAlpha=(.25+.21*sin(p+time*.92))*clamp(abs(yy-690)/460+.1);
      dot(x+sin(p+time*.31)*29,yy,r*.68,'#a2c7ff');
    }
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
  };
}
