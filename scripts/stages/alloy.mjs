// A rolling camera flies down an irregular truss. Plate corners are projected
// separately and joined to the back face, so edges turn into planes at grazing angles.
export function alloy({c,W,H,tau,rnd,list,path,grad,dot,glow,clamp,ease}){
  const {cos,sin,PI}=Math;
  const wrap=(v,n)=>v-n*Math.floor(v/n);
  const plates=list(184,i=>({
    z:rnd(0,8),theta:rnd(0,tau),radius:rnd(1.04,2.05),phase:rnd(0,tau),
    size:rnd(.08,.57),aspect:rnd(.18,1.22),roll:rnd(-1.4,1.4),
    lean:rnd(-1.3,1.3),speed:rnd(-.69,.69),gap:rnd(.32,.88),
    red:i%13===0,dark:i%3===0,wire:i%4===1,full:i%7===1
  }));
  const rings=list(19,i=>list(13,(j)=>[j*tau/13+rnd(-.18,.18)+i*.17,rnd(1.2,2.3),rnd(-.19,.19)]));
  const flares=list(49,i=>[rnd(0,8),rnd(0,tau),rnd(1.1,2.6),rnd(.1,1.9),i%4===0]);
  const steel=['#e4f7ff','#8094a1','#effbff','#fcfeff','#b8cdd8','#4d5867','#263241','#ddebf1'];
  const graphite=['#43505a','#131822','#10151e','#91a2a9','#19232c','#020409','#3b464e'];
  const red=['#ff9582','#ff372b','#ff102e','#ac041d','#fa172d'];
  return ({t,drive,audio,lift,solo,hit,enter,q,index})=>{
    const time=t*.61+drive*1.61, travel=time+sin(.84*time)*.33;
    const roll=.32*time+.37*sin(.9*time)+.11*sin(.6*time);
    const cx=540+175*sin(.54*time)+solo*78*cos(time);
    const cy=925+164*cos(.69*time);
    const f=861+lift*68+audio*75+hit*102+enter*28;
    const project=(x,y,z)=>{
      const depth=Math.max(.17,z),m=f/depth;
      return [cx+m*(x+.52*sin(z*.98+time*.63)),cy+m*(y+.4*cos(z*.86+time*.87))];
    };
    const polar=(a,r,z)=>project(r*cos(a),r*sin(a),z);
    c.fillStyle='#04060b';c.fillRect(0,0,W,H);
    glow(cx,cy,930,1480,'#2b4054',.83);
    glow(cx-280,cy+460,680,280,'#fc1324',.24+audio*.2,roll);
    c.lineJoin='bevel';
    const cells=rings.map((ring,i)=>{
      const z=wrap(i*8/19-travel,8);
      return {z,pts:ring.map(([a,r,d])=>polar(a+roll+z*.23,r,z+d))};
    }).sort((a,b)=>b.z-a.z);
    for(let i=0;i<cells.length-1;i++){
      const {z,pts}=cells[i],next=cells[i+1].pts;
      c.globalAlpha=(.52+.23*audio)*ease((8-z)*1.2);
      for(let j=0;j<pts.length;j++){
        const a=pts[j],b=pts[(j+1)%pts.length],d=next[j];
        const hot=(j+Math.floor(z+travel)*3)%12===0;
        const stroke=hot?'#ff1835':j%3?'#94b5cf':'#f3ffff';
        path([a,b,d],null,stroke,(hot?2.8:1.55)/(.43+.29*z),j%3!==0);
        if(j%2===0)dot(...a,2.8,stroke);
      }
    }
    for(const [offset,ang,r,length,hot] of flares){
      const z=wrap(offset-travel*1.49,8);
      c.globalAlpha=ease((8-z)*2)*.91;
      const a=ang+roll;
      path([polar(a,r,z),polar(a+.08,r,z+length)],null,hot?'#ff0025':'#dbfbff',hot?4:1.2,false);
    }
    for(const [z,p] of plates.map(p=>[wrap(p.z-travel,8),p]).sort((a,b)=>b[0]-a[0])){
      const theta=roll+p.theta+z*.16, x=p.radius*cos(theta),y=p.radius*sin(theta);
      const [x0,y0]=project(x,y,z), bound=p.size*f*2.3/Math.max(.17,z);
      if(x0<-bound||y0<-bound||x0>W+bound||y0>H+bound)continue;
      const tilt=p.lean+.74*sin(time*p.speed+p.phase),a=theta+p.roll+time*p.speed;
      const corner=(u,v,h=0)=>{
        const k=p.size;
        const l=u*k*cos(tilt)-h*sin(tilt),m=v*k*p.aspect;
        return project(x+l*cos(a)-m*sin(a),y+l*sin(a)+m*cos(a),z+u*k*sin(tilt)+h*cos(tilt));
      };
      const uv=[[-1,-.74],[.49,-1],[1,.08],[.61,.96],[-.68,.64]];
      const outer=uv.map(([u,v])=>corner(u,v)),inner=uv.map(([u,v])=>corner(u*p.gap,v*p.gap));
      const back=uv.map(([u,v])=>corner(u,v,.053));
      c.globalAlpha=ease((8-z)*1.46)*ease(z*3)*(.66+lift*.19+audio*.15);
      const edge=p.red?'#ff5252':'#cff2ff';
      if(p.wire){
        path(outer,null,edge,1.7);
        path([outer[0],inner[3],back[1]],null,'#ffffff',1,false);
        continue;
      }
      const ramp=grad(c.createLinearGradient(...outer[0],...outer[3]),p.red?red:p.dark?graphite:steel);
      for(let j=0;j<5;j++){
        const k=(j+1)%5;
        path([outer[j],back[j],back[k],outer[k]],j%2?'#24303f':'#8394ac','#172330',.9);
      }
      c.beginPath();
      for(const poly of p.full?[outer]:[outer,inner]){
        poly.forEach(([x,y],j)=>j?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
      }
      c.fillStyle=ramp;c.fill('evenodd');
      c.lineWidth=1;c.strokeStyle=edge;c.stroke();
      if(!p.dark)path([outer[1],outer[2],inner[2]],'#e1f7ff4a');
    }
    c.globalAlpha=1;
    if(index>=0){
      // The negative space belongs to the words; it opens up in the breaks.
      const mask=grad(c.createLinearGradient(0,540,0,1370),['#03040900',[.27,'#030407e5'],[.48,'#030407fb'],[.68,'#030407e6'],'#03040700']);
      c.fillStyle=mask;c.fillRect(0,540,W,840);
      c.save();c.translate(540,950);c.rotate(-.0698);
      const span=394+hit*45;
      for(const d of [-1,1]){
        c.fillStyle='#ff2445';c.fillRect(d*span-18,d*201,36,7);
        c.fillStyle='#f5ffff';c.fillRect(d*span-1,d*201-11,2,28);
      }
      c.fillStyle='#c6deed74';c.fillRect(-305,202,610,1.5);
      c.fillStyle='#ff2040';c.fillRect(-305,201,610*q,3.5);
      for(let i=0;i<31;i++){
        const s=2+(12+audio*30)*(.5+.5*sin(i*.51+time*9))**3;
        c.fillStyle=i%5?'#e6f4fe':'#ff2545';c.fillRect((i-15)*9,-200-s/2,3.7,s);
      }
      c.restore();
    }
    c.fillStyle=grad(c.createLinearGradient(0,0,0,430),['#020308cc','#03060acd','#02030800']);c.fillRect(0,0,W,430);
  };
}
