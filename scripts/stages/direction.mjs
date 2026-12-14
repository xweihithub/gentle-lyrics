// Shared by the workbench, JSON validation and the seekable composition.
// This function is serialized into the composition. Keep its dependencies local.
export function directionKit(){
  const tags={soft:'治愈抒情',dream:'空灵梦幻',ink:'东方古风',love:'浪漫深情',pop:'轻快甜美',rock:'热血摇滚',club:'电子律动'};
  const menus={
    layout:{row:'横排',column:'竖排',tilt:'斜切',stack:'叠印'},
    enter:{splitJoin:'两侧合拢',riseMask:'向上揭开',drop:'落下',assemble:'碎片聚合',slice:'横向切片',waveIn:'波浪入场',pop:'弹出',inkBleed:'墨迹晕染',neonOn:'灯光点亮',stamp:'盖印'},
    hold:{still:'停驻',float:'漂浮',pulse:'脉动',wave:'起伏',heartbeat:'心跳',shimmer:'闪烁'},
    exit:{drift:'飘离',shrink:'收拢',scatter:'飘散',riseOut:'上扬',slice:'切出',sinkMask:'沉下'},
    treat:{none:'原色',echoOutline:'轮廓残影',longShadow:'长投影',hardShadow:'错色',sticker:'贴纸',doubleOutline:'双描边',neonOutline:'霓虹'},
    pattern:{bloom:'花开',vinyl:'黑胶',strings:'弦光',rays:'放射网点',moon:'月轮山影',stars:'星糖波点',alloy:'银翼',satin:'绯缎',reef:'水母',sea:'夜航'},
    font:{StageBlack:'黑体',StageSong:'宋体',Xiaolai:'手写'}
  };
  const motions={
    gather:['聚力','row','splitJoin','pulse','shrink','hardShadow',75],
    rise:['破晓','column','riseMask','float','riseOut','echoOutline',46],
    shatter:['重组','tilt','assemble','still','scatter','doubleOutline',74],
    rebound:['回弹','row','drop','heartbeat','riseOut','longShadow',86],
    rush:['疾切','tilt','slice','pulse','slice','hardShadow',88],
    ripple:['涟漪','row','waveIn','wave','drift','none',38],
    spark:['点亮','stack','neonOn','shimmer','drift','neonOutline',48],
    seal:['落印','column','stamp','still','sinkMask','none',55],
    jump:['跳糖','tilt','pop','heartbeat','scatter','sticker',80],
    mist:['洇墨','row','inkBleed','float','drift','none',24]
  };
  const styles={
    kinetic:['电光','rays','#101115','#d5ff24','#ff337d','StageBlack',78],
    ink:['朱印','moon','#220e21','#fff0d3','#f44849','StageSong',35],
    pop:['汽水','stars','#322484','#fff6f5','#5ceadb','StageBlack',64]
  };
  const definition=(obj,keys)=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,Object.fromEntries(keys.map((f,i)=>[f,v[i]]))]));
  const motion=definition(motions,['name','layout','enter','hold','exit','treat','drive']);
  const style=definition(styles,['name','pattern','bg','fg','accent','font','drive']);
  const classic=definition({
    bloom:['花开','bloom','#faf1dc','#283b33','#ae3626','StageSong',36],
    vinyl:['黑胶','vinyl','#261817','#fff2d7','#ffb873','StageBlack',54],
    strings:['弦光','strings','#080e26','#fff5dd','#ffcd79','StageSong',58],
    sea:['夜航','sea','#10274c','#ffe1a7','#95dffe','StageSong',40],
    satin:['绯缎','satin','#470727','#fff0d5','#ffc270','StageSong',60],
    alloy:['银翼','alloy','#12141c','#f7ffff','#fe3244','StageBlack',80],
    reef:['水母','reef','#061047','#eaffff','#58f0ff','StageBlack',48]
  },Object.keys(style.ink));
  const own=(o,k)=>Object.hasOwn(o,k);
  function clean(type,value){
    const fields=Object.keys(type==='style'?style.ink:motion.rise);
    if(!value||typeof value!=='object'||Array.isArray(value))throw Error('作品参数无效');
    const result={};
    for(const key of fields){
      const v=value[key];
      const ok=key==='name'?typeof v==='string'&&v.trim()&&[...v].length<=24:
        key==='drive'?Number.isFinite(v)&&v>=0&&v<=100:
        menus[key]?typeof v==='string'&&own(menus[key],v):typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
      if(!ok)throw Error('请检查作品参数 '+key);
      result[key]=key==='name'?v.trim():v;
    }
    if(value.autoUse!=null&&typeof value.autoUse!=='boolean')throw Error('请检查智能编排设置');
    if(value.autoUse===false)result.autoUse=false;
    if(value.tags!=null){
      if(!Array.isArray(value.tags)||!value.tags.every(k=>typeof k==='string'&&own(tags,k)))throw Error('请检查适用曲风');
      if(value.tags.length)result.tags=[...new Set(value.tags)];
    }
    return result;
  }
  function prepare(raw={}){
    const action=x=>x==='off'||x==='auto'?x:clean('motion',x);
    const link=raw.link??'auto';
    if(!['auto','all','off'].includes(link))throw Error('联动模式无效');
    const lines=Object.create(null);
    for(const [id,item] of Object.entries(raw.lines??{})){
      if(typeof item.text!=='string'||!item.text)throw Error('动效缺少对应歌词');
      lines[id]={text:item.text,motion:action(item.motion),pinned:!!item.pinned};
    }
    return {motion:action(raw.motion??'auto'),link,lines,...(raw.style?{style:clean('style',raw.style)}:{})};
  }
  // The host already chose the focus word, emotional tier, movement and effects.
  // A literal keyword alone must not promote every quiet phrase into a title.
  function suggest(l){
    const subject=[l.word,l.effect,l.intent].join(' ');
    const cue=subject+' '+l.motion;
    if(l.tier==='calm')return ['off','留白，让歌声和逐字上色带动这句'];
    if(l.negated||/不能绝望|挣脱|不屈|不服/.test(l.text))return ['rebound','先压低再回弹，呼应否定和转折'];
    if(/火苗|凤凰|重生|涅槃/.test(cue))return ['shatter','从散落的碎片里重新聚起'];
    if(/光|闪|星|照亮/.test(cue))return ['spark','随重点词点亮字的轮廓'];
    if(/啦|欢快|音符|雀跃/.test(subject))return ['jump','按音乐的拍点弹起'];
    if(/冲刺|砸|反抗|爆发|疯狂|决绝|宣泄/.test(subject))return ['rush','沿重音切开，尾拍带走残影'];
    if(/握紧|紧紧|坚韧|倔强|守护|合拢|坚定/.test(cue))return ['gather','两侧向内收，落在歌声的重音上'];
    if(/飞|翅膀|升|冲破|骄傲|希望/.test(cue))return ['rise','让视线跟着字往上走'];
    if(/跳跃|心跳/.test(subject))return ['jump','按音乐的拍点弹起'];
    if(/冲|砸|反抗/.test(cue))return ['rush','沿重音切开，尾拍带走残影'];
    if(/远|过去|回忆|安静|离开|温柔/.test(cue))return ['mist','留出呼吸，墨迹慢慢散开'];
    if(/承诺|宣言|底线|信仰/.test(cue))return ['seal','竖排定住，强调一句承诺'];
    if(l.tier==='peak'&&l.energy>.63)return ['rush','强拍短促，收紧入场',true];
    return ['ripple','让字随声音强弱起伏',true];
  }
  function resolve(rows,raw,pickMotion){
    const prefs=prepare(raw);
    const seen=new Map();
    const cues=rows.map(l=>{
      const item=prefs.lines[l.id],same=item?.text===l.text;
      const locked=l.locked&&!(same&&item.pinned&&item.motion!=='auto');
      const selected=locked?'off':same?item.motion:prefs.motion;
      let [key,reason,generic]=suggest(l);
      let choice=selected==='auto'?motion[key]:selected==='off'?null:selected;
      // Keep the word and its negation together in the large title. The
      // original word, timecodes and sing-along text are left untouched.
      const prefix=l.prefix??l.text.slice(0,Math.max(0,l.text.indexOf(l.word)));
      const before=prefix.match(/(?:不能|不要|不再|不曾|从未|没有|不可|绝不|别再|不肯|不会|不想|不敢|别|不|没)$/)?.[0]??'';
      const title=before+l.word;
      const repetition=seen.get(l.text)??0;
      if(!locked)seen.set(l.text,repetition+1);
      let fromLibrary=false;
      if(choice&&selected==='auto'&&pickMotion){
        ({choice,reason,fromLibrary=false}=pickMotion({...l,title},key,choice,reason,generic));
      }
      if(choice&&selected==='auto'&&!fromLibrary&&repetition){
        const softer=l.energy<.55;
        const changes=softer?{hold:'float',treat:'echoOutline',drive:42}:
          l.end-l.at<.9?{layout:'tilt',exit:'slice',treat:'hardShadow'}:
          {layout:'stack',treat:'doubleOutline',exit:'riseOut',drive:87};
        choice={...choice,...changes};
        reason+='。'+(softer?'再唱时减轻力度，留下轮廓':l.end-l.at<.9?'短重音斜切收尾':'再唱时叠印，尾音向上收');
      }
      return {...l,title,prefix:prefix.slice(0,prefix.length-before.length),choice,manual:same,fromLibrary,automatic:selected==='auto',
        reason:locked?'已锁定，保留原编排':selected==='auto'?reason:choice?'按所选组合演绎重点词':'只保留原有编排'};
    });
    const links=[];
    for(let i=1;i<cues.length;i++){
      const a=cues[i-1],b=cues[i];
      if(prefs.link==='off'||a.locked||b.locked||b.start-a.end>.85||a.end-a.start<.5||b.end-b.start<.5)continue;
      const off=l=>(l.manual?prefs.lines[l.id].motion:prefs.motion)==='off';
      if(off(a)||off(b))continue;
      const fire=/火|燃|烧|灰烬/.test(a.text)&&/凤凰|重生|飞|光|希望/.test(b.text+' '+b.intent);
      const wind=/风|飞|翼|翅膀|天空/.test(a.text)&&/风|飞|自由|起|翔|天空/.test(b.text+' '+b.intent);
      const force=/握|倔强|坚定|不放/.test(a.word+' '+a.intent)&&/紧|守护|坚持|不放|倔强/.test(b.text+' '+b.intent);
      const echo=a.word===b.word&&a.word.length>=2;
      if(!fire&&!wind&&!force&&!echo&&prefs.link!=='all')continue;
      const kind=fire?'ember':wind?'wind':force?'thread':'echo';
      const begin=Math.max(a.start,a.end-(fire?1.6:.96));
      const end=Math.min(b.end,b.start+2.9,Math.max(b.start+.72,b.at+.45));
      const label={ember:'余烬聚成双翼',wind:'风痕向上扬起',thread:'两股线收紧交织',echo:'重音化成回声'}[kind];
      const link={kind,label,begin,end,split:b.start,from:i-1,to:i};
      links.push(link);a.outgoing=link;b.incoming=link;
    }
    return {prefs,cues,links};
  }
  return {menus,tags,motion,style,classic,clean,prepare,resolve};
}
