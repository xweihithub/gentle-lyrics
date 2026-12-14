// A song has one art direction. Use the existing lyric analysis and the
// measured tempo, attacks and phrase energy. No model call during playback.
export function songProfile(config,map={},fileGenre=''){
  const {song={},analysis={},lines=[],audio={}}=config;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const bpm=Number.isFinite(map.tempo?.bpm)&&map.tempo.bpm>0?Math.round(map.tempo.bpm):null;
  const duration=audio.duration||config.duration||map.audio?.duration_sec;
  const start=audio.sourceStart||0;
  const attacks=duration&&Array.isArray(map.events)?map.events.filter(e=>e.t>=start&&e.t<start+duration).length/duration:null;
  const levels=lines.map(l=>l.plan?.energy).filter(Number.isFinite);
  let sum=0,span=0;
  for(const phase of map.energy_phases??[]){
    const width=Math.min(start+duration,phase.end)-Math.max(start,phase.start);
    if(width>0&&Number.isFinite(phase.energy)){sum+=phase.energy*width;span+=width;}
  }
  const energy=span?clamp(sum/span):levels.length?levels.reduce((a,b)=>a+b,0)/levels.length:.45;
  const gentle=Number.isFinite(analysis.gentleness)?clamp(analysis.gentleness):.5;
  const pace=bpm?clamp((bpm-65)/100):.45;
  const density=attacks===null?pace:clamp((attacks-1)/4.5);
  const drive=Math.round(100*clamp(.20*pace+.22*density+.26*energy+.32*(1-gentle)));
  const words=lines.map(l=>l.text).join(' ');
  const themes=(analysis.moods??[]).join(' ');
  const metadata=[fileGenre,song.genre,analysis.genre,song.title].filter(Boolean).join(' ');
  const meaning=analysis.summary||'';
  // Tags describe visual affinities, not an assertion of musical genre.
  const hints={
    soft:/治愈|抒情|温柔|安静|轻柔|宁静|怀旧|民谣|感伤|思念|忧伤|悲伤|孤独|离别|舒缓|ballad|folk|acoustic/i,
    dream:/空灵|梦幻|迷幻|水母|深海|海底|星河|星空|漂浮|氛围|ambient|dream pop/i,
    ink:/国风|古风|戏腔|武侠|山水|江南|烟雨|红尘|水墨|长安|故人|明月|青衫|仙侠/,
    love:/浪漫|深情|缠绵|热恋|情歌|华丽|爱情|相爱|拥吻|情人|心动|爵士|r&b|jazz/i,
    pop:/欢快|欢愉|活泼|甜美|甜蜜|俏皮|童趣|可爱|青春|元气|明快|二次元|快乐|轻快|j-pop|k-pop/i,
    rock:/摇滚|金属|燃烧|热血|激烈|爆裂|呐喊|力量感|反叛|激昂|朋克|重型|rock|metal|punk/i,
    club:/电子|电音|舞曲|说唱|嘻哈|霓虹|派对|夜店|律动|蹦迪|赛博|街舞|disco|edm|dance|hip.hop|rap\b|techno/i
  };
  const scores={soft:gentle*2.2+(1-pace)*.6+.35,dream:gentle+.16,ink:.3,love:.36,
    pop:pace*.6+density*.6,rock:energy+(1-gentle)*1.4,club:pace+density+(1-gentle)*.6};
  for(const [tag,pattern] of Object.entries(hints)){
    scores[tag]+=3.6*Number(pattern.test(metadata))+3*Number(pattern.test(themes))+
      1.85*Number(pattern.test(meaning))+.8*Number(pattern.test(words));
  }
  // A visual cue refines a musical family without changing the motion vocabulary.
  const images={
    bloom:/花开|开花|盛开|绽放|花园|花瓣|花海|春日|春天|樱花|玫瑰|山茶|blossom|flower|bloom/i,
    vinyl:/唱片|黑胶|留声机|爵士|复古|老歌|唱针|vinyl|jazz|lo[ -]?fi|soul\b|bossa nova/i,
    strings:/琴弦|琴声|弦乐|交响|钢琴|提琴|竖琴|夜曲|乐谱|奏鸣|协奏|piano|strings|orchestral|classical/i
  };
  const motif=Object.keys(images).map(id=>[id,3*images[id].test(metadata)+2*images[id].test(themes+' '+meaning)+Number(images[id].test(words))])
    .filter(([,score])=>score).sort((a,b)=>b[1]-a[1])[0]?.[0];
  const tag=Object.keys(scores).sort((a,b)=>scores[b]-scores[a])[0];
  return {tag,...(motif?{motif}:{}),bpm,drive,energy:Math.round(energy*100),attacks:attacks===null?null:Math.round(attacks*10)/10,
    moods:(analysis.moods??[]).slice(0,4),available:!!(motif||bpm||span||levels.length||themes||meaning||Object.values(hints).some(re=>re.test(metadata+' '+words)))};
}

