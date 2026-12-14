// Original night crossing. All random choices are made once, before the first seek.
// Mountains, clouds, lights and ink texture are painted only once at native resolution.
export function paintSea(canvas, scene, seeded) {
  const W=1080, H=1920, horizon=1290, {sin,cos,PI,abs,pow}=Math;
  const random=seeded('sea-'+scene.seed), rnd=(a,b)=>a+(b-a)*random();
  const list=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  const mix=(a,b,t)=>a+(b-a)*t, sat=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>.5-.5*cos(PI*sat(x));
  const pulse=(t,a,b,d)=>smooth((t-a)/d)*smooth((b-t)/d);
  const ctx=canvas.getContext('2d');
  let c=ctx;
  function plate(w,h,paint) {
    const layer=document.createElement('canvas'), old=c;
    layer.width=w;layer.height=h;c=layer.getContext('2d');
    paint();c=old;return layer;
  }
  function gradient(g,stops){
    stops.forEach((p,k)=>Array.isArray(p)?g.addColorStop(...p):g.addColorStop(k/(stops.length-1),p));
    return g;
  }
  const vertical=(y,z,...colors)=>gradient(c.createLinearGradient(0,y,0,z),colors);
  function halo(x,y,w,h,color,a=1) {
    c.save();c.translate(x,y);c.scale(w,h);c.globalAlpha*=a;
    c.fillStyle=gradient(c.createRadialGradient(0,0,0,0,0,1),[color+'ff',[.33,color+'78'],color+'00']);
    c.fillRect(-1,-1,2,2);c.restore();
  }
  function oval(x,y,w,h,color,a=1,angle=0) {
    const old=c.globalAlpha;c.globalAlpha*=a;c.fillStyle=color;
    c.beginPath();c.ellipse(x,y,w,h,angle,0,PI*2);c.fill();c.globalAlpha=old;
  }
  function path(d,fill,edge,width=1){
    const p=typeof d==='string'?new Path2D(d):d;
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke(p);}
  }
  const poly=(points,color)=>path('M'+points.join('L')+'Z',color);
  function star(x,y,size,tint,a){
    c.save();c.translate(x,y);c.scale(size,size);c.globalAlpha*=a;
    path('M0 -1.35 Q.06 -.08 1 0 Q.06 .08 0 1.35 Q-.06 .08 -1 0 Q-.06 -.08 0 -1.35',tint);c.restore();
  }
  const grain=plate(270,320,()=>{
    const pixels=c.createImageData(270,320);
    for(let j=0;j<pixels.data.length;j+=4) {
      const v=random()>.47?255:0;
      pixels.data.set([v,v,v,Math.floor(random()*15)],j);
    }
    c.putImageData(pixels,0,0);
  });
  const paper=ctx.createPattern(grain,'repeat');

  // Star field, dusty diagonal band and a few very bright points with diffraction spikes.
  const heavens=plate(1210,1160,()=>{
    for(let i=0;i<22000;i++){
      const x=rnd(0,1210), y=500-.56*x+110*(random()+random()+random()+random()-2);
      if(y<0||y>530)continue;
      oval(x,y,rnd(.4,1.6),rnd(.4,1.2),'#cde7ff',rnd(.018,.26));
    }
    for(let i=0;i<2050;i++){
      const x=rnd(0,1210), y=rnd(0,1100);
      const size=.38+pow(random(),5)*1.56;
      const light=(y>540 && y<940?.18:1)*rnd(.1,.9);
      if(size>1.72)halo(x,y,10,10,'#89cdff',light*.5);
      oval(x,y,size,size,i%6?'#d3ecff':'#ffdc9c',light);
    }
  });
  const lights=list(51,i=>[rnd(0,1080),i<36?rnd(0,538):rnd(905,1090),rnd(3,10),rnd(0,7),rnd(.8,2.2)]);
  const moon=plate(500,500,()=>{
    halo(250,250,248,248,'#a1e9ff',.23);
    halo(250,250,121,121,'#fff2b1',.3);
    c.translate(250,250);
    c.rotate(-.27);
    const d='M-3 -66 A66 66 0 1 0 64 17 A61 61 0 0 1 -3 -66Z';
    c.shadowBlur=28;c.shadowColor='#fff3c7';
    path(d,vertical(-62,70,'#fffcdd','#fff2be','#ffca83'));c.shadowBlur=0;
    path('M-98 28 C-87 72 -36 99 7 93',null,'#ffdf9766',1.1);
    star(41,-42,11,'#fff6dc',1);star(17,-14,4,'#fff6dc',1);
  });

  // Broken horizontal brush marks build the illuminated undersides of two banks of cloud.
  function clouds(near) {
    return plate(1440,400,()=>{
      const banks=near?[[80,91,375,60],[1360,159,470,58],[415,226,218,15],[1080,288,410,16]]:
        [[1060,110,416,45],[240,174,535,62],[740,230,262,21],[580,307,400,16]];
      for(const [x,y,w,h] of banks){
        const lean=rnd(-.12,.08),p=rnd(0,8);
        const base=u=>y+u*w*lean+h*(.09*sin(11*u+p)+.04*sin(23*u));
        const density=u=>sat(1-u*u)*(.65+.2*sin(u*10+p)+.15*sin(u*19));
        for(let j=0;j<1050;j++){
          const u=rnd(-1,1),q=density(u),z=base(u);
          const dark=j>230;
          const dy=dark?rnd(-h*q,h*q*.6):rnd(0,h*q*.89);
          oval(x+u*w,z+dy,rnd(.01,.19)*w*q+1,rnd(.018,.16)*h*q+.32,
            dark?(j%4?'#495987':'#816394'):(j%2?'#ffb08b':'#ffdb9d'),rnd(.035,.32),lean);
        }
        for(let j=0;j<86;j++){
          const u=rnd(-1.2,1.2);
          oval(x+u*w,base(u)+rnd(-h,h),rnd(4,96),rnd(.2,1.25),'#ffc79e',rnd(.14,.53),lean);
        }
      }
    });
  }
  const cirrus=clouds(false),cloud=clouds(true);
  function pine(x,y,h,color){
    const a=rnd(-.09,.09);
    c.save();c.translate(x,y);c.rotate(a);
    c.fillStyle=color;c.fillRect(-h*.018,-h,h*.036,h*1.1);
    for(let k=0;k<15;k++){
      const level=k/15, b=h*(.025+level*.19), top=h*(level*.86-1);
      poly([[0,top-2],[rnd(.52,1)*b,top+b*.7],[0,top+b*.55],[-rnd(.55,1)*b,top+.8*b]],color);
    }
    c.restore();
  }
  function ridge(base,amp,k,color,haze) {
    const phases=list(8,()=>rnd(0,7));
    const heights=list(641,i=>{
      const x=i*2-100;
      const noise=phases.reduce((v,a,j)=>v+sin(a+x*pow(2.19,j)/121)*pow(.59,j),0);
      const edge=pow(abs(x-510)/610,1.45);
      return base-amp*(edge+noise*.22+sin(x/69+k)*.065);
    });
    c.fillStyle=vertical(base-amp,1290,color,haze);
    c.beginPath();c.moveTo(-100,1300);
    heights.forEach((y,i)=>c.lineTo(i*2-100,y));c.lineTo(1180,1300);c.fill();
    for(let i=0;i<630;i++){
      const x=i*2-100,y=heights[i],steep=heights[i+6]-y;
      if(steep*(x<520?1:-1)>1) {
        c.fillStyle='#ffdaad0a';c.beginPath();c.moveTo(x,y);
        c.lineTo(x+14,y+steep+5);c.lineTo(x-4*steep,y+rnd(15,96));c.fill();
      }
      if(k>1 && y<1287)pine(x,y+3,rnd(3,6+k*3),color);
    }
  }
  const villages=[];
  function cottage(x,y,s){
    c.save();c.translate(x,y);c.scale(s,s);
    path('M-15 1V-17L-5 -25L9 -17V1Z','#775464');
    path('M3 1V-17L12 -25L23 -17V1Z','#202c46');
    path('M-19 -16L-7 -29H13L3 -16Z','#b65243');
    path('M0 -16L13 -29L26 -16H22L13 -24L5 -16Z','#172745');
    c.fillStyle='#ffc870';c.fillRect(-10,-11,4,6);c.fillRect(-3,-11,3,5);c.fillRect(12,-12,4,6);c.restore();
    villages.push([x,y-9*s]);
  }
  const towerX=842, towerY=1084;
  const mountains=plate(1280,460,()=>{
    c.translate(100,-840);
    const height=[.85,1,1.22,.88][scene.coast];
    ridge(1208,152*height,0,'#686494','#c18592');
    ridge(1254,159*height,1,'#374c7c','#99718b');
    ridge(1281,100*height,2,'#233c65','#4c5274');
    ridge(1303,95*height,3,'#162947','#283d60');
    for(let i=0;i<160;i++){
      const x=rnd(-36,1080);
      if(x>350&&x<670&&i%4)continue;
      const y=1282-rnd(0,10)-Math.pow((x-540)/540,2)*rnd(0,37);
      oval(x,y,1.5,1,'#ffd795',.86);halo(x,y,5,5,'#ff9271',.6);
    }
    for(let i=0;i<48;i++){
      const x=rnd(-80,208);
      pine(x,1256+x*.13,rnd(20,90)*(1-x/280),'#122442');
    }
    for(const [x,y,s] of [[35,1263,1.15],[80,1264,.72],[126,1275,.8],[157,1271,.48],[926,1217,.95],[962,1217,.65],[781,1222,.6]])cottage(x,y,s);
    for(let i=0;i<92;i++){
      const x=rnd(930,1190),y=1220-abs(x-943)*.2;
      pine(x,y,rnd(20,100)*(x-900)/180,'#102340');
    }
    path('M-100 1228L8 1253L70 1261L86 1266L118 1265L132 1274L188 1278L237 1291H-100Z','#0c1f37');
    path('M606 1292L641 1280L661 1281L689 1264L702 1262L731 1246L752 1227L806 1210L861 1199L920 1212L960 1216L997 1195L1080 1188L1190 1133V1300Z','#172744');
    for(let i=0;i<200;i++){
      const x=rnd(641,1180),y=1286-Math.max(0,Math.min(1,(x-641)/208))*rnd(0,70);
      poly([[x-18,y+14],[x,y],[x+rnd(6,22),y+2],[x+31,y+21]],i%3?'#0d1e39':'#223153');
    }
    c.save();c.translate(towerX,towerY);
    path('M-24 122L-12 17H12L24 122Z',gradient(c.createLinearGradient(-24,0,24,0),['#ffd498','#d99882','#58507a','#293454']));
    for(const y of [36,88]){
      const w=12+(y-17)*.11;
      poly([[-w,y],[w,y],[w+2,y+19],[-w-2,y+19]],'#aa3b3b');
      poly([[1,y],[w,y],[w+2,y+19],[0,y+19]],'#512c4a');
    }
    path('M-20 10H20L14 20H-14Z M-17 -10L0 -25L17 -10Z','#10223e');
    path('M-19 8H19V11H-19Z M-14 6V-9H14V6Z','#ffbc60','#172442',2.5);
    path('M-21 9V2H21V9M-6 7V-9M6 7V-9M0 -24V-36',null,'#14223d',1.8);
    c.fillStyle='#ffcf82';c.fillRect(-7,63,5,9);c.fillRect(-9,110,6,10);
    c.restore();
  });
  // The warm crease and cool underside share a hull. Reflection strips follow the same roll.
  const boat=plate(360,200,()=>{
    c.translate(180,175);
    path('M-147 -91L-1 -67L145 -96L72 -4L-76 -2Z','#b66a48');
    path('M-83 -22L-8 -146L78 -19Z',vertical(-142,-19,'#fff4bd','#f4a556','#c46a3c'));
    path('M-8 -146L77 -21L11 -15Z','#dc713c');
    path('M-147 -91L28 -31L77 -2L-77 -2Z',vertical(-91,0,'#fffbd1','#ffe9ad','#edaa68'));
    path('M-77 -2L145 -96L76 -2Z',vertical(-96,0,'#fffde5','#fff4bf','#ffd590'));
    path('M-77 -2L-7 -31L9 -24Z','#e59551');
    path('M-147 -91L-12 -42M-77 -2L145 -96M-83 -22L-8 -146L33 -86',null,'#fff8d2',2);
    path('M-125 -75L-74 -11L-45 -19 M121 -73L73 -10L-14 -9',null,'#c06c5066',1.4);
    for(let j=0;j<4;j++)path('M'+(53+j*6)+' -29l3 -4',null,'#ad503a',1.5);
    star(42,-29,9,'#b75538',1);
  });
  const waterMarks=list(1140,()=>{
    const u=random()**1.6;
    return [rnd(-60,1140),horizon+u*645,1+u*4,rnd(2,17),rnd(0,7),rnd(.15,.85)];
  });
  const sparks=list(360,()=>[rnd(-1,1),random()**1.65,rnd(0,6.28),rnd(1,3),rnd(.1,1)]);
  const reeds=plate(W,350,()=>{
    c.translate(0,350);
    for(const side of [0,1]){
      c.save();c.translate(W*side,0);c.scale(1-2*side,1);
      for(let i=0;i<190;i++){
        const x=rnd(-30,390), h=(1-x/400)**1.7*rnd(28,270), drift=rnd(-.5,.7)*h;
        const color=['#0e2646','#0b1a35','#08182f','#15324b'][i%4];
        const ex=x+drift;
        path(`M${x} 20 Q${x+drift*.25} ${-h*.75} ${ex} ${-h} Q${x+drift*.27+6} ${-h*.75} ${x+7} 20`,color);
        if(h>90&&i%4===0){
          const angle=Math.atan2(drift,h);
          oval(ex,-h,4,18,color,1,angle);oval(ex-1,-h-1,1.2,17,'#e0966a',.5,angle);
        }
      }
      c.restore();
    }
  });
  function water(t,v,bx,by,roll,scale) {
    c.fillStyle=vertical(horizon,H,'#ef9d87','#8f708b','#425886','#193c64','#0c2545','#091930');
    c.fillRect(0,horizon,W,H-horizon);
    c.fillStyle=vertical(horizon,1550,'#77b5ce','#426b94','#24467100');
    c.globalAlpha=1-v;c.fillRect(0,horizon,W,270);c.globalAlpha=1;
    halo(498,horizon,420,305,'#ffc381',.66+.2*v);
    // Reflection of the headlands, broken up horizontally at increasing intervals.
    for(let k=0;k<105;k++){
      const y=k*2, wave=sin(k*.6+t*2.2)*5+sin(k*1.45+t)*7;
      c.globalAlpha=.69*(1-k/106);
      c.drawImage(mountains,100+wave*(1+k*.024),448-y,W,2,0,horizon+y,W,2);
    }
    c.globalAlpha=1;
    for(const [x,y,z,length,p,a] of waterMarks){
      const u=sin(t*(.55+z*.19)+p),h=cos(t*1.5+z+p);
      oval(x+u*5*z,y+h*z*.44,z*length*(.69+.32*u),.35+z*.33,
        h>0?'#b6eaff':'#061739',a*(.18+.47*abs(h))*abs(h),.025*u);
    }
    for(const [offset,u,p,speed,strength] of sparks){
      const x=(speed>2.66?towerX:490)+(offset**3)*(40+330*u)+sin(p+u*21+t)*12;
      const y=horizon+4+u*533;
      const lit=.5+.5*sin(speed*t+p*8);
      oval(x,y,(1+lit*2)*(1+u*10),.5+u*1.58,'#ffe0a1',lit*strength*(1-.52*u));
      if(lit>.89&&strength>.6)star(x,y,3+7*u,'#fff5c2',(lit-.89)*8);
    }
    halo(bx,by,240*scale,70*scale,'#ff942d',.32);
    oval(bx,by+4,127*scale,9*scale,'#031629',.78);
    c.save();c.translate(bx,by);c.scale(scale,scale);
    for(let k=0;k<42;k++){
      const shift=(2+k*.75)*sin(t*2.4+k*.97)+6*cos(k*3+t);
      c.globalAlpha=.62*(1-k/42);c.drawImage(boat,0,171-k*3.6,360,3.5,-180+shift,k*3.5+2,360,2.8);
    }
    c.globalAlpha=1;
    for(let k=0;k<6;k++){
      const q=(t*.24+k/6)%1;
      c.beginPath();c.ellipse(-q*44,4,74+157*q,6+26*q,.006,k%2?3:0,k%2?6:2.4);
      c.strokeStyle='rgba(255,233,166,'+sin(PI*q)*.65+')';c.lineWidth=1.9;c.stroke();
    }
    c.rotate(roll);halo(0,-66,200,175,'#ff993d',.32);c.drawImage(boat,-180,-175);
    halo(-42,-57,97,65,'#fff7b8',.36);c.restore();
  }

  // A flock crosses the whole open sky in the instrumental gaps. Each tern has
  // a shoulder, folding outside wing and forked tail rather than a sliding icon.
  function tern(x,y,s,phase,bank) {
    c.save();c.translate(x,y);c.rotate(bank);c.scale(s,s);
    for(const side of [-1,1]){
      const flap=sin(phase+side*.12);
      const elbow=-12-15*flap,tip=elbow-19*sin(phase-.68);
      path(`M-6 2 Q${-7+6*side} ${elbow} ${side*13} ${elbow} L${-29+side*21} ${tip} Q${side*10} ${elbow+7} 7 1Z`,side<0?'#ffcf91':'#fff7d4');
    }
    path('M-20 -6L-9 -2Q7 -6 10 -1L17 0Q4 5 -8 3L-19 8L-12 1Z','#fff5d5');c.restore();
  }

  const events=list(Math.ceil(scene.duration/11),i=>[2.4+11*i+rnd(-1,1.5),rnd(430,1130),rnd(20,340)]);
  const motes=list(47,()=>[rnd(0,1),rnd(-1,1),rnd(1,3),rnd(0,6)]);
  // Two translucent curtains for the second verse and refrain. Each moves at a different speed.
  function aurora(color,phase) {
    return plate(1540,690,()=>{
      for(let i=0;i<1540;i++){
        const y=303+112*sin(i*.005+phase)+34*sin(i*.013+phase)+172*cos(i*.0017);
        const h=240+70*cos(i*.025)+rnd(0,58);
        c.strokeStyle=gradient(c.createLinearGradient(0,y-h,0,y+52),
          [color+'00',[.6,color+'49'],[.82,color+'cc'],[.87,color+'9b'],color+'00']);
        c.globalAlpha=.18+random()*.26;
        c.beginPath();c.moveTo(i+106,y-h);c.lineTo(i,y+52);c.stroke();
      }
    });
  }
  const curtains=scene.choruses.length>1?[aurora('#32eac7',1.4),aurora('#9badff',-.4)]:[];
  const lantern=plate(180,194,()=>{
    c.translate(90,87);
    halo(0,0,88,90,'#ff9442',.48);
    path('M-16 25L-25 -28Q-22 -40 0 -40Q22 -40 25 -28L16 25Z',
      vertical(-40,25,'#db493a','#ff8445','#ffce6c','#fff9b9'),'#ff9d5e',1.2);
    path('M-7 25L-11 -37M7 25L11 -37',null,'#ffcd8c99',1.4);
    oval(0,25,16,3,'#f2693f');oval(0,24,13,2.2,'#fffbd3');
    halo(0,15,32,39,'#fff2a1',.8);
    path('M0 25Q-9 17 1 5Q2 14 6 17Q7 22 0 25','#fffdda');
  });
  const lanterns=list(55,i=>[rnd(40,1000),rnd(.27,1),rnd(0,7),i<10?i*.007:rnd(0,1)]);
  function launch(t,start,end) {
    if(t<start || t>end)return;
    const gap=end-start, verse=1-pulse(t,start,scene.breaks[1][1],2);
    for(const [x,z,p,delay] of lanterns){
      const life=Math.min(gap,14+10*(1-z)), born=start+delay*(gap-life*.67);
      const u=(t-born)/life;
      if(u<0 || u>1)continue;
      const fade=pulse(u,0,1,.12)*smooth((end-t)/2.5);
      const y=1270-u*1370, size=(.09+.86*z*z)*(.6+.65*u);
      const dx=x+sin(t*.65+p)*23+u*(80+32*cos(p));
      const avoidText=verse*pulse(y,393,1030,132)*pulse(dx,12,1068,130);
      const brightness=fade*(1-.99*avoidText)*(1-.98*pulse(y,120,420,60)*pulse(dx,40,644,90));
      if(brightness<.025)continue;
      c.save();c.translate(dx,y);c.rotate(.115*cos(t*.97+p));
      c.scale(size,size);c.globalAlpha=brightness;
      c.drawImage(lantern,-90,-87);c.restore();
      if(y>872)halo(dx,horizon+19+size*56,8+size*13,90,'#ffbb59',brightness*(y-872)/500);
    }
  }

  let previous;
  return function draw(t) {
    if(!Number.isFinite(t)||t===previous)return;
    previous=t;
    const keys=scene.light, j=Math.max(1,keys.findIndex(k=>k[0]>=t));
    const [a,low]=keys[j-1],[b,high]=keys[j];
    const v=t>keys.at(-1)[0]?keys.at(-1)[1]:mix(low,high,smooth((t-a)/(b-a)));
    let interlude=0,turn=0,chorus=0;
    scene.choruses.forEach(([start,end],i)=>{
      const gain=pulse(t,start-2.3,end+2.2,3.5);
      chorus+=gain;turn+=gain*i;
    });
    for(const [start,end] of scene.breaks)interlude+=pulse(t,start,end,Math.min((end-start)/2,3.4));
    const hit=scene.accents.reduce((f,time)=>Math.max(f,pulse(t,time-.32,time+1.4,.42)),0);
    c.clearRect(0,0,W,H);
    if(curtains.length){
      const cool=pulse(t,scene.breaks[0]?.[0]??scene.choruses[1][0]-3,scene.choruses[1][1]+3,5);
      if(cool>0){
        c.globalAlpha=cool*.76;
        c.drawImage(curtains[0],-230+167*sin(t*.098),-45+35*cos(t*.15));
        c.drawImage(curtains[1],-230+196*cos(t*.073),-65-34*sin(t*.21));
        c.globalAlpha=1;
        halo(160,1050,1050,600,'#3ed4dd',.27*cool);
      }
    }
    c.drawImage(heavens,-64+34*sin(t*.023),-24+20*cos(t*.032));
    for(const [x,y,r,p,w] of lights){
      if(x<590&&y>170&&y<402)continue;
      const k=.5+.5*sin(t*w+p);
      star(x+24*sin(t*.03),y,r*(.61+.54*k),'#fff3cb',.47+.52*k);
    }
    for(const [time,x,y] of events) {
      const p=(t-time)/1.28;if(p<0||p>1)continue;
      c.save();c.translate(x-510*p,y+182*p);c.rotate(-.34);c.globalAlpha=sin(PI*p);
      path('M0 -1L284 0L0 2Z',gradient(c.createLinearGradient(0,0,284,0),['#ffecc4','#d3eeff00']));
      star(0,0,7,'#fff5d4',1);halo(0,0,28,28,'#ffcf86',.67);c.restore();
    }
    c.drawImage(moon,548+22*sin(.035*t),65+18*cos(t*.058)-22*chorus);
    const shades=['#ff9157','#ff916d','#ff8bac','#ffbc58'];
    halo(476,1220,870,360,'#ffb98b',.78);
    for(let k=0;k<4;k++){
      const intensity=sat(1-abs(k-turn))*chorus;
      if(intensity>0)halo(500,1196,960,490,shades[k],.87*intensity);
    }
    c.globalAlpha=.56;c.drawImage(cirrus,-180+114*sin(.028*t),871+14*cos(.14*t));
    c.globalAlpha=.83;c.drawImage(cloud,-180+139*sin(.051*t+2),895-26*chorus);c.globalAlpha=1;
    halo(510,1239,577,213,'#ffd886',.74+.22*v);
    halo(510,1244,310,146,'#fff4cb',.64+.25*hit);
    c.drawImage(mountains,-100,840);
    for(const [x,y] of villages)halo(x,y,16,15,'#ffac4b',.45+.13*cos(t*2+x));
    const spin=cos(t*.78),power=pow(.5+.5*sin(t*.78),4);
    c.save();c.translate(towerX,towerY);c.scale(spin,1);
    path('M0 -4L-670 -131L-670 -43L0 4Z',gradient(c.createLinearGradient(0,0,-660,0),['#fff9bdad','#ffe7a300']));
    c.restore();halo(towerX,towerY,77+power*44,77+power*44,'#ffb644',.65+.3*power);
    star(towerX,towerY,16+10*power,'#fffedf',1);oval(towerX,towerY,7,7,'#fffbd0');
    for(const [start,end] of scene.breaks.slice(0,1)){
      const q=(t-start)/(end-start);
      if(q<=0||q>=1)continue;
      for(let k=0;k<7;k++){
        const u=q*1.55-.065*k;
        tern(-100+1320*u,1030-558*sin(u*2.03)+sin(k*5)*58+25*cos(10*u+k),
          (1.25+.78*sin(k*2.7))*sin(PI*sat(u)),t*5.6+k*2,-.39*cos(1.87*u));
      }
    }
    if(chorus>.01)for(let k=0;k<5;k++){
      const q=(t*.035+.33-k*.04)%1;
      tern(-80+1240*q,1085-45*sin(5*q)+k*13,.55*chorus,t*5+k*2,-.13);
    }
    const bx=442+120*sin(t*.057-1.1)+57*sin(.109*t)+95*interlude;
    const by=1566+22*sin(.21*t)+6*sin(1.62*t)+3*sin(t*2.89)-49*interlude;
    const size=.89+.09*chorus+.22*interlude;
    water(t,v,bx,by,.048*sin(t*1.62+.8)+.018*sin(t*2.8),size);
    if(scene.breaks.length>1)launch(t,scene.breaks[1][0],scene.duration);
    for(const [phase,offset,r,p] of motes){
      const u=(phase+t*(.075+r*.021))%1;
      const x=bx+offset*95+u*(offset*191-100)+sin(t+p+u*4)*23,y=by-54-u*(270+160*chorus+195*interlude);
      const lit=sin(PI*u)*(.6+.35*sin(t*2.2+p));
      if(r>2.1)halo(x,y,r*6,r*6,'#ffb341',lit*.67);
      oval(x,y,r,r,'#ffe681',lit);
    }
    c.drawImage(reeds,0,1570);
    c.fillStyle=paper;c.fillRect(0,0,W,H);
  };
}
