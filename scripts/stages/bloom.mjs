// Woodblock poppies. Each petal is a pleated fan in the flower's local cup.
// Project the ribs and the ruffled lip through the same changing cup angle.
export function bloom({c,W,H,tau,rnd,list,grad,path,dot,ease,clamp,attacks,effects}){
  const {sin,cos,PI,abs,pow}=Math;
  const vermilion=['#69152c','#c22b23','#ef4830','#ff8051','#ffd19d'];
  const peach=['#a12421','#e5583c','#ff9662','#ffc189','#fff1ca'];
  const rose=['#571d32','#b42439','#ee4846','#fa8877','#ffcfaa'];
  const fibers=list(940,i=>[rnd(0,W),rnd(0,H),rnd(1,14),rnd(-4,4),rnd(.3,1.4)]);
  const pollen=list(100,i=>[i*2.39996,rnd(.65,1.1),rnd(.7,1.4),rnd(0,tau)]);
  const mobile=c.canvas.width<W;
  const overhead=effects.filter(([, ,name])=>['天光','神光','狂舞','音符','凤凰'].includes(name));
  const stems=[
    // x, y, radius, roll, view angle, base, bend, ink, first cue
    [923,1244,193,.58,.85,689,176,peach,2],
    [125,1362,277,-.6,.67,516,-154,rose,0],
    [627,1484,410,-.29,.32,421,168,vermilion,1],
    [991,1928,322,.77,.76,630,122,rose,-1],
    [-10,1940,277,-.8,.51,330,-94,peach,-1]
  ].map(([x,y,r,roll,angle,foot,bow,colors,lane],j)=>({
    x,y,r,roll,angle,foot,bow,colors,lane,
    events:attacks.filter((_,i)=>i%3===lane),
    petals:list(12,i=>({a:i*2.39996+.48*j+rnd(-.13,.13),length:rnd(.87,1.08),
      phase:rnd(0,tau),width:rnd(.59,.8),fold:rnd(-.13,.1)}))
  }));
  const leaves=list(16,i=>[rnd(-80,W+70),rnd(1620,2040),rnd(136,447),rnd(-1.35,1.35),rnd(.4,.9)]);
  const silk=list(14,()=>[rnd(),rnd(),rnd(.6,1.5),rnd(0,tau)]);
  function stroke(color,width){
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function blade(x,y,len,angle,opacity,bend){
    c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha*=opacity;
    const w=len*.107;
    c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-w,-len*.18,bend-w*1.8,-len*.59,bend,-len);
    c.bezierCurveTo(bend-w*.15,-len*.7,w,-len*.5,0,0);
    c.fillStyle=grad(c.createLinearGradient(0,0,bend,-len),['#173d38','#547055','#9da16c']);c.fill();
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-w*.23,-len*.4,bend,-len);stroke('#e6cc888a',1.6);
    c.restore();
  }
  function stem(x,y,foot,bow,w){
    c.beginPath();c.moveTo(foot,H+65);
    c.bezierCurveTo(foot+bow,1790,x+bow, y+(H+65-y)*.32,x,y);
    stroke('#27493b',w);stroke('#a1a966',w*.36);
  }
  function petal(p,i,open,angle,colors,t){
    const layer=i<7?0:1, a=p.a;
    const ca=cos(a),sa=sin(a),ct=cos(angle),st=sin(angle);
    const u=ease((open-.12*layer-.043*sin(p.phase))/.92);
    const cup=1.37-1.26*u+layer*.29+p.fold+.04*sin(t*.96+p.phase);
    const out=cos(cup),up=sin(cup);
    const L=p.length*(layer?.78:1)*(.64+.36*u);
    function project(f,v){
      const edge=f*f,pleat=sin(13*v+p.phase+2*f)+.53*sin(28*v-p.phase);
      const frill=pleat*.034+.024*sin(46*v+p.phase);
      const side=v*p.width*pow(f,.8)*(.38+.62*u);
      const length=f*(1-.214*v*v)+edge*(frill+.08*sin(v*4+p.phase));
      const lift=.16*v*v*f+.11*sin(f*PI)+edge*(.047*pleat-.12*u+.042*sin(8*v+t+p.phase));
      const r=.04+length*out-lift*up,h=length*up+lift*out;
      return [L*(ca*r-sa*side),L*((sa*r+ca*side)*ct-h*st)];
    }
    const rim=list(43,j=>project(1,j/21-1));
    const points=[...list(8,j=>project(j/8,-1)),...rim,...list(8,j=>project(1-(j+1)/8,1))];
    const top=project(1,0),root=project(0,0);
    const ink=grad(c.createLinearGradient(...root,...top),[
      [0,colors[0]],[.16,colors[1]],[.46,colors[2]],[.87,colors[3]],[1,colors[4]]]);
    c.save();
    c.globalAlpha*=.92;
    path(points,ink,colors[1]+'7a',.0021);
    // Bleed and fine striations follow individual ribs, even as they fold over.
    const count=mobile?24:40;
    for(let j=0;j<count;j++){
      const v=j*2/count-1,mid=project(.52,v),tip=project(1,v);
      c.beginPath();c.moveTo(...project(.032,v));c.quadraticCurveTo(...mid,...tip);
      c.lineTo(...project(1,v+2/count));c.quadraticCurveTo(...project(.52,v+2/count),...root);
      c.fillStyle=sin(v*13+p.phase)>.1?'#fffbd31a':'#92182a19';c.fill();
      c.beginPath();c.moveTo(...project(.05+.16*abs(sin(j)),v));c.quadraticCurveTo(...mid,...tip);
      stroke(j%4?'#8e253035':'#fff4c78c',.0024);
    }
    path(rim,null,'#fff3d5b0',.003,false);
    c.restore();
  }
  function heart(open,angle,t,air){
    c.save();c.scale(1,cos(angle));c.globalAlpha*=ease((open-.15)/.55);
    dot(0,0,.185,'#4f1b23');
    for(const [a,r,w,p] of pollen){
      const d=r*(.25+.048*sin(5*a+t*.6)+.025*air),x=cos(a)*d,y=sin(a)*d;
      c.beginPath();c.moveTo(.08*cos(a),.08*sin(a));c.quadraticCurveTo(x*.86,y*.54,x,y);
      stroke('#492627',.006);
      c.save();c.translate(x,y);c.rotate(a+p*.22);
      c.beginPath();c.ellipse(0,0,.022*w,.011,0,0,tau);c.fillStyle='#2f2823';c.fill();
      dot(-.004,-.006,.008*w,'#ffca57');c.restore();
    }
    dot(0,0,.111,'#273831');
    for(let i=0;i<14;i++){
      const a=i*tau/14;
      path([[.018*cos(a),.018*sin(a)],[.1*cos(a),.1*sin(a)]],null,'#c3a14e',.009,false);
    }
    dot(0,0,.031,'#dfbc6b');c.restore();
  }
  function sprig(x,y,r,a){
    c.save();c.translate(x,y);c.rotate(a);c.scale(r,r);
    c.beginPath();c.ellipse(0,-.51,.38,.62,.11,0,tau);
    c.fillStyle=grad(c.createLinearGradient(-.36,0,.33,0),['#425143','#9eaa68','#bbc381','#42634b']);c.fill();
    c.beginPath();c.moveTo(-.27,-.96);c.bezierCurveTo(.09,-1.61,.73,-1.18,.11,-.34);
    c.quadraticCurveTo(.09,-.78,-.27,-.96);
    c.fillStyle='#e85533';c.fill();
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.04,-.71,-.27,-.96);stroke('#fadb93',.028);c.restore();
  }
  return ({t,bass,treble,drive,lift,solo,palette,response})=>{
    const time=t*.83+.37*drive;
    c.fillStyle=palette?.bg??'#faf1dc';c.fillRect(0,0,W,H);
    c.fillStyle=grad(c.createLinearGradient(0,480,360,H),['#fffded26','#eec88930','#d8874559']);
    c.fillRect(0,0,W,H);
    dot(931,175,221+treble*11,'#ee91682b');
    for(const [x,y,w,h,r] of fibers)path([[x,y],[x+w,y+h]],null,'#83531718',r,false);
    // A second, lighter stand of grass behind the flowers.
    const wind=sin(time*.66)*24+sin(time*.32)*15;
    c.save();c.globalAlpha=.42;
    for(let i=0;i<12;i++){
      const x=540+613*sin(i*2.1),y=1110+430*(1+cos(i*1.18))*.5;
      const tip=x+wind*cos(i);
      stem(tip,y,x-sin(i)*240,110*sin(i),3);
      if(i%3===1)sprig(tip,y,42,sin(i));
      else blade(tip,y,82+i*4,sin(i),.95,22);
    }
    c.restore();
    for(const [x,y,len,a,o] of leaves)blade(x,y,len,a+wind*.002,o,wind+62*sin(x));
    // Leave the upper margin to stickers and wide gestures on those cues.
    const room=overhead.reduce((v,[a,b])=>Math.max(v,ease((t-a+.65)/.65)*ease((b+.65-t)/.65)),0);
    const budX=920+.7*wind;
    c.save();c.globalAlpha=1-room;
    c.beginPath();c.moveTo(1100,971);c.bezierCurveTo(953,818,1106,477,budX,332);
    stroke('#58724f',5);sprig(budX,332,100,-.85+wind*.004);
    blade(1036,841,180,-.31+wind*.001,.9,-22);
    c.restore();
    for(const flower of stems){
      const {y,r,roll,angle,foot,bow,colors,lane,events,petals}=flower;
      const x=flower.x+wind*(1.3-y/2600)+10*sin(time*.55+lane);
      const when=events.findLastIndex(([at])=>at<=t);
      const [at,strength]=events[when]??[-10,.65],next=events[when+1]?.[0]??Infinity;
      const old=ease((t-next+1.22)/1.22);
      const growth=ease((t-at)/(2.55-strength*.85));
      const open=lane<0?.95:1-response*.87*(1-growth*(1-old));
      const size=r*(.81+.17*open+.05*lift+.044*bass+.08*solo);
      const base=y+wind*.22+(.96-open)*46-138*solo;
      if(lane>=0)stem(x,base,foot,bow,10);
      c.save();c.translate(x,base);c.rotate(roll+.047*sin(time*.79+lane));c.scale(size,size);
      const tilt=angle+.55*(1-open)+.081*sin(time*.59+lane);
      const front=p=>sin(p.a)>.18&&angle>.45;
      for(const near of [false,true]){
        petals.forEach((p,i)=>{
          if(front(p)===near)petal(p,i,open,tilt,colors,time);
        });
        if(!near)heart(open,tilt,time,treble);
      }
      c.restore();
    }
    for(const [px,py,z,a] of silk){
      const v=(py+time*(.031+z*.013))%1;
      const x=px*W+sin(v*10+a)*86;
      c.save();c.translate(x,v*2100-100);c.rotate(a+v*8);
      c.scale(z*(.45+.55*abs(cos(a+time))),z);
      const nearText=ease((v*2100-175)/105)*ease((1110-v*2100)/140)*ease((505-abs(x-540))/80);
      c.globalAlpha=(.25+.54*clamp(abs(x-540)/380))*(1-.86*nearText);
      c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-24,-11,-27,-29,4,-34);c.quadraticCurveTo(25,-20,0,0);
      c.fillStyle=grad(c.createLinearGradient(0,0,0,-34),['#b0242e','#fb7850','#ffb78c']);c.fill();c.restore();
    }
  };
}