// Serialized alongside directionKit for Studio, the local editor and rendering.
// All ranking is computed once per configuration, independent of seek order.
export function createMatcher(kit,profile){
  const {motion,tags}=kit;
  const themes={bloom:'soft',vinyl:'love',strings:'dream',sea:'soft',reef:'dream',moon:'ink',satin:'love',stars:'pop',alloy:'rock',rays:'club'};
  const mood=profile.tag;
  const families={
    soft:['mist','ripple','rise'],dream:['ripple','spark','rise'],ink:['seal','mist','rise'],
    love:['rise','ripple','spark'],pop:['jump','spark','ripple'],rock:['rush','shatter','gather'],club:['rush','spark','jump']
  };
  function tagOf(v){
    if(v.tags?.length)return v.tags;
    if(!v.pattern)return Object.keys(families).filter(tag=>families[tag].some(k=>motion[k].enter===v.enter));
    const inferred=[themes[v.pattern]];
    if(v.font!=='StageBlack'&&v.drive<=45&&['moon','reef','satin'].includes(v.pattern))inferred.push('soft');
    if(v.font==='StageBlack'&&v.drive>=78&&['stars','alloy'].includes(v.pattern))inferred.push('club');
    return inferred;
  }
  const pool={...kit.classic,...kit.style};
  const baseId=v=>Object.keys(pool).find(id=>pool[id].pattern===v.pattern);
  function luminance(hex){
    return [.2126,.7152,.0722].reduce((sum,w,i)=>{
      const v=parseInt(hex.slice(1+2*i,3+2*i),16)/255;
      return sum+w*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    },0);
  }
  function usable(v){
    if(Object.hasOwn(kit.classic,v.pattern))return true;
    const a=luminance(v.bg),b=luminance(v.fg);
    return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=3;
  }
  function recommend(items=[]){
    const entries=Object.values(pool).map(v=>({v,mine:false}));
    for(const v of items)if(v.autoUse!==false&&usable(v))entries.push({v,mine:true});
    const ranked=entries.map(({v,mine})=>{
      const special=['bloom','vinyl','strings'].includes(v.pattern);
      const motif=profile.motif===v.pattern;
      const fits=mine?tagOf(v).includes(mood):special?motif:themes[v.pattern]===mood;
      const score=(fits?5:0)+(motif&&(!mine||!v.tags?.length||fits)?4:0)-Math.abs(profile.drive-v.drive)*.045+
        (mine&&fits?(v.tags?.length?1.8:.72):0);
      return {id:baseId(v),recipe:v,mine,score};
    });
    ranked.sort((a,b)=>b.score-a.score);
    const best=profile.available?ranked[0]:ranked.find(x=>!x.mine&&x.id==='sea');
    const tempo=profile.bpm?profile.bpm+' BPM · ':'';
    const pace=profile.drive<45?'律动轻柔':profile.drive<65?'律动适中':'律动强烈';
    return {...best,description:profile.available?tempo+tags[mood]+' · '+pace:'分析不足，先用夜航'};
  }

  // The original director owns emphasis and negation. Adapt broad gestures
  // to the song, then look for compatible authored motions. No random swaps.
  function pickMotion(items=[]){
    const candidates=items.filter(v=>v.autoUse!==false&&(!v.tags?.length||v.tags.includes(mood)));
    let last;
    return (line,key,choice,reason,free=false)=>{
      const family=families[mood];
      const peak=line.tier==='peak',chorus=line.section==='chorus';
      const target=Math.min(100,Math.round(.42*profile.drive+39*(line.energy??.5)+(peak?15:3)+(chorus?6:0)));
      if(free&&profile.available){
        key=family[0];
        if(!peak&&!chorus&&['rush','jump'].includes(key))key=family[1];
        choice=motion[key];
        reason=tags[mood]+'，'+(chorus?'副歌加强重音':'顺着这一句的起伏');
      }
      const preserve=!free&&['shatter','rebound','spark','jump','seal'].includes(key);
      let winner,high=0;
      for(const v of candidates){
        const exact=v.enter===motion[key].enter;
        const affinity=tagOf(v).includes(mood);
        const similar=key==='rise'&&v.layout==='column'||key==='gather'&&v.hold==='pulse'||
          key==='mist'&&['float','wave'].includes(v.hold)||key==='rush'&&['slice','scatter'].includes(v.exit);
        if(!exact&&(preserve||!similar&&!free))continue;
        if(!exact&&!affinity&&!similar)continue;
        if(v.layout==='column'&&[...line.title].length>5)continue;
        const gap=Math.abs(v.drive-target);
        if(gap>41)continue;
        const value=(exact?2.8:similar?1.65:1)+(affinity?1.45:0)+(v.tags?.length ? .5 : 0)-
          gap*.079-(last===v?1.9:0);
        if(value>high){winner=v;high=value;}
      }
      last=winner;
      if(winner)return {choice:winner,fromLibrary:true,
        reason:'我的动效 · '+kit.menus.enter[winner.enter]+'，呼应'+(chorus?'副歌':'这句')+'的'+(peak?'重音':'起伏')};
      if(profile.available)choice={...choice,drive:Math.round(.6*choice.drive+.4*target)};
      return {choice,reason};
    };
  }
  return {profile,recommend,pickMotion,tagOf};
}
