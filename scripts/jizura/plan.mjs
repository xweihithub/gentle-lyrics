// Host timecodes are authoritative. JIZURA chooses cuts, motion, print treatment,
// ornaments, camera and transitions. The host retains the original locked lines.
export const profiles=[
  {id:'kinetic', name:'电光', theme:'kinetic', style:'acid', seed:734, motion:.84,
    layout:'knSlamStack knPadGrid knTypeSlam knFlowSnap diag huge vcols stack condensed columnsBig zoomRepeat splitHalves tyScaleSteps tySquare',
    bg:'speedLines halftoneFade isoCubes dotGrid hexGrid splitDiag meshBlobs concentric squareTunnel',
    decor:'crosshair lineBurst bars arrows slash knSpeedTrail knWordTicks orbitDots brackets checkerStrip speedCorner concentricSquares'},
  {id:'ink', name:'朱印', theme:'lyricpv',style:'crimson',seed:317,motion:.62,
    layout:'tyKeySplit tyCross tyLineFocus tySquare tyScaleSteps tyRotBlock tyBaseline tyVRuler vcols halfVertical center stack huge columnsBig hanging',
    bg:'asanoha seigaiha gradientSweep tornPaper mountains paperCut halftoneFade spotlight',
    decor:'seal petals brushStroke bracketsJP verticalStrip tyTextRule tyBigPunct watermarkKanji dots'},
  {id:'pop', name:'汽水',theme:'pop',style:'candy',seed:142,motion:.71,
    layout:'bounceLine zigzag bubble stickerBomb center pill wave arcTop stack circle huge gridCells diag',
    bg:'polka splitDiag starfield cloudLayers gradientSweep checker sunburst retroGrid ripples bokehBg',
    decor:'confetti twinkle brackets sparks heartsStars shapes scribbleCircle scribbleUnder leaders beatRing'},
];

const safe={
  cam:'push pullOut panL panR dollyIn driftDiag beatPunch tiltUp tiltDown orbitDrift knTiltKick knReadPan',
  enter:'assemble pop drop slice wipe zoom riseMask dropMask stamp skewIn stretch splitJoin blurStagger trackIn fadeStagger knWordSlam knTypeToSlam knInertia knPushIn tyKeyFirst tyBracketOpen tyUnderLift tyLineWipe tyDotGrow',
  exit:'cut stretch scatter fall slideOutL slideOutR shrink wipe drift riseOut popOut tyKeyLast tyLineFeed knStackAway knPushOut',
  hold:'breathe float sway pulse wave zoomSlow drift still beatHop orbitSmall knBeatLean knGapBreath tyKeyPulse',
  treat:'none outlineFill longShadow hardShadow italic shadowStack emphasisDots echoOutline sticker doubleOutline tyHollowKey knWordScale',
  trans:'diagonalWipe irisOpen pushSlide cover uncover doorsOpen blinds clockWipe knStripSlam tyRuleWipe tyGridCells',
  fx:'chroma shake zoom'
};

// Only join contiguous groups. Never move a boundary into the middle of an emphasis,
// and leave enough time to read a word even when its audio onset is late.
export function grouped(line,cuts){
  const {text,sing,start,end,highlight}=line;
  const fallback=[{text,start}];
  if(line.locked||!sing.length||end-start<1.25)return fallback;
  const words=cuts.filter(c=>!c.recap).map(c=>c.text);
  if(words.join('')!==text)return fallback;
  const letters=[...text], pos=highlight?text.indexOf(highlight):-1;
  const lo=pos<0?-1:[...text.slice(0,pos)].length, hi=lo+[...(highlight||'')].length;
  const options=new Set();
  let idx=0;
  for(const w of words){idx+=[...w].length;options.add(idx);}
  if(lo>=0){options.add(lo);options.add(hi);}
  const potential=[...options].filter(i=>i>=2&&i<=letters.length-2&&!(i>lo&&i<hi)&&
      letters[i]!=='的'&&letters[i-1]!=='和'&&sing[i])
    .map(i=>({at:i,time:sing[i][0],strong:i===lo||i===hi}))
    .sort((a,b)=>Number(b.strong)-Number(a.strong)||a.at-b.at);
  const points=[{at:0,time:start},{at:letters.length,time:end}];
  const chorus=line.sectionType==='chorus';
  const max=chorus?3:2;
  for(const p of potential){
    if(points.length>max)break;
    if(p.time<start||p.time>=end)continue;
    if(points.every(x=>Math.abs(x.at-p.at)>=2&&Math.abs(x.time-p.time)>=(chorus ? .61 : .88)))points.push(p);
  }
  points.sort((a,b)=>a.at-b.at);
  return points.slice(0,-1).map((p,i)=>({text:letters.slice(p.at,points[i+1].at).join(''),start:p.time}));
}

export function compose(J,score,profile,rerolls={}){
  const {lines,beats,duration,energy}=score;
  const project=J.defaultProject();
  Object.assign(project,{aspect:'9:16',fps:30,lang:'zh-Hans',extra:true,wa:true,typo:true,kinetic:true});
  const art=J.omakase(project,J.rng(profile.seed),profile.theme);
  Object.assign(project,{style:profile.style,seed:profile.seed,mood:art.mood,unify:true,typeset:false,lyrics:''});
  Object.assign(project.fx,art.fx,{koma:0,onTwos:false,hud:'off',hideTime:true,hideNo:true,flash:false,glitch:.07,chroma:.16,
    decor:.8,density:.52,bgSwitch:.48,texture:.42,motion:profile.motion});
  for(const [group,choices] of Object.entries({...safe,layout:profile.layout,decor:profile.decor,bg:profile.bg})){
    const list=choices.split(' ');
    for(const k of J.order(group)){
      // Keep the theme's favoured pool and deliberately mix in its signature layouts.
      project.enabled[group][k]=list.includes(k)&&(art.enabled[group]?.[k]!==false||['bg','layout','decor'].includes(group));
    }
  }
  const rows=lines.map((l,i)=>({
    text:l.text,src:i,lrc:l.start,note:null,impact:false,emph:l.highlight?[l.highlight]:[],
    gapBefore:i>0&&lines[i-1].sectionId!==l.sectionId,manual:null
  }));
  const parse=J.parseLyrics,time=J.computeTiming;
  // Bypass the input grammar (#, |, [] etc. may be actual lyrics) and its inferred line ends.
  J.parseLyrics=()=>({lines:rows,meta:{}});
  J.computeTiming=()=>({starts:lines.map(l=>l.start),ends:lines.map(l=>l.end),duration});
  project.timing.snap=false;
  try{
    const audio={duration,beats,energy,energyRate:30};
    const proposed=J.plan(project,audio);
    const groupedLines=lines.map((line,i)=>grouped(line,proposed.cuts.filter(c=>c.line===i&&c.layout!=='interlude')));
    groupedLines.forEach((groups,i)=>{
      rows[i].manual=groups.map(g=>g.text);
      project.overrides[i]={cuts:groups.length,cutTime:Object.fromEntries(groups.map((g,k)=>[k,g.start-lines[i].start]))};
      const roll=rerolls[lines[i].id];
      if(!lines[i].locked&&Number.isSafeInteger(roll)&&roll>0)project.overrides[i].reroll=roll;
    });
    const plan=J.plan(project,audio);
    plan.profile={name:profile.name,id:profile.id,mood:art.mood};
    if(profile.id==='ink'){
      plan.style={...plan.style,schemes:plan.style.schemes.map((s,i)=>i===1?{...s,bg:'#A91D4B'}:s)};
    }
    plan.events=plan.events.filter(e=>!lines[plan.evOwner.get(e)?.line]?.locked&&!['flash','invert'].includes(e.type));
    // A protected line should not leak into another cut via a crossfade, chromatic echo or morph.
    plan.cuts=plan.cuts.filter(c=>!lines[c.line]?.locked&&c.layout!=='interlude');
    plan.cuts.forEach((cut,i)=>{
      cut.index=i;
      // Use the darker main scheme in the chorus; reserve brighter inversions
      // for a short accented word rather than a whole 30-second section.
      if(profile.id==='kinetic'){
        cut.scheme=cut.text===lines[cut.line].highlight?1:(cut.line%4===3?3:0);
      }
      if(cut.bg==='none'&&profile.id==='kinetic'){
        cut.bg=J.rng(cut.seed).pick(['speedLines','dotGrid','squareTunnel','halftoneFade']);
        cut.bgP=J.BG[cut.bg].plan?.(J.rng(cut.seed),plan.style)||{};
      }
      if(plan.cuts[i-1]?.line!==cut.line){cut.trans=null;delete cut.morph;}
      cut.inDur=Math.min(.32,cut.inDur,cut.dur*.31);
      cut.outDur=Math.min(.21,cut.outDur,cut.dur*.2);
      if(cut.text.length<=3&&['tyVRuler','stack','tyBaseline','condensed','tyLineFocus','center','tyRotBlock','gridCells','knTypeSlam'].includes(cut.layout)){
        cut.layout='huge';
        cut.params=J.LAYOUTS.huge.plan(J.rng(cut.seed),{text:cut.text,W:1080,H:1920,n:cut.text.length},plan.style);
      }
      if(cut.layout==='huge')cut.params.label=false;
      // Keep narrow portrait layouts and animated ornaments clear of the main word.
      if(cut.layout==='knSlamStack'){
        cut.decor=cut.decor.filter(d=>d.id!=='bars');
        if(cut.params.from==='drop')cut.params.from='side';
        if(cut.cam==='knReadPan')cut.cam='push';
      }
      if(cut.layout==='wave'){
        Object.assign(cut.params,{amp:.047,trail:3,travel:Math.sign(cut.params.travel)*.14});
      }
      if(cut.layout==='circle'&&cut.text.length>4)cut.params.vertical=false;
      if(cut.layout==='circle'&&cut.params.variant==='eclipse')cut.params.variant='ring';
      if(cut.layout==='vcols'&&cut.params.variant==='split'){
        const n=[...cut.text].length;
        cut.params.perCol=Math.ceil(n/Math.ceil(n/7))-1;
      }
    });
    for(const [i,line] of lines.entries()){
      if(line.locked)continue;
      const cs=plan.cuts.filter(c=>c.line===i);
      if(cs.map(c=>c.text).join('')!==line.text||cs[0]?.start!==line.start||cs.at(-1)?.end!==line.end||
        cs.some((c,j)=>!(c.dur>0)||Math.abs(c.start-groupedLines[i][j].start)>.001)){
        throw Error('JIZURA 时间或文本不一致 '+line.id);
      }
    }
    return plan;
  }finally{J.parseLyrics=parse;J.computeTiming=time;}
}
